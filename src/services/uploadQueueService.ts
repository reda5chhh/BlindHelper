import { getJson, setJson } from '@/src/services/storageService';
import { createScan, CreateScanPayload } from '@/src/services/backendService';

export type QueuedScanItem = {
  localId: string;
  payload: CreateScanPayload;
  enqueuedAt: number;
};

export type FlushResult = {
  uploaded: number;
  remaining: number;
};

const STORAGE_KEY = 'blindreader.uploadQueue.v1';

async function readQueue(): Promise<QueuedScanItem[]> {
  const raw = await getJson<QueuedScanItem[]>(STORAGE_KEY);
  return Array.isArray(raw) ? raw : [];
}

async function writeQueue(items: QueuedScanItem[]): Promise<void> {
  await setJson(STORAGE_KEY, items);
}

function makeLocalId(): string {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export async function enqueueScan(payload: CreateScanPayload): Promise<void> {
  const queue = await readQueue();
  const item: QueuedScanItem = {
    localId: makeLocalId(),
    payload,
    enqueuedAt: Date.now(),
  };

  await writeQueue([...queue, item]);
}

export async function getUploadQueueCount(): Promise<number> {
  const queue = await readQueue();
  return queue.length;
}

export async function clearUploadQueue(): Promise<void> {
  await writeQueue([]);
}

let flushPromise: Promise<FlushResult> | null = null;

export async function flushUploadQueue(maxItems: number = 20): Promise<FlushResult> {
  if (flushPromise) return flushPromise;

  flushPromise = (async () => {
    const queue = await readQueue();

    if (queue.length === 0) {
      return { uploaded: 0, remaining: 0 };
    }

    let uploaded = 0;
    const remaining = [...queue];

    while (remaining.length > 0 && uploaded < maxItems) {
      const next = remaining[0];
      try {
        await createScan(next.payload);
        remaining.shift();
        uploaded += 1;
      } catch {
        break;
      }
    }

    if (uploaded > 0) {
      await writeQueue(remaining);
    }

    return { uploaded, remaining: remaining.length };
  })().finally(() => {
    flushPromise = null;
  });

  return flushPromise;
}
