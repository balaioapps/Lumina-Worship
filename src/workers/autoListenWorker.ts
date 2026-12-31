import * as ort from 'onnxruntime-web/wasm';

const N_FFT = 400;
const HOP_LENGTH = 160;
const N_BINS = N_FFT / 2 + 1; // 201
const N_MELS = 80;
const N_FRAMES = 3000; // 30s at 100 fps
const SAMPLE_RATE = 16000;

interface InitMessage {
  type: 'init';
  encoder: ArrayBuffer;
  decoder: ArrayBuffer;
  tokenizerJson: string;
  wasmBinary: ArrayBuffer;
  wasmMjsText?: string;
}

interface TranscribeMessage {
  type: 'transcribe';
  requestId: number;
  audio: Float32Array;
}

type IncomingMessage = InitMessage | TranscribeMessage;

interface TokenizerData {
  model?: { vocab?: Record<string, number> };
  added_tokens?: Array<{ id: number; content: string; special?: boolean }>;
}

let encoderSession: ort.InferenceSession | null = null;
let decoderSession: ort.InferenceSession | null = null;
let idToToken: string[] = [];
let specialTokenIds = new Set<number>();
let byteDecoder: Map<string, number> | null = null;

let tokenSot = 50258;
let tokenPt = 50267;
let tokenTranscribe = 50359;
let tokenNoTimestamps = 50363;
let tokenEos = 50257;

let hannWindow: Float32Array | null = null;
let cosTable: Float32Array | null = null;
let sinTable: Float32Array | null = null;
let melFilters: Float32Array | null = null;

const utf8Decoder = new TextDecoder('utf-8', { fatal: false });
const utf8Encoder = new TextEncoder();

function buildByteDecoder(): Map<string, number> {
  const bs: number[] = [];
  for (let i = 33; i <= 126; i++) bs.push(i);
  for (let i = 161; i <= 172; i++) bs.push(i);
  for (let i = 174; i <= 255; i++) bs.push(i);
  const cs = bs.slice();
  let n = 0;
  for (let b = 0; b < 256; b++) {
    if (!bs.includes(b)) {
      bs.push(b);
      cs.push(256 + n);
      n += 1;
    }
  }
  const map = new Map<string, number>();
  for (let i = 0; i < bs.length; i++) {
    map.set(String.fromCharCode(cs[i]), bs[i]);
  }
  return map;
}

function hzToMelSlaney(freq: number): number {
  const fSp = 200.0 / 3.0;
  const minLogHz = 1000.0;
  const minLogMel = minLogHz / fSp;
  const logStep = Math.log(6.4) / 27.0;
  if (freq >= minLogHz) {
    return minLogMel + Math.log(freq / minLogHz) / logStep;
  }
  return freq / fSp;
}

function melToHzSlaney(mel: number): number {
  const fSp = 200.0 / 3.0;
  const minLogHz = 1000.0;
  const minLogMel = minLogHz / fSp;
  const logStep = Math.log(6.4) / 27.0;
  if (mel >= minLogMel) {
    return minLogHz * Math.exp(logStep * (mel - minLogMel));
  }
  return fSp * mel;
}

