import { getBackendApiKeyHeaders, getBackendBaseUrl } from '@/src/services/backendService';
import * as FileSystem from 'expo-file-system/legacy';

export type ObjectDetection = {
    class: string;
    score: number;
    bbox: [number, number, number, number];
};

export type ObjectRecognitionResult = {
    objects: ObjectDetection[];
    primaryObject: string | null;
    description: string;
    confidence?: number;
};

export async function recognizeObjectsFromImage(imageUri: string): Promise<ObjectRecognitionResult> {
    const base64 = await FileSystem.readAsStringAsync(imageUri, { encoding: 'base64' });

    // Add timeout to prevent hanging forever
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 second timeout

    try {
        const backendUrl = getBackendBaseUrl();
        console.log(`Object recognition request to: ${backendUrl}/recognize-object`);

        const res = await fetch(`${backendUrl}/recognize-object`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...getBackendApiKeyHeaders(),
            },
            body: JSON.stringify({ imageBase64: base64 }),
            signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!res.ok) {
            const maybeText = await res.text().catch(() => '');
            throw new Error(`Recognition error ${res.status}${maybeText ? `: ${maybeText}` : ''}`);
        }

        const data = (await res.json().catch(() => ({}))) as any;

        return {
            objects: Array.isArray(data.objects) ? data.objects : [],
            primaryObject: typeof data.primaryObject === 'string' ? data.primaryObject : null,
            description: typeof data.description === 'string' ? data.description : 'No objects detected',
            confidence: typeof data.confidence === 'number' ? data.confidence : undefined,
        };
    } catch (error: any) {
        clearTimeout(timeoutId);

        if (error.name === 'AbortError') {
            throw new Error('Recognition request timed out. Check your backend connection in Settings.');
        }

        if (error.message?.includes('Network request failed') || error.message?.includes('fetch')) {
            throw new Error(`Cannot reach backend server. If using a phone, set the backend URL in Settings to your computer's IP address (e.g., http://192.168.x.x:3001)`);
        }

        throw error;
    }
}
