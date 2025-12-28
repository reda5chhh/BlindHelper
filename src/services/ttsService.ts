import * as Speech from 'expo-speech';

export type SpeakParams = {
  language: string;
  rate: number;
  pitch?: number;
  volume?: number;
};

export function stopSpeaking(): Promise<void> {
  return Speech.stop();
}

export function speak(text: string, params: SpeakParams, callbacks?: { onDone?: () => void; onError?: (error: Error) => void }) {
  Speech.speak(text, {
    language: params.language,
    rate: params.rate,
    pitch: params.pitch ?? 1.0,
    volume: params.volume ?? 1.0,
    onDone: callbacks?.onDone,
    onError: callbacks?.onError,
  });
}

export function countWords(text: string): number {
  const normalized = text.trim();
  if (!normalized) return 0;
  return normalized.split(/\s+/).filter(Boolean).length;
}

export function estimateDurationSeconds(wordCount: number, rate: number): number {
  const wordsPerMinute = 150 * Math.max(rate, 0.1);
  return (wordCount / wordsPerMinute) * 60;
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