function ensureDspTables() {
  if (hannWindow && cosTable && sinTable && melFilters) return;

  hannWindow = new Float32Array(N_FFT);
  for (let n = 0; n < N_FFT; n++) {
    hannWindow[n] = 0.5 * (1 - Math.cos((2 * Math.PI * n) / N_FFT));
  }

  cosTable = new Float32Array(N_BINS * N_FFT);
  sinTable = new Float32Array(N_BINS * N_FFT);
  for (let k = 0; k < N_BINS; k++) {
    const base = k * N_FFT;
    const freq = (2 * Math.PI * k) / N_FFT;
    for (let n = 0; n < N_FFT; n++) {
      const angle = freq * n;
      cosTable[base + n] = Math.cos(angle);
      sinTable[base + n] = Math.sin(angle);
    }
  }

  melFilters = new Float32Array(N_MELS * N_BINS);
  const fftFreqs = new Float32Array(N_BINS);
  for (let k = 0; k < N_BINS; k++) {
    fftFreqs[k] = (k * (SAMPLE_RATE / 2)) / (N_BINS - 1);
  }
  const minMel = hzToMelSlaney(0);
  const maxMel = hzToMelSlaney(SAMPLE_RATE / 2);
  const melPts = new Float32Array(N_MELS + 2);
  for (let i = 0; i < N_MELS + 2; i++) {
    melPts[i] = melToHzSlaney(minMel + ((maxMel - minMel) * i) / (N_MELS + 1));
  }

  for (let m = 0; m < N_MELS; m++) {
    const fLeft = melPts[m];
    const fCenter = melPts[m + 1];
    const fRight = melPts[m + 2];
    const enorm = 2.0 / Math.max(1e-12, fRight - fLeft);
    const row = m * N_BINS;
    for (let k = 0; k < N_BINS; k++) {
      const f = fftFreqs[k];
      const lower = (f - fLeft) / Math.max(1e-12, fCenter - fLeft);
      const upper = (fRight - f) / Math.max(1e-12, fRight - fCenter);
      melFilters[row + k] = Math.max(0, Math.min(lower, upper)) * enorm;
    }
  }
}

function computeWhisperLogMel(audio: Float32Array): Float32Array {
  ensureDspTables();
  const win = hannWindow!;
  const cos = cosTable!;
  const sin = sinTable!;
  const filters = melFilters!;

  const maxSamples = SAMPLE_RATE * 30;
  const effectiveLen = Math.min(audio.length, maxSamples);
  const pad = N_FFT / 2;
  const paddedLen = effectiveLen + 2 * pad;
  const padded = new Float32Array(paddedLen);

  for (let i = 0; i < pad; i++) {
    const srcIdx = Math.min(Math.max(0, effectiveLen - 1), pad - i);
    padded[i] = effectiveLen > 0 ? audio[srcIdx] : 0;
  }
  padded.set(audio.subarray(0, effectiveLen), pad);

  const activeFrames = Math.min(N_FRAMES, Math.max(1, Math.floor(effectiveLen / HOP_LENGTH)));

  const mel = new Float32Array(N_MELS * N_FRAMES);
  mel.fill(-10.0);

  const windowed = new Float32Array(N_FFT);
  const power = new Float32Array(N_BINS);
  let maxVal = -10.0;

  for (let f = 0; f < activeFrames; f++) {
    const start = f * HOP_LENGTH;
    for (let n = 0; n < N_FFT; n++) {
      const idx = start + n;
      windowed[n] = (idx < paddedLen ? padded[idx] : 0) * win[n];
    }

    for (let k = 0; k < N_BINS; k++) {
      const base = k * N_FFT;
      let re = 0;
      let im = 0;
      for (let n = 0; n < N_FFT; n++) {
        const s = windowed[n];
        re += s * cos[base + n];
        im -= s * sin[base + n];
      }
      power[k] = re * re + im * im;
    }

    for (let m = 0; m < N_MELS; m++) {
      const row = m * N_BINS;
      let sum = 0;
      for (let k = 0; k < N_BINS; k++) {
        const w = filters[row + k];
        if (w !== 0) sum += w * power[k];
      }
      const logVal = Math.log10(Math.max(1e-10, sum));
      mel[m * N_FRAMES + f] = logVal;
      if (logVal > maxVal) maxVal = logVal;
    }
  }

  const floor = maxVal - 8.0;
  for (let i = 0; i < mel.length; i++) {
    const clamped = mel[i] < floor ? floor : mel[i];
    mel[i] = (clamped + 4.0) / 4.0;
  }
  return mel;
}

