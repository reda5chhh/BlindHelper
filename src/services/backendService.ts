
export type BackendScan = {
  id: string;
  text: string;
  rawText: string;
  blocks: any[];
  createdAt: number;
};

export type CreateScanPayload = {
  text: string;
  rawText: string;
  blocks: any[];
  createdAt: number;
};

export type BackendClientConfig = {
  baseUrl?: string;
  apiKey?: string;
};

// For phone/emulator testing: use your computer's IP address
// For web browser testing: use localhost
// Current computer IP: 172.20.10.2 (from Metro bundler - your current network)
// Note: If testing on Android Emulator specifically, use 10.0.2.2
const DEFAULT_BASE_URL = 'http://172.20.10.2:3001';

let backendClientConfig: BackendClientConfig = {};

export function setBackendClientConfig(next: BackendClientConfig): void {
  backendClientConfig = { ...backendClientConfig, ...next };
}

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export function getBackendBaseUrl(): string {
  const fromConfig = backendClientConfig.baseUrl?.trim();
  if (fromConfig) return normalizeBaseUrl(fromConfig);

  const fromEnv = process.env.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_PUBLIC_API_URL;
  return normalizeBaseUrl(fromEnv ?? DEFAULT_BASE_URL);
}

function getApiKey(): string {
  return backendClientConfig.apiKey?.trim() ?? '';
}

export function getBackendApiKeyHeaders(): Record<string, string> {
  const apiKey = getApiKey();
  return apiKey ? { 'x-api-key': apiKey } : {};
}

function mergeHeaders(a: HeadersInit, b?: HeadersInit): Headers {
  const headers = new Headers(a);
  if (b) {
    const extra = new Headers(b);
    extra.forEach((value, key) => headers.set(key, value));
  }
  return headers;
}

async function fetchJson<T>(
  path: string,
  options?: RequestInit,
  timeoutMs: number = 6000
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const apiKey = getApiKey();
    const res = await fetch(`${getBackendBaseUrl()}${path}`, {
      ...options,
      signal: controller.signal,
      headers: mergeHeaders(
        {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-api-key': apiKey } : {}),
        },
        options?.headers
      ),
    });

    if (!res.ok) {
      const maybeText = await res.text().catch(() => '');
      throw new Error(`Backend error ${res.status}${maybeText ? `: ${maybeText}` : ''}`);
    }

    if (res.status === 204) {
      return undefined as T;
    }

    return (await res.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

export async function backendHealthCheck(): Promise<boolean> {
  try {
    const result = await fetchJson<{ ok: boolean }>('/health', { method: 'GET' }, 3000);
    return Boolean(result?.ok);
  } catch {
    return false;
  }
}

export async function createScan(payload: CreateScanPayload): Promise<BackendScan> {
  return fetchJson<BackendScan>('/scans', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function listScans(): Promise<BackendScan[]> {
  return fetchJson<BackendScan[]>('/scans', { method: 'GET' });
}

export async function deleteScan(id: string): Promise<void> {
  await fetchJson<void>(`/scans/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function deleteAllScans(): Promise<void> {
  await fetchJson<void>('/scans', { method: 'DELETE' });
}
