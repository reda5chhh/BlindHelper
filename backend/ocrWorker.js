const Tesseract = require('tesseract.js');
const sharp = require('sharp');

function safeWrite(obj) {
  try {
    process.stdout.write(`${JSON.stringify(obj)}\n`);
  } catch {
    process.stdout.write('{"error":"OCR failed"}\n');
  }
}

process.on('uncaughtException', (err) => {
  safeWrite({ error: 'OCR failed', message: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});

process.on('unhandledRejection', (err) => {
  safeWrite({ error: 'OCR failed', message: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});

/**
 * Create multiple preprocessing variants to try different approaches
 */
async function createPreprocessingVariants(buffer) {
  const variants = [];

  try {
    const metadata = await sharp(buffer).metadata();
    console.error(`Original image: ${metadata.width}x${metadata.height}`);

    // Calculate target dimensions for consistent sizing
    const targetWidth = Math.max(3000, metadata.width || 3000);
    const scale = targetWidth / (metadata.width || 3000);
    const targetHeight = Math.round((metadata.height || 2000) * scale);

    // Variant 1: Standard preprocessing with moderate contrast (good for printed documents)
    try {
      const standard = await sharp(buffer)
        .resize(targetWidth, targetHeight, { fit: 'inside', kernel: 'lanczos3' })
        .grayscale()
        .normalize()
        .linear(1.5, -10)
        .sharpen({ sigma: 1.2 })
        .png()
        .toBuffer();
      variants.push({ name: 'standard', buffer: standard });
    } catch (e) {
      console.error('Standard variant failed:', e.message);
    }

    // Variant 2: High contrast for low quality/difficult images
    try {
      const highContrast = await sharp(buffer)
        .resize(targetWidth, targetHeight, { fit: 'inside', kernel: 'lanczos3' })
        .grayscale()
        .normalize()
        .linear(2.0, -40)
        .sharpen({ sigma: 2.0 })
        .png()
        .toBuffer();
      variants.push({ name: 'high-contrast', buffer: highContrast });
    } catch (e) {
      console.error('High contrast variant failed:', e.message);
    }

  } catch (e) {
    console.error('Preprocessing setup failed:', e.message);
    // Return original as fallback
    variants.push({ name: 'original', buffer });
  }

  // If no variants succeeded, use original
  if (variants.length === 0) {
    variants.push({ name: 'original', buffer });
  }

  return variants;
}

/**
 * Calculate a quality score for OCR results
 */
function calculateOcrScore(text, confidence) {
  if (!text || text.length < 3) return 0;

  // Count readable characters (letters, numbers, common punctuation, spaces)
  const readableChars = (text.match(/[a-zA-Z0-9.,!?'":;\-\s()]/g) || []).length;
  const totalChars = text.length;
  const readableRatio = totalChars > 0 ? readableChars / totalChars : 0;

  // Count actual words (2+ letter sequences)
  const words = text.match(/[a-zA-Z]{2,}/g) || [];
  const wordCount = words.length;

  // Average word length (good text typically has 3-8 char average)
  const avgWordLen = wordCount > 0 ? words.join('').length / wordCount : 0;
  const wordLenScore = avgWordLen >= 3 && avgWordLen <= 10 ? 1.0 : 0.5;

  // Penalize text with too many special characters (indicates OCR errors)
  const specialChars = (text.match(/[^a-zA-Z0-9.,!?'":;\-\s()]/g) || []).length;
  const specialRatio = totalChars > 0 ? specialChars / totalChars : 0;
  const specialPenalty = Math.max(0, 1 - specialRatio * 2);

  // Length bonus - prefer substantial text
  const lengthBonus = Math.min(text.length / 50, 2);

  // Final score combines all factors
  const score = confidence * readableRatio * wordLenScore * specialPenalty * (0.3 + lengthBonus * 0.35);

  return score;
}

(async () => {
  let input = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    input += chunk;
  });

  await new Promise((resolve) => process.stdin.on('end', resolve));

  let payload = {};
  try {
    payload = input ? JSON.parse(input) : {};
  } catch {
    safeWrite({ error: 'Bad request', message: 'Invalid JSON' });
    process.exit(2);
    return;
  }

  const imageBase64 = typeof payload.imageBase64 === 'string' ? payload.imageBase64 : '';

  if (!imageBase64) {
    safeWrite({ error: 'Bad request', message: 'imageBase64 is required' });
    process.exit(2);
    return;
  }

  const cleaned = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
  const rawBuffer = Buffer.from(cleaned, 'base64');

  // Create multiple preprocessing variants
  const variants = await createPreprocessingVariants(rawBuffer);
  console.error(`Created ${variants.length} preprocessing variants`);

  // PSM modes to try - reduced to fastest/most reliable modes only
  const psmModes = [
    { mode: '6', name: 'block' },    // Single uniform block of text (fastest, best for most cases)
    { mode: '3', name: 'auto' },     // Fully automatic page segmentation (backup)
  ];

  let bestResult = { text: '', score: 0, variant: 'none', mode: 'none', confidence: 0 };

  // Try each variant with each PSM mode
  for (const variant of variants) {
    for (const psm of psmModes) {
      try {
        const result = await Tesseract.recognize(variant.buffer, 'eng', {
          tessedit_pageseg_mode: psm.mode,
          logger: () => { },
        });

        const text = String(result?.data?.text ?? '').trim();
        const confidence = result?.data?.confidence ?? 0;
        const score = calculateOcrScore(text, confidence);

        console.error(`[${variant.name}+PSM${psm.mode}] score=${score.toFixed(1)}, conf=${confidence.toFixed(1)}, len=${text.length}`);

        if (score > bestResult.score && text.length > 5) {
          bestResult = {
            text,
            score,
            variant: variant.name,
            mode: psm.name,
            confidence
          };
        }
      } catch (e) {
        console.error(`[${variant.name}+PSM${psm.mode}] failed: ${e.message}`);
      }
    }
  }

  if (bestResult.text) {
    console.error(`Best result: ${bestResult.variant}+${bestResult.mode} with score ${bestResult.score.toFixed(1)}`);
    safeWrite({
      rawText: bestResult.text,
      text: bestResult.text,
      blocks: [],
      confidence: Math.round(bestResult.confidence),
      variant: bestResult.variant,
      psmMode: bestResult.mode
    });
  } else {
    safeWrite({ error: 'No text found', message: 'Could not extract readable text from image' });
    process.exit(1);
  }

  process.exit(0);
})();