function loadTokenizer(tokenizerJson: string) {
  const data = JSON.parse(tokenizerJson) as TokenizerData;
  const vocab = data.model?.vocab ?? {};
  const added = data.added_tokens ?? [];
  let maxId = 0;
  for (const id of Object.values(vocab)) {
    if (id > maxId) maxId = id;
  }
  for (const tok of added) {
    if (tok.id > maxId) maxId = tok.id;
  }
  idToToken = new Array<string>(maxId + 1).fill('');
  for (const [text, id] of Object.entries(vocab)) {
    idToToken[id] = text;
  }
  specialTokenIds = new Set<number>();
  for (const tok of added) {
    idToToken[tok.id] = tok.content;
    if (tok.special || (tok.content.startsWith('<|') && tok.content.endsWith('|>'))) {
      specialTokenIds.add(tok.id);
    }
    if (tok.content === '<|startoftranscript|>') tokenSot = tok.id;
    else if (tok.content === '<|pt|>') tokenPt = tok.id;
    else if (tok.content === '<|transcribe|>') tokenTranscribe = tok.id;
    else if (tok.content === '<|notimestamps|>') tokenNoTimestamps = tok.id;
    else if (tok.content === '<|endoftext|>') tokenEos = tok.id;
  }
  byteDecoder = buildByteDecoder();
}

function decodeTokens(tokenIds: number[]): string {
  if (!byteDecoder) return '';
  const bytes: number[] = [];
  for (const id of tokenIds) {
    if (id === tokenEos || specialTokenIds.has(id)) continue;
    const tok = idToToken[id];
    if (!tok) continue;
    for (let i = 0; i < tok.length; i++) {
      const b = byteDecoder.get(tok[i]);
      if (b !== undefined) {
        bytes.push(b);
      } else {
        const encoded = utf8Encoder.encode(tok[i]);
        for (const eb of encoded) bytes.push(eb);
      }
    }
  }
  return utf8Decoder.decode(new Uint8Array(bytes)).trim();
}

async function runTranscribe(audio: Float32Array): Promise<string> {
  if (!encoderSession || !decoderSession) {
    throw new Error('Modelo offline ainda não foi inicializado.');
  }

  const features = computeWhisperLogMel(audio);
  const inputName = encoderSession.inputNames[0] || 'input_features';
  const encTensor = new ort.Tensor('float32', features, [1, N_MELS, N_FRAMES]);
  const encOut = await encoderSession.run({ [inputName]: encTensor });
  const encOutName = encoderSession.outputNames[0] || 'last_hidden_state';
  const encoderHiddenStates = encOut[encOutName];
  if (!encoderHiddenStates) {
    encTensor.dispose?.();
    throw new Error('Saída do codificador de áudio inválida.');
  }

  const generated: number[] = [tokenSot, tokenPt, tokenTranscribe, tokenNoTimestamps];
  const promptLen = generated.length;
  const maxNewTokens = 24;
  const logitsName = decoderSession.outputNames[0] || 'logits';
  const decInputIdsName = decoderSession.inputNames.includes('input_ids')
    ? 'input_ids'
    : decoderSession.inputNames[0];
  const decEncName = decoderSession.inputNames.includes('encoder_hidden_states')
    ? 'encoder_hidden_states'
    : decoderSession.inputNames[1];

  let lastToken = -1;
  let repeatCount = 0;

  for (let step = 0; step < maxNewTokens; step++) {
    const idsBig = new BigInt64Array(generated.length);
    for (let i = 0; i < generated.length; i++) {
      idsBig[i] = BigInt(generated[i]);
    }
    const idsTensor = new ort.Tensor('int64', idsBig, [1, generated.length]);
    const feeds: Record<string, ort.Tensor> = {
      [decInputIdsName]: idsTensor,
      [decEncName]: encoderHiddenStates,
    };

    const decOut = await decoderSession.run(feeds);
    const logitsTensor = decOut[logitsName];
    if (!logitsTensor) {
      idsTensor.dispose?.();
      break;
    }

    const dims = logitsTensor.dims;
    const vocabSize = dims[dims.length - 1];
    const data = logitsTensor.data as Float32Array;
    const offset = (generated.length - 1) * vocabSize;

    let bestId = tokenEos;
    let bestScore = -Infinity;
    for (let v = 0; v < vocabSize; v++) {
      const score = data[offset + v];
      if (score > bestScore) {
        bestScore = score;
        bestId = v;
      }
    }

    idsTensor.dispose?.();
    logitsTensor.dispose?.();

    if (bestId === tokenEos) break;
    if (bestId === lastToken) {
      repeatCount += 1;
      if (repeatCount >= 3) break;
    } else {
      lastToken = bestId;
      repeatCount = 0;
    }
    if (bestId >= 50364 && step > 1) break;
    generated.push(bestId);
  }

  encTensor.dispose?.();
  encoderHiddenStates.dispose?.();

  return decodeTokens(generated.slice(promptLen));
}

