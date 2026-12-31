import type { AutoListenModelProfile, AutoListenPreferences } from '../types/worship';

export const AUTO_LISTEN_CACHE_NAME = 'lumina-auto-listen-models-v1';
export const AUTO_LISTEN_PREFS_KEY = 'lumina_auto_listen_prefs_v1';

export interface AutoListenModelSpec {
  profile: AutoListenModelProfile;
  label: string;
  description: string;
  approxMb: number;
  baseUrl: string;
  files: Array<{
    key: 'encoder' | 'decoder' | 'tokenizer' | 'wasmBinary' | 'wasmMjs';
    url: string;
    label: string;
    approxBytes: number;
  }>;
}

// Runtime WASM + JS glue for onnxruntime-web 1.21.0 bundled locally in public/ort (works offline without CDN)
const ORT_WASM_URL =
  typeof window !== 'undefined' && window.location?.origin
    ? `${window.location.origin}/ort/ort-wasm-simd-threaded.wasm`
    : '/ort/ort-wasm-simd-threaded.wasm';
const ORT_MJS_URL =
  typeof window !== 'undefined' && window.location?.origin
    ? `${window.location.origin}/ort/ort-wasm-simd-threaded.mjs`
    : '/ort/ort-wasm-simd-threaded.mjs';

export const AUTO_LISTEN_MODEL_SPECS: Record<AutoListenModelProfile, AutoListenModelSpec> = {
  fast: {
    profile: 'fast',
    label: 'Rápido (~55 MB)',
    description: 'Ideal para notebooks comuns. Resposta rápida em português.',
    approxMb: 55,
    baseUrl: 'https://huggingface.co/Xenova/whisper-tiny/resolve/main',
    files: [
      {
        key: 'wasmMjs',
        url: ORT_MJS_URL,
        label: 'Conector local ONNX',
        approxBytes: 30_000,
      },
      {
        key: 'wasmBinary',
        url: ORT_WASM_URL,
        label: 'Motor local ONNX',
        approxBytes: 12_700_000,
      },
      {
        key: 'tokenizer',
        url: 'https://huggingface.co/Xenova/whisper-tiny/resolve/main/tokenizer.json',
        label: 'Vocabulário PT-BR',
        approxBytes: 2_480_000,
      },
      {
        key: 'encoder',
        url: 'https://huggingface.co/Xenova/whisper-tiny/resolve/main/onnx/encoder_model_quantized.onnx',
        label: 'Codificador de áudio',
        approxBytes: 9_500_000,
      },
      {
        key: 'decoder',
        url: 'https://huggingface.co/Xenova/whisper-tiny/resolve/main/onnx/decoder_model_quantized.onnx',
        label: 'Decodificador de voz',
        approxBytes: 31_000_000,
      },
    ],
  },
  balanced: {
    profile: 'balanced',
    label: 'Equilibrado (~92 MB)',
    description: 'Maior precisão para louvor cantado com banda e eco.',
    approxMb: 92,
    baseUrl: 'https://huggingface.co/Xenova/whisper-base/resolve/main',
    files: [
      {
        key: 'wasmMjs',
        url: ORT_MJS_URL,
        label: 'Conector local ONNX',
        approxBytes: 30_000,
      },
      {
        key: 'wasmBinary',
        url: ORT_WASM_URL,
        label: 'Motor local ONNX',
        approxBytes: 12_700_000,
      },
      {
        key: 'tokenizer',
        url: 'https://huggingface.co/Xenova/whisper-base/resolve/main/tokenizer.json',
        label: 'Vocabulário PT-BR',
        approxBytes: 2_480_000,
      },
      {
        key: 'encoder',
        url: 'https://huggingface.co/Xenova/whisper-base/resolve/main/onnx/encoder_model_quantized.onnx',
        label: 'Codificador de áudio',
        approxBytes: 22_000_000,
      },
      {
        key: 'decoder',
        url: 'https://huggingface.co/Xenova/whisper-base/resolve/main/onnx/decoder_model_quantized.onnx',
        label: 'Decodificador de voz',
        approxBytes: 55_000_000,
      },
    ],
  },
};

