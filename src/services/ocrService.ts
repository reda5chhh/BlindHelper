import { getBackendApiKeyHeaders, getBackendBaseUrl } from '@/src/services/backendService';
import * as FileSystem from 'expo-file-system/legacy';

export type OcrResult = {
  rawText: string;
  text: string;
  blocks: any[];
};

export function formatRecognizedText(rawText: string): string {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');

  const paragraphs: string[] = [];
  let current: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (current.length) {
        paragraphs.push(current.join(' '));
        current = [];
      }
      continue;
    }

    current.push(trimmed);
  }

  if (current.length) {
    paragraphs.push(current.join(' '));
  }

  return paragraphs.join('\n\n').trim();
}

export function splitIntoParagraphs(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  return normalized
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}

export async function recognizeTextFromImage(imageUri: string, languageHint?: string): Promise<OcrResult> {
  const base64 = await FileSystem.readAsStringAsync(imageUri, { encoding: 'base64' });

  // Add timeout to prevent hanging forever
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 180000); // 3 minute timeout (Tesseract needs time for initialization + multiple variant processing)

  try {
    const backendUrl = getBackendBaseUrl();
    console.log(`OCR request to: ${backendUrl}/ocr`);

    const res = await fetch(`${backendUrl}/ocr`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getBackendApiKeyHeaders(),
      },
      body: JSON.stringify({ imageBase64: base64, languageHint }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      const maybeText = await res.text().catch(() => '');
      throw new Error(`OCR error ${res.status}${maybeText ? `: ${maybeText}` : ''}`);
    }

    const data = (await res.json().catch(() => ({}))) as any;
    const rawText = typeof data.rawText === 'string' ? data.rawText : typeof data.text === 'string' ? data.text : '';
    return {
      rawText,
      text: formatRecognizedText(rawText),
      blocks: Array.isArray(data.blocks) ? data.blocks : [],
    };
  } catch (error: any) {
    clearTimeout(timeoutId);

    if (error.name === 'AbortError') {
      throw new Error('OCR request timed out. Check your backend connection in Settings.');
    }

    if (error.message?.includes('Network request failed') || error.message?.includes('fetch')) {
      throw new Error(`Cannot reach backend server. If using a phone, set the backend URL in Settings to your computer's IP address (e.g., http://192.168.x.x:3001)`);
    }

    throw error;
  }
}