self.onmessage = async (ev: MessageEvent<IncomingMessage>) => {
  const msg = ev.data;
  if (!msg) return;

  if (msg.type === 'init') {
    let fallbackMjsBlobUrl: string | null = null;
    try {
      if (!msg.wasmBinary || msg.wasmBinary.byteLength < 100_000) {
        throw new Error('Motor de voz offline incompleto ou corrompido. Limpe e baixe o modelo novamente.');
      }
      if (!msg.encoder || msg.encoder.byteLength < 100_000) {
        throw new Error('Codificador de áudio offline incompleto. Limpe e baixe o modelo novamente.');
      }
      if (!msg.decoder || msg.decoder.byteLength < 100_000) {
        throw new Error('Decodificador de voz offline incompleto. Limpe e baixe o modelo novamente.');
      }
      if (!msg.tokenizerJson || msg.tokenizerJson.length < 100) {
        throw new Error('Vocabulário offline inválido. Limpe e baixe o modelo novamente.');
      }

      self.postMessage({ type: 'stage', label: 'Carregando motor de voz...' });

      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;
      ort.env.wasm.initTimeout = 20_000;
      ort.env.wasm.wasmBinary = new Uint8Array(msg.wasmBinary);

      // Prefer same-origin connector script (avoids blob: dynamic import hangs in Workers / WebViews / CSP)
      const sameOriginMjs = `${self.location.origin}/ort/ort-wasm-simd-threaded.mjs`;
      ort.env.wasm.wasmPaths = { mjs: sameOriginMjs };

      ensureDspTables();
      loadTokenizer(msg.tokenizerJson);

      const sessionOptions: ort.InferenceSession.SessionOptions = {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'basic',
      };

      const createSessions = async () => {
        self.postMessage({ type: 'stage', label: 'Preparando codificador...' });
        encoderSession = await ort.InferenceSession.create(
          new Uint8Array(msg.encoder),
          sessionOptions
        );
        self.postMessage({ type: 'stage', label: 'Preparando decodificador...' });
        decoderSession = await ort.InferenceSession.create(
          new Uint8Array(msg.decoder),
          sessionOptions
        );
      };

      try {
        await createSessions();
      } catch (firstErr) {
        // Fallback: try cached mjs blob only if same-origin connector failed to load
        if (msg.wasmMjsText && !encoderSession) {
          self.postMessage({ type: 'stage', label: 'Tentando conector alternativo...' });
          fallbackMjsBlobUrl = URL.createObjectURL(
            new Blob([msg.wasmMjsText], { type: 'text/javascript' })
          );
          ort.env.wasm.wasmPaths = { mjs: fallbackMjsBlobUrl };
          await createSessions();
        } else {
          throw firstErr;
        }
      }

      self.postMessage({ type: 'ready' });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Falha ao inicializar o motor offline de voz.';
      self.postMessage({ type: 'error', error: message });
    } finally {
      if (fallbackMjsBlobUrl) {
        try {
          URL.revokeObjectURL(fallbackMjsBlobUrl);
        } catch {
          // ignore
        }
      }
    }
    return;
  }

  if (msg.type === 'transcribe') {
    try {
      const text = await runTranscribe(msg.audio);
      self.postMessage({ type: 'result', requestId: msg.requestId, text });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha ao reconhecer o áudio local.';
      self.postMessage({ type: 'error', requestId: msg.requestId, error: message });
    }
  }
};

// Signal immediately that worker module loaded successfully
self.postMessage({ type: 'boot' });