export const DEFAULT_AUTO_LISTEN_PREFS: AutoListenPreferences = {
  preferredDeviceId: '',
  modelProfile: 'fast',
  sensitivity: 0.035,
  confidenceThreshold: 0.52,
  cooldownSeconds: 2.4,
  manualHoldSeconds: 6,
  verseDetectionEnabled: true,
};

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function loadAutoListenPreferences(): AutoListenPreferences {
  try {
    const raw = localStorage.getItem(AUTO_LISTEN_PREFS_KEY);
    if (!raw) return { ...DEFAULT_AUTO_LISTEN_PREFS };
    const parsed = JSON.parse(raw) as Partial<AutoListenPreferences>;
    return {
      preferredDeviceId:
        typeof parsed.preferredDeviceId === 'string' ? parsed.preferredDeviceId : '',
      modelProfile: parsed.modelProfile === 'balanced' ? 'balanced' : 'fast',
      sensitivity: clampNumber(parsed.sensitivity, 0.01, 0.25, DEFAULT_AUTO_LISTEN_PREFS.sensitivity),
      confidenceThreshold: clampNumber(
        parsed.confidenceThreshold,
        0.35,
        0.85,
        DEFAULT_AUTO_LISTEN_PREFS.confidenceThreshold
      ),
      cooldownSeconds: clampNumber(
        parsed.cooldownSeconds,
        1.5,
        8,
        DEFAULT_AUTO_LISTEN_PREFS.cooldownSeconds
      ),
      manualHoldSeconds: clampNumber(
        parsed.manualHoldSeconds,
        3,
        15,
        DEFAULT_AUTO_LISTEN_PREFS.manualHoldSeconds
      ),
      verseDetectionEnabled:
        typeof parsed.verseDetectionEnabled === 'boolean'
          ? parsed.verseDetectionEnabled
          : true,
    };
  } catch {
    return { ...DEFAULT_AUTO_LISTEN_PREFS };
  }
}

export function saveAutoListenPreferences(prefs: AutoListenPreferences): void {
  try {
    localStorage.setItem(AUTO_LISTEN_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export async function isAutoListenModelCached(profile: AutoListenModelProfile): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  try {
    const cache = await caches.open(AUTO_LISTEN_CACHE_NAME);
    const spec = AUTO_LISTEN_MODEL_SPECS[profile];
    for (const file of spec.files) {
      const hit = await cache.match(file.url);
      if (!hit || !hit.ok) return false;
      const lenHeader = hit.headers.get('content-length');
      if (lenHeader !== null && Number(lenHeader) < 1024) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function getCachedModelSizeBytes(profile: AutoListenModelProfile): Promise<number> {
  if (typeof caches === 'undefined') return 0;
  try {
    const cache = await caches.open(AUTO_LISTEN_CACHE_NAME);
    const spec = AUTO_LISTEN_MODEL_SPECS[profile];
    let total = 0;
    for (const file of spec.files) {
      const hit = await cache.match(file.url);
      if (!hit) continue;
      const len = Number(hit.headers.get('content-length') || 0);
      if (len > 0) {
        total += len;
      } else {
        const buf = await hit.arrayBuffer();
        total += buf.byteLength;
      }
    }
    return total;
  } catch {
    return 0;
  }
}

export async function downloadAutoListenModel(
  profile: AutoListenModelProfile,
  onProgress: (progress: number, label: string) => void,
  signal?: AbortSignal
): Promise<void> {
  if (typeof caches === 'undefined') {
    throw new Error('Este navegador não oferece armazenamento offline para o modelo de voz.');
  }
  const cache = await caches.open(AUTO_LISTEN_CACHE_NAME);
  const spec = AUTO_LISTEN_MODEL_SPECS[profile];
  const totalApprox = spec.files.reduce((sum, f) => sum + f.approxBytes, 0);
  let bytesCompletedBefore = 0;

  for (const file of spec.files) {
    if (signal?.aborted) {
      throw new DOMException('Download cancelado.', 'AbortError');
    }

    const existing = await cache.match(file.url);
    if (existing && existing.ok) {
      bytesCompletedBefore += file.approxBytes;
      onProgress(
        Math.min(0.99, bytesCompletedBefore / totalApprox),
        `${file.label} já em cache`
      );
      continue;
    }

    onProgress(Math.min(0.99, bytesCompletedBefore / totalApprox), `Baixando ${file.label}...`);
    const response = await fetch(file.url, { signal, mode: 'cors' });
    if (!response.ok) {
      throw new Error(`Falha ao baixar ${file.label} (HTTP ${response.status}).`);
    }

    const contentLength = Number(response.headers.get('content-length') || file.approxBytes);
    const body = response.body;
    if (!body) {
      const buffer = await response.arrayBuffer();
      await cache.put(
        file.url,
        new Response(buffer, {
          status: 200,
          headers: {
            'Content-Type': response.headers.get('content-type') || 'application/octet-stream',
            'Content-Length': String(buffer.byteLength),
          },
        })
      );
      bytesCompletedBefore += file.approxBytes;
      continue;
    }

    const reader = body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    let lastReportAt = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.byteLength;
        const now = performance.now();
        if (now - lastReportAt > 80) {
          lastReportAt = now;
          const fileFrac = contentLength > 0 ? Math.min(1, received / contentLength) : 0.5;
          const overall = (bytesCompletedBefore + file.approxBytes * fileFrac) / totalApprox;
          const mb = (received / (1024 * 1024)).toFixed(1);
          onProgress(Math.min(0.99, overall), `${file.label} · ${mb} MB`);
        }
      }
    }

    const merged = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }

    await cache.put(
      file.url,
      new Response(merged, {
        status: 200,
        headers: {
          'Content-Type': response.headers.get('content-type') || 'application/octet-stream',
          'Content-Length': String(merged.byteLength),
        },
      })
    );

    bytesCompletedBefore += file.approxBytes;
  }

  onProgress(1, 'Modelo offline pronto');
}

export async function clearAutoListenModels(): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    await caches.delete(AUTO_LISTEN_CACHE_NAME);
  } catch {
    // ignore
  }
}

