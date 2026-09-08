const TARGET_RATE = 16_000;
const WORKLET = `
class MicProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch && ch.length) this.port.postMessage(ch.slice());
    return true;
  }
}
registerProcessor("mic-processor", MicProcessor);
`;

export function encodeWav(float32, sampleRate = TARGET_RATE) {
  const n = float32.length;
  const buffer = new ArrayBuffer(44 + n * 2);
  const view = new DataView(buffer);
  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + n * 2, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, "data");
  view.setUint32(40, n * 2, true);
  let offset = 44;
  for (let i = 0; i < n; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

function writeString(view, offset, str) {
  for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
}

export function downsample(input, inputRate, outputRate = TARGET_RATE) {
  if (inputRate === outputRate) return input;
  const ratio = inputRate / outputRate;
  const outLength = Math.floor(input.length / ratio);
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const idx = i * ratio;
    const i0 = Math.floor(idx);
    const i1 = Math.min(i0 + 1, input.length - 1);
    const frac = idx - i0;
    out[i] = input[i0] * (1 - frac) + input[i1] * frac;
  }
  return out;
}

export function mergeFloat32(parts) {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Float32Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

export async function fileToChunks(file, chunkSeconds = 15) {
  const ctx = new AudioContext();
  try {
    const audio = await ctx.decodeAudioData(await file.arrayBuffer());
    const pcm = audio.numberOfChannels > 1 ? mixMono(audio) : audio.getChannelData(0);
    const down = downsample(pcm, audio.sampleRate, TARGET_RATE);
    return sliceChunks(down, chunkSeconds);
  } finally {
    await ctx.close();
  }
}

export function sliceChunks(pcm16k, chunkSeconds = 15) {
  const chunkLen = TARGET_RATE * chunkSeconds;
  const chunks = [];
  for (let i = 0, index = 0; i < pcm16k.length; i += chunkLen, index++) {
    const slice = pcm16k.subarray(i, Math.min(i + chunkLen, pcm16k.length));
    if (!slice.length) continue;
    chunks.push({
      blob: encodeWav(slice, TARGET_RATE),
      index,
      offsetSeconds: index * chunkSeconds,
    });
  }
  return chunks;
}

function mixMono(audioBuffer) {
  const len = audioBuffer.length;
  const out = new Float32Array(len);
  const channels = audioBuffer.numberOfChannels;
  for (let c = 0; c < channels; c++) {
    const data = audioBuffer.getChannelData(c);
    for (let i = 0; i < len; i++) out[i] += data[i] / channels;
  }
  return out;
}

export class LiveRecorder {
  constructor({ chunkSeconds = 15, onChunk, onLevel } = {}) {
    this.chunkSeconds = chunkSeconds;
    this.onChunk = onChunk;
    this.onLevel = onLevel;
    this.paused = false;
    this.recording = false;
    this.nativeRate = 48000;
    this._parts = [];
    this._partLen = 0;
    this._index = 0;
    this._stopCapture = null;
    this._queue = Promise.resolve();
    this.stream = null;
    this.audioContext = null;
    this.analyser = null;
  }

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
    });
    this.audioContext = new AudioContext();
    this.nativeRate = this.audioContext.sampleRate;
    const source = this.audioContext.createMediaStreamSource(this.stream);
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 256;
    source.connect(this.analyser);
    this._stopCapture = await startCapture(this.audioContext, source, (pcm) => this._onPcm(pcm));
    this.recording = true;
    this.paused = false;
    this._raf = requestAnimationFrame(() => this._tickLevel());
  }

  pause() {
    this.paused = true;
  }

  resume() {
    this.paused = false;
  }

  async stop() {
    this.recording = false;
    this.paused = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    if (this._stopCapture) this._stopCapture();
    this.stream?.getTracks().forEach((t) => t.stop());
    if (this.audioContext) await this.audioContext.close();
    await this._enqueue(() => this._flush());
  }

  _onPcm(pcm) {
    if (!this.recording || this.paused) return;
    this._parts.push(pcm);
    this._partLen += pcm.length;
    const need = Math.floor(this.chunkSeconds * this.nativeRate);
    while (this._partLen >= need) {
      const take = this._take(need);
      this._enqueue(() => this._send(take));
    }
  }

  _enqueue(fn) {
    this._queue = this._queue.then(fn).catch((err) => console.error(err));
    return this._queue;
  }

  _take(sampleCount) {
    const merged = mergeFloat32(this._parts);
    const take = merged.subarray(0, sampleCount).slice();
    const rest = merged.subarray(sampleCount);
    this._parts = rest.length ? [rest] : [];
    this._partLen = rest.length;
    return take;
  }

  async _flush() {
    if (this._partLen > this.nativeRate * 0.4) {
      await this._send(this._take(this._partLen));
    }
    this._parts = [];
    this._partLen = 0;
  }

  async _send(nativePcm) {
    const down = downsample(nativePcm, this.nativeRate, TARGET_RATE);
    const blob = encodeWav(down, TARGET_RATE);
    const index = this._index++;
    const offsetSeconds = index * this.chunkSeconds;
    this.onChunk?.({ blob, index, offsetSeconds });
  }

  _tickLevel() {
    if (!this.analyser || !this.recording) return;
    const data = new Uint8Array(this.analyser.fftSize);
    this.analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const v = (data[i] - 128) / 128;
      sum += v * v;
    }
    this.onLevel?.(this.paused ? 0 : Math.sqrt(sum / data.length));
    this._raf = requestAnimationFrame(() => this._tickLevel());
  }
}

async function startCapture(audioContext, source, onPcm) {
  try {
    const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
    await audioContext.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const node = new AudioWorkletNode(audioContext, "mic-processor");
    node.port.onmessage = (e) => onPcm(e.data);
    const mute = audioContext.createGain();
    mute.gain.value = 0;
    source.connect(node);
    node.connect(mute);
    mute.connect(audioContext.destination);
    return () => {
      node.port.onmessage = null;
      source.disconnect(node);
      node.disconnect();
      mute.disconnect();
    };
  } catch {
    const proc = audioContext.createScriptProcessor(4096, 1, 1);
    proc.onaudioprocess = (e) => onPcm(new Float32Array(e.inputBuffer.getChannelData(0)));
    const mute = audioContext.createGain();
    mute.gain.value = 0;
    source.connect(proc);
    proc.connect(mute);
    mute.connect(audioContext.destination);
    return () => {
      proc.onaudioprocess = null;
      source.disconnect(proc);
      proc.disconnect();
      mute.disconnect();
    };
  }
}
