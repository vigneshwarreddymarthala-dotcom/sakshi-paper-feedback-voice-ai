export function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function getSupportedAudioMimeType(): string {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/ogg',
    'audio/mp4',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function encodePcmToWav16k(
  chunks: Float32Array[],
  inputSampleRate: number
): Blob {
  let totalLength = 0;
  for (const c of chunks) totalLength += c.length;

  const merged = new Float32Array(totalLength);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }

  const targetRate = 16000;
  let samples: Float32Array;
  if (inputSampleRate === targetRate || totalLength === 0) {
    samples = merged;
  } else {
    const ratio = inputSampleRate / targetRate;
    const newLength = Math.max(1, Math.floor(totalLength / ratio));
    samples = new Float32Array(newLength);
    for (let i = 0; i < newLength; i++) {
      const start = Math.floor(i * ratio);
      const end = Math.min(totalLength, Math.floor((i + 1) * ratio));
      let sum = 0;
      let count = 0;
      for (let j = start; j < end; j++) {
        sum += merged[j];
        count++;
      }
      samples[i] = count > 0 ? sum / count : merged[start] || 0;
    }
  }

  const wavBuffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(wavBuffer);
  const writeStr = (pos: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(pos + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let pos = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(pos, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    pos += 2;
  }

  return new Blob([wavBuffer], { type: 'audio/wav' });
}

export async function ensureSttCompatibleBlob(
  blob: Blob,
  mimeType: string
): Promise<{ blob: Blob; mimeType: string }> {
  const lower = (mimeType || blob.type || '').toLowerCase();
  if (lower.includes('webm') || lower.includes('ogg') || lower.includes('wav')) {
    return { blob, mimeType: lower || 'audio/webm' };
  }

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const arrayBuf = await blob.arrayBuffer();
    const decodeCtx = new AudioCtx();
    const decoded = await decodeCtx.decodeAudioData(arrayBuf.slice(0));
    const channelData = decoded.getChannelData(0);
    const sampleRate = decoded.sampleRate;
    await decodeCtx.close();
    const wavBlob = encodePcmToWav16k([channelData], sampleRate);
    return { blob: wavBlob, mimeType: 'audio/wav' };
  } catch {
    return { blob, mimeType };
  }
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createUnlockedAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const silent = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = silent;
    src.connect(ctx.destination);
    src.start(0);
    return ctx;
  } catch {
    return null;
  }
}

export async function playAudioBlobOnContext(
  ctx: AudioContext,
  blob: Blob,
  registerStop: (stopFn: () => void) => void
): Promise<void> {
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }
  const arrayBuf = await blob.arrayBuffer();
  const decoded = await new Promise<AudioBuffer>((resolve, reject) => {
    const res = ctx.decodeAudioData(
      arrayBuf.slice(0),
      (buf) => resolve(buf),
      (err) => reject(err)
    );
    if (res && typeof (res as Promise<AudioBuffer>).then === 'function') {
      (res as Promise<AudioBuffer>).then(resolve, reject);
    }
  });

  return new Promise<void>((resolve) => {
    let finished = false;
    const source = ctx.createBufferSource();
    source.buffer = decoded;
    source.connect(ctx.destination);

    const done = () => {
      if (finished) return;
      finished = true;
      resolve();
    };

    registerStop(() => {
      try {
        source.stop();
      } catch {
        // ignore
      }
      done();
    });

    source.onended = done;
    source.start(0);
  });
}

export async function playRingTone(
  durationMs = 850,
  sharedCtx?: AudioContext | null
): Promise<void> {
  try {
    const ctx = sharedCtx || createUnlockedAudioContext();
    if (!ctx) {
      await new Promise((r) => setTimeout(r, durationMs));
      return;
    }
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'sine';
    osc1.frequency.value = 440;
    osc2.frequency.value = 480;

    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.05);
    gain.gain.setValueAtTime(0.08, now + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.43);

    gain.gain.setValueAtTime(0.001, now + 0.52);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.57);
    gain.gain.setValueAtTime(0.08, now + 0.78);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.84);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);

    await new Promise((r) => setTimeout(r, durationMs));
    try {
      osc1.stop();
      osc2.stop();
      osc1.disconnect();
      osc2.disconnect();
      gain.disconnect();
    } catch {
      // ignore
    }

    if (!sharedCtx) {
      await ctx.close();
    }
  } catch {
    await new Promise((r) => setTimeout(r, durationMs));
  }
}

export function speakWithBrowserFallback(text: string, lang = 'te-IN'): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setTimeout(resolve, 1800);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.rate = 0.98;
    utter.onend = () => resolve();
    utter.onerror = () => resolve();
    window.speechSynthesis.speak(utter);
  });
}