export interface LoadedAutoListenAssets {
  encoder: ArrayBuffer;
  decoder: ArrayBuffer;
  tokenizerJson: string;
  wasmBinary: ArrayBuffer;
  wasmMjsText: string;
}

export async function loadCachedAutoListenAssets(
  profile: AutoListenModelProfile
): Promise<LoadedAutoListenAssets> {
  if (typeof caches === 'undefined') {
    throw new Error('Cache offline indisponível neste navegador.');
  }
  const cache = await caches.open(AUTO_LISTEN_CACHE_NAME);
  const spec = AUTO_LISTEN_MODEL_SPECS[profile];

  const getFile = async (
    key: 'encoder' | 'decoder' | 'tokenizer' | 'wasmBinary' | 'wasmMjs'
  ) => {
    const file = spec.files.find((f) => f.key === key);
    if (!file) throw new Error(`Arquivo ${key} ausente na especificação do modelo.`);
    const hit = await cache.match(file.url);
    if (!hit || !hit.ok) {
      throw new Error('Modelo offline incompleto. Baixe novamente para usar sem internet.');
    }
    return hit;
  };

  const [encoderRes, decoderRes, tokenizerRes, wasmRes, mjsRes] = await Promise.all([
    getFile('encoder'),
    getFile('decoder'),
    getFile('tokenizer'),
    getFile('wasmBinary'),
    getFile('wasmMjs'),
  ]);

  const [encoder, decoder, tokenizerJson, wasmBinary, wasmMjsText] = await Promise.all([
    encoderRes.arrayBuffer(),
    decoderRes.arrayBuffer(),
    tokenizerRes.text(),
    wasmRes.arrayBuffer(),
    mjsRes.text(),
  ]);

  if (
    encoder.byteLength < 100_000 ||
    decoder.byteLength < 100_000 ||
    wasmBinary.byteLength < 100_000 ||
    tokenizerJson.length < 100
  ) {
    throw new Error(
      'Arquivo do modelo offline está vazio ou corrompido. Limpe o cache e baixe novamente.'
    );
  }

  return { encoder, decoder, tokenizerJson, wasmBinary, wasmMjsText };
}
