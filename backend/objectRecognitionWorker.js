const tf = require('@tensorflow/tfjs');
require('@tensorflow/tfjs-backend-cpu'); // Use CPU backend
const cocoSsd = require('@tensorflow-models/coco-ssd');
const sharp = require('sharp');
const Jimp = require('jimp');

function safeWrite(obj) {
  try {
    process.stdout.write(`${JSON.stringify(obj)}\n`);
  } catch {
    process.stdout.write('{"error":"Recognition failed"}\n');
  }
}

process.on('uncaughtException', (err) => {
  safeWrite({ error: 'Recognition failed', message: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});

process.on('unhandledRejection', (err) => {
  safeWrite({ error: 'Recognition failed', message: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});

/**
 * Preprocess image for better object recognition
 */
async function preprocessImage(buffer) {
  try {
    const metadata = await sharp(buffer).metadata();
    console.error(`Original image: ${metadata.width}x${metadata.height}`);

    // Resize to optimal size for COCO-SSD (models work best with images around 300-600px)
    const maxDimension = 640;
    const scale = Math.min(maxDimension / (metadata.width || 640), maxDimension / (metadata.height || 640), 1);
    const targetWidth = Math.round((metadata.width || 640) * scale);
    const targetHeight = Math.round((metadata.height || 640) * scale);

    const processed = await sharp(buffer)
      .resize(targetWidth, targetHeight, { fit: 'inside', kernel: 'lanczos3' })
      .jpeg({ quality: 90 })
      .toBuffer();

    console.error(`Processed image: ${targetWidth}x${targetHeight}`);
    return processed;
  } catch (e) {
    console.error('Preprocessing failed:', e.message);
    return buffer; // Return original if preprocessing fails
  }
}

/**
 * Convert image buffer to TensorFlow tensor using jimp
 */
async function imageBufferToTensor(buffer) {
  // Read image using jimp
  const image = await Jimp.read(buffer);

  const width = image.bitmap.width;
  const height = image.bitmap.height;
  const data = image.bitmap.data; // RGBA pixel data

  // Convert RGBA to RGB and create tensor
  const rgbData = new Uint8Array(width * height * 3);
  for (let i = 0; i < width * height; i++) {
    rgbData[i * 3] = data[i * 4];     // R
    rgbData[i * 3 + 1] = data[i * 4 + 1]; // G
    rgbData[i * 3 + 2] = data[i * 4 + 2]; // B
  }

  // Create tensor from RGB data
  const tensor = tf.tensor3d(rgbData, [height, width, 3]);
  return tensor;
}

/**
 * Format detected objects into a human-readable description
 */
function formatDescription(predictions) {
  if (!predictions || predictions.length === 0) {
    return "I couldn't identify any objects in this image.";
  }

  const primary = predictions[0];
  const percentage = Math.round(primary.score * 100);

  if (predictions.length === 1) {
    return `I see a ${primary.class} (${percentage}% confident)`;
  } else if (predictions.length === 2) {
    const secondary = predictions[1];
    const secondaryPercentage = Math.round(secondary.score * 100);
    return `I see a ${primary.class} (${percentage}% confident) and a ${secondary.class} (${secondaryPercentage}% confident)`;
  } else {
    const otherCount = predictions.length - 1;
    return `I see a ${primary.class} (${percentage}% confident) and ${otherCount} other object${otherCount > 1 ? 's' : ''}`;
  }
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
  }

  const imageBase64 = typeof payload.imageBase64 === 'string' ? payload.imageBase64 : '';

  if (!imageBase64) {
    safeWrite({ error: 'Bad request', message: 'imageBase64 is required' });
    process.exit(2);
  }

  try {
    console.error('Loading COCO-SSD model...');
    const model = await cocoSsd.load({
      base: 'lite_mobilenet_v2' // Faster model, good balance of speed and accuracy
    });
    console.error('Model loaded successfully');

    // Decode base64 image
    const cleaned = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
    const rawBuffer = Buffer.from(cleaned, 'base64');

    // Preprocess image
    const processedBuffer = await preprocessImage(rawBuffer);

    // Convert to tensor
    const imageTensor = await imageBufferToTensor(processedBuffer);

    console.error('Running object detection...');
    const predictions = await model.detect(imageTensor);

    // Clean up tensor to free memory
    imageTensor.dispose();

    console.error(`Detected ${predictions.length} object(s)`);
    predictions.forEach((pred, i) => {
      console.error(`  ${i + 1}. ${pred.class} (${Math.round(pred.score * 100)}% confidence)`);
    });

    // Filter predictions by confidence threshold (50%)
    const filteredPredictions = predictions.filter(p => p.score >= 0.50);

    // Sort by confidence score (highest first)
    filteredPredictions.sort((a, b) => b.score - a.score);

    if (filteredPredictions.length === 0) {
      safeWrite({
        objects: [],
        primaryObject: null,
        description: "I couldn't identify any objects with high confidence in this image. Try getting closer, improving lighting, or holding the camera steadier.",
        confidence: 0
      });
    } else {
      const primaryObject = filteredPredictions[0].class;
      const description = formatDescription(filteredPredictions);

      safeWrite({
        objects: filteredPredictions.map(p => ({
          class: p.class,
          score: Math.round(p.score * 100) / 100, // Round to 2 decimal places
          bbox: p.bbox.map(v => Math.round(v)) // Round bbox coordinates
        })),
        primaryObject,
        description,
        confidence: Math.round(filteredPredictions[0].score * 100)
      });
    }

    process.exit(0);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Recognition error:', message);
    safeWrite({ error: 'Recognition failed', message });
    process.exit(1);
  }
})();
