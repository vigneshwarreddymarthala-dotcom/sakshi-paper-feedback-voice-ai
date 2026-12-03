import { useEffect, useRef, useState } from 'react';
import {
  Phone,
  PhoneOff,
  Mic,
  Volume2,
  ArrowRight,
  Loader2,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Newspaper,
} from 'lucide-react';
import type {
  AppLanguageCode,
  CustomerProfile,
  InterviewQuestion,
  PaperFeedbackCard,
  QuestionTemplate,
  VoiceSettings,
} from '../types';
import { getUiCopy } from '../i18n';
import {
  blobToBase64,
  createUnlockedAudioContext,
  encodePcmToWav16k,
  ensureSttCompatibleBlob,
  formatDuration,
  getSupportedAudioMimeType,
  isIOSDevice,
  playAudioBlobOnContext,
  playRingTone,
  speakWithBrowserFallback,
} from '../utils/audio';
import { FeedbackCard } from './FeedbackCard';

type CallPhase =
  | 'idle'
  | 'ringing'
  | 'ai_speaking'
  | 'listening'
  | 'generating'
  | 'completed';

interface RecordedAnswerDraft {
  questionId: string;
  order: number;
  labelLocal: string;
  labelEnglish: string;
  questionSpoken: string;
  questionEnglish: string;
  answerLocal: string;
  answerEnglish: string;
  audioBase64: string | null;
  mimeType: string | null;
  audioDurationSec: number;
}

interface CallInterfaceProps {
  profile: CustomerProfile;
  settings: VoiceSettings;
  questionTemplates: QuestionTemplate[];
  onCardCreated: (card: PaperFeedbackCard) => void;
  onCallActiveChange: (active: boolean) => void;
}

export function CallInterface({
  profile,
  settings,
  questionTemplates,
  onCardCreated,
  onCallActiveChange,
}: CallInterfaceProps) {
  const copy = getUiCopy(profile.language);

  const [phase, setPhase] = useState<CallPhase>('idle');
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [callSeconds, setCallSeconds] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completedCount, setCompletedCount] = useState(0);
  const [createdCard, setCreatedCard] = useState<PaperFeedbackCard | null>(null);
  const [speechDetected, setSpeechDetected] = useState(false);

  const cancelledRef = useRef(false);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const stopAudioSourceRef = useRef<(() => void) | null>(null);
  const stopListeningResolveRef = useRef<(() => void) | null>(null);
  const vadFrameRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const callStartedAtRef = useRef<string>('');
  const callStartTimestampRef = useRef<number>(0);
  const ttsPreloadMapRef = useRef<
    Map<string, Promise<{ blob: Blob; provider: string } | null>>
  >(new Map());

  const isCallActive = phase !== 'idle' && phase !== 'completed';

  useEffect(() => {
    onCallActiveChange(isCallActive);
  }, [isCallActive, onCallActiveChange]);

  useEffect(() => {
    if (!isCallActive) return;
    const timer = window.setInterval(() => {
      setCallSeconds(
        Math.max(0, Math.floor((Date.now() - callStartTimestampRef.current) / 1000))
      );
    }, 500);
    return () => window.clearInterval(timer);
  }, [isCallActive]);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      cleanupMedia();
    };
  }, []);

  function cleanupMedia() {
    if (vadFrameRef.current) {
      cancelAnimationFrame(vadFrameRef.current);
      vadFrameRef.current = null;
    }
    if (stopAudioSourceRef.current) {
      try {
        stopAudioSourceRef.current();
      } catch {
        // ignore
      }
      stopAudioSourceRef.current = null;
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setMicLevel(0);
  }

  function fetchTtsClip(
    text: string,
    langCode: AppLanguageCode
  ): Promise<{ blob: Blob; provider: string } | null> {
    const key = `${langCode}:${settings.provider}:${settings.voiceGender}:${text}`;
    const existing = ttsPreloadMapRef.current.get(key);
    if (existing) return existing;

    const promise = (async () => {
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (settings.provider === 'elevenlabs' && settings.elevenLabsApiKey.trim()) {
          headers['x-elevenlabs-key'] = settings.elevenLabsApiKey.trim();
        }
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            text,
            languageCode: langCode,
            provider: settings.provider,
            voiceGender: settings.voiceGender,
            elevenLabsVoiceId: settings.elevenLabsVoiceId || undefined,
          }),
        });
        if (!res.ok) return null;
        const provider = res.headers.get('X-TTS-Provider') || settings.provider;
        const blob = await res.blob();
        return { blob, provider };
      } catch {
        return null;
      }
    })();

    ttsPreloadMapRef.current.set(key, promise);
    return promise;
  }

  async function speakText(
    text: string,
    langCode: AppLanguageCode
  ): Promise<string> {
    if (cancelledRef.current) return settings.provider;

    try {
      const clip = await fetchTtsClip(text, langCode);
      if (!clip) throw new Error('TTS unavailable');
      if (cancelledRef.current) return clip.provider;

      if (audioCtxRef.current) {
        try {
          await playAudioBlobOnContext(
            audioCtxRef.current,
            clip.blob,
            (stopFn) => {
              stopAudioSourceRef.current = stopFn;
            }
          );
          stopAudioSourceRef.current = null;
          return clip.provider;
        } catch {
          stopAudioSourceRef.current = null;
        }
      }

      const url = URL.createObjectURL(clip.blob);
      await new Promise<void>((resolve) => {
        const audio = new Audio(url);
        audio.setAttribute('playsinline', 'true');
        audioElRef.current = audio;
        audio.onended = () => {
          URL.revokeObjectURL(url);
          audioElRef.current = null;
          resolve();
        };
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          audioElRef.current = null;
          resolve();
        };
        audio.play().catch(() => {
          URL.revokeObjectURL(url);
          audioElRef.current = null;
          resolve();
        });
      });

      return clip.provider;
    } catch {
      if (!cancelledRef.current) {
        await speakWithBrowserFallback(text, langCode);
      }
      return 'browser-fallback';
    }
  }

  async function recordUserAnswerViaWebAudio(
    stream: MediaStream,
    ctx: AudioContext
  ): Promise<{ blob: Blob; mimeType: string; durationSec: number }> {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const startTime = Date.now();
    setSpeechDetected(false);

    return new Promise((resolve) => {
      let stopped = false;
      const pcmChunks: Float32Array[] = [];
      let heardSpeechAt: number | null = null;
      let lastSoundAt = Date.now();
      const maxDurationMs = 35000;

      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;

      const finishRecording = () => {
        if (stopped) return;
        stopped = true;
        stopListeningResolveRef.current = null;
        setMicLevel(0);

        try {
          processor.onaudioprocess = null;
          source.disconnect();
          processor.disconnect();
          silentGain.disconnect();
        } catch {
          // ignore
        }

        const wavBlob = encodePcmToWav16k(pcmChunks, ctx.sampleRate);
        const durationSec = Math.max(
          1,
          Math.round((Date.now() - startTime) / 1000)
        );
        resolve({ blob: wavBlob, mimeType: 'audio/wav', durationSec });
      };

      stopListeningResolveRef.current = finishRecording;

      processor.onaudioprocess = (event) => {
        if (stopped || cancelledRef.current) return;
        const input = event.inputBuffer.getChannelData(0);
        const copy = new Float32Array(input.length);
        copy.set(input);
        pcmChunks.push(copy);

        let sum = 0;
        for (let i = 0; i < copy.length; i++) sum += copy[i] * copy[i];
        const rms = Math.sqrt(sum / copy.length);
        setMicLevel(Math.min(100, Math.round(rms * 420)));

        const now = Date.now();
        if (rms > 0.02) {
          if (!heardSpeechAt) {
            heardSpeechAt = now;
            setSpeechDetected(true);
          }
          lastSoundAt = now;
        }

        if (
          settings.autoAdvance &&
          heardSpeechAt &&
          now - heardSpeechAt > 1000 &&
          now - lastSoundAt > 1900
        ) {
          finishRecording();
          return;
        }

        if (now - startTime > maxDurationMs) {
          finishRecording();
        }
      };

      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(ctx.destination);
    });
  }

  async function recordUserAnswer(
    stream: MediaStream
  ): Promise<{ blob: Blob; mimeType: string; durationSec: number }> {
    const mimeType = getSupportedAudioMimeType();
    const useWebAudioPcm =
      isIOSDevice() ||
      typeof MediaRecorder === 'undefined' ||
      (!mimeType.includes('webm') && !mimeType.includes('ogg'));

    if (useWebAudioPcm && audioCtxRef.current) {
      return recordUserAnswerViaWebAudio(stream, audioCtxRef.current);
    }

    const chunks: Blob[] = [];
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 })
      : new MediaRecorder(stream);
    mediaRecorderRef.current = recorder;

    const startTime = Date.now();
    setSpeechDetected(false);

    return new Promise((resolve) => {
      let stopped = false;
      let micSourceNode: MediaStreamAudioSourceNode | null = null;
      let analyserNode: AnalyserNode | null = null;

      const finishRecording = () => {
        if (stopped) return;
        stopped = true;
        stopListeningResolveRef.current = null;

        if (vadFrameRef.current) {
          cancelAnimationFrame(vadFrameRef.current);
          vadFrameRef.current = null;
        }
        try {
          micSourceNode?.disconnect();
          analyserNode?.disconnect();
        } catch {
          // ignore
        }
        setMicLevel(0);

        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      };

      stopListeningResolveRef.current = finishRecording;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunks, { type: finalMime });
        const durationSec = Math.max(1, Math.round((Date.now() - startTime) / 1000));
        resolve({ blob, mimeType: finalMime, durationSec });
      };

      recorder.start(250);

      try {
        const ctx = audioCtxRef.current || createUnlockedAudioContext();
        if (ctx) {
          if (ctx.state === 'suspended') void ctx.resume();
          micSourceNode = ctx.createMediaStreamSource(stream);
          analyserNode = ctx.createAnalyser();
          analyserNode.fftSize = 512;
          micSourceNode.connect(analyserNode);

          const dataArray = new Uint8Array(analyserNode.fftSize);
          let heardSpeechAt: number | null = null;
          let lastSoundAt = Date.now();

          const checkAudio = () => {
            if (stopped || cancelledRef.current || !analyserNode) return;
            analyserNode.getByteTimeDomainData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) {
              const val = (dataArray[i] - 128) / 128;
              sum += val * val;
            }
            const rms = Math.sqrt(sum / dataArray.length);
            setMicLevel(Math.min(100, Math.round(rms * 380)));

            const now = Date.now();
            if (rms > 0.025) {
              if (!heardSpeechAt) {
                heardSpeechAt = now;
                setSpeechDetected(true);
              }
              lastSoundAt = now;
            }

            if (
              settings.autoAdvance &&
              heardSpeechAt &&
              now - heardSpeechAt > 1000 &&
              now - lastSoundAt > 1850
            ) {
              finishRecording();
              return;
            }

            if (now - startTime > 35000) {
              finishRecording();
              return;
            }

            vadFrameRef.current = requestAnimationFrame(checkAudio);
          };

          vadFrameRef.current = requestAnimationFrame(checkAudio);
        }
      } catch {
        // user can tap Done Speaking
      }
    });
  }

  async function handleStartRing() {
    setErrorMsg(null);
    setCreatedCard(null);
    setCompletedCount(0);
    setCurrentIdx(0);
    setCallSeconds(0);
    cancelledRef.current = false;

    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
    }
    const sharedCtx = createUnlockedAudioContext();
    audioCtxRef.current = sharedCtx;

    try {
      setPhase('ringing');

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          'Microphone unavailable in this browser. Open in Safari or Chrome over HTTPS.'
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: isIOSDevice()
          ? true
          : {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
      });

      if (cancelledRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;

      if (sharedCtx && sharedCtx.state === 'suspended') {
        await sharedCtx.resume().catch(() => {});
      }

      const questionsPromise = fetch('/api/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile }),
      }).then((r) => {
        if (!r.ok) throw new Error('Failed to load questions');
        return r.json() as Promise<{
          language: AppLanguageCode;
          questions: InterviewQuestion[];
          closingSpoken: string;
        }>;
      });

      const qDataAndPreload = questionsPromise.then(async (data) => {
        const lang = data.language || profile.language;
        if (data.questions[0]) {
          await fetchTtsClip(data.questions[0].textSpoken, lang);
        }
        for (let idx = 1; idx < data.questions.length; idx++) {
          void fetchTtsClip(data.questions[idx].textSpoken, lang);
        }
        void fetchTtsClip(data.closingSpoken, lang);
        return data;
      });

      const [loadedPayload] = await Promise.all([
        qDataAndPreload,
        playRingTone(850, sharedCtx),
      ]);

      const { language: callLang, questions: loadedQuestions, closingSpoken } =
        loadedPayload;

      if (cancelledRef.current) return;

      setQuestions(loadedQuestions);
      callStartedAtRef.current = new Date().toISOString();
      callStartTimestampRef.current = Date.now();

      const transcriptionPromises: Array<Promise<RecordedAnswerDraft>> = [];
      let voiceProviderUsed: string = settings.provider;

      for (let i = 0; i < loadedQuestions.length; i++) {
        if (cancelledRef.current) return;
        const q = loadedQuestions[i];
        setCurrentIdx(i);

        setPhase('ai_speaking');
        voiceProviderUsed = await speakText(q.textSpoken, callLang);
        if (cancelledRef.current) return;

        setPhase('listening');
        const recording = await recordUserAnswer(stream);
        if (cancelledRef.current) return;

        const bgTranscribe = (async (): Promise<RecordedAnswerDraft> => {
          const prepared = await ensureSttCompatibleBlob(
            recording.blob,
            recording.mimeType
          );
          const audioBase64 = await blobToBase64(prepared.blob);
          let answerLocal = 'సమాధానం నమోదైంది';
          let answerEnglish = 'Answer recorded';

          try {
            const tRes = await fetch('/api/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                audioBase64,
                mimeType: prepared.mimeType,
                languageCode: callLang,
              }),
            });
            if (tRes.ok) {
              const tData = await tRes.json();
              answerLocal = tData.answerLocal || answerLocal;
              answerEnglish = tData.answerEnglish || answerEnglish;
            }
          } catch {
            // keep defaults
          }

          return {
            questionId: q.id,
            order: q.order,
            labelLocal: q.labelLocal,
            labelEnglish: q.labelEnglish,
            questionSpoken: q.textSpoken,
            questionEnglish: q.textEnglish,
            answerLocal,
            answerEnglish,
            audioBase64,
            mimeType: prepared.mimeType,
            audioDurationSec: recording.durationSec,
          };
        })();

        transcriptionPromises.push(bgTranscribe);
        setCompletedCount((prev) => prev + 1);
      }

      if (cancelledRef.current) return;

      setPhase('generating');
      const endedAt = new Date().toISOString();
      const totalDurationSec = Math.max(
        1,
        Math.round((Date.now() - callStartTimestampRef.current) / 1000)
      );

      const [, gatheredAnswers] = await Promise.all([
        speakText(closingSpoken, callLang),
        Promise.all(transcriptionPromises),
      ]);

      if (cancelledRef.current) return;

      const cardResponse = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile,
          startedAt: callStartedAtRef.current,
          endedAt,
          durationSec: totalDurationSec,
          qaItems: gatheredAnswers,
          voiceProvider: voiceProviderUsed,
        }),
      });

      cleanupMedia();
      if (cancelledRef.current) return;
      if (!cardResponse.ok) throw new Error('Could not save feedback card');

      const { card }: { card: PaperFeedbackCard } = await cardResponse.json();
      setCreatedCard(card);
      onCardCreated(card);
      setPhase('completed');
    } catch (err) {
      cleanupMedia();
      if (cancelledRef.current) return;
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission was blocked. Allow mic access in your browser and press Ring again.'
          : err instanceof Error
            ? err.message
            : 'Call could not be completed.';
      setErrorMsg(msg);
      setPhase('idle');
    }
  }

  function handleDoneSpeaking() {
    if (stopListeningResolveRef.current) {
      stopListeningResolveRef.current();
    }
  }

  function handleHangUp() {
    cancelledRef.current = true;
    if (stopListeningResolveRef.current) {
      stopListeningResolveRef.current();
    }
    cleanupMedia();
    setPhase('idle');
  }

  const activeQuestion = questions[currentIdx];
  const locPill = [profile.village, profile.mandal, profile.district]
    .filter(Boolean)
    .slice(0, 2)
    .join(', ');

  return (
    <div className="space-y-5">
      {phase !== 'completed' && (
        <section className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-800 px-6 py-8 text-white shadow-xl sm:px-10 sm:py-10">
          <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-rose-500/15 blur-3xl" />

          {/* Top Bar */}
          <div className="relative flex items-center justify-between text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  phase === 'idle'
                    ? 'bg-emerald-400'
                    : phase === 'listening'
                      ? 'animate-pulse bg-rose-400'
                      : 'animate-pulse bg-emerald-400'
                }`}
              />
              <span className="font-local font-bold tracking-wide">
                {phase === 'idle'
                  ? 'Sakshi Care · Ready'
                  : phase === 'ringing'
                    ? copy.connectingCue
                    : phase === 'ai_speaking'
                      ? copy.listenCue
                      : phase === 'listening'
                        ? copy.speakCue
                        : copy.finishingCue}
              </span>
            </div>

            {isCallActive && (
              <div className="rounded-full bg-white/10 px-3 py-1 font-mono text-xs font-semibold text-emerald-300">
                {formatDuration(callSeconds)}
              </div>
            )}
          </div>

          <div className="relative mt-6 flex flex-col items-center text-center sm:mt-8">
            {phase === 'idle' ? (
              <>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold text-rose-200 ring-1 ring-white/15">
                  <Newspaper className="h-3.5 w-3.5 text-rose-400" />
                  <span>Sakshi · {locPill || profile.state}</span>
                </div>

                <h2 className="font-local mt-3 max-w-md text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                  {copy.ringTitle}
                </h2>
                <p className="font-local mt-1.5 max-w-xs text-xs text-slate-300 sm:text-sm">
                  {copy.ringSub} ({questionTemplates.length || 3} Qs)
                </p>

                <div className="relative my-9 flex items-center justify-center sm:my-10">
                  <span className="animate-ring-pulse absolute h-36 w-36 rounded-full bg-emerald-500/35" />
                  <span className="animate-ring-pulse-delayed absolute h-36 w-36 rounded-full bg-emerald-400/25" />
                  <button
                    type="button"
                    onClick={handleStartRing}
                    className="group relative flex h-36 w-36 flex-col items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-2xl shadow-emerald-500/40 ring-4 ring-emerald-400/30 transition-transform duration-200 hover:scale-105 active:scale-95"
                  >
                    <Phone className="h-10 w-10 transition-transform group-hover:rotate-12" />
                    <span className="mt-1.5 text-lg font-extrabold tracking-wide uppercase">
                      Ring
                    </span>
                    <span className="font-local text-xs font-semibold text-emerald-50">
                      {copy.ringBtn}
                    </span>
                  </button>
                </div>

                <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-[11px] text-slate-300">
                  <Mic className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span className="font-local">{copy.ringHint}</span>
                </div>
              </>
            ) : (
              <>
                {questions.length > 0 && (
                  <div className="mb-6 flex items-center gap-2">
                    {questions.map((q, idx) => {
                      const done = idx < completedCount;
                      const current = idx === currentIdx && phase !== 'generating';
                      return (
                        <div key={q.id} className="flex items-center gap-2">
                          <div
                            className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-all ${
                              done
                                ? 'bg-emerald-500 text-white'
                                : current
                                  ? 'bg-white text-slate-900 ring-4 ring-emerald-400/30'
                                  : 'bg-white/10 text-slate-400'
                            }`}
                          >
                            {done ? '✓' : idx + 1}
                          </div>
                          {idx < questions.length - 1 && (
                            <div
                              className={`h-0.5 w-8 sm:w-12 ${
                                done ? 'bg-emerald-500' : 'bg-white/15'
                              }`}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="relative my-4 flex h-32 w-32 items-center justify-center">
                  {phase === 'ringing' && (
                    <>
                      <span className="animate-ring-pulse absolute h-28 w-28 rounded-full bg-emerald-500/40" />
                      <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg">
                        <Phone className="h-9 w-9 animate-bounce" />
                      </div>
                    </>
                  )}

                  {phase === 'ai_speaking' && (
                    <div className="flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400/20 to-teal-500/20 ring-2 ring-emerald-400/50">
                      <div className="flex items-center gap-1.5">
                        {[0, 1, 2, 3, 4].map((bar) => (
                          <span
                            key={bar}
                            style={{ animationDelay: `${bar * 120}ms` }}
                            className="animate-voice-bar h-10 w-1.5 rounded-full bg-emerald-400"
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {phase === 'listening' && (
                    <div className="relative flex items-center justify-center">
                      <div
                        style={{ transform: `scale(${1 + micLevel / 140})` }}
                        className="absolute h-28 w-28 rounded-full bg-rose-500/30 transition-transform duration-75"
                      />
                      <div className="relative flex h-24 w-24 flex-col items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-xl shadow-rose-500/30">
                        <Mic className="h-8 w-8" />
                        <span className="mt-1 text-[10px] font-bold uppercase">
                          {speechDetected ? 'Hearing' : 'Speak'}
                        </span>
                      </div>
                    </div>
                  )}

                  {phase === 'generating' && (
                    <div className="flex h-28 w-28 items-center justify-center rounded-full bg-white/10 ring-2 ring-emerald-400/40">
                      <Loader2 className="h-10 w-10 animate-spin text-emerald-400" />
                    </div>
                  )}
                </div>

                {activeQuestion && phase !== 'ringing' && phase !== 'generating' && (
                  <div className="mt-4 w-full max-w-xl rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-xs">
                    <div className="mb-1.5 flex items-center justify-center gap-2 text-xs font-semibold text-emerald-300">
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>
                        Q{currentIdx + 1} / {questions.length} · {activeQuestion.labelLocal}
                      </span>
                    </div>
                    <p className="font-local text-lg leading-relaxed font-semibold text-white sm:text-xl">
                      “{activeQuestion.textSpoken}”
                    </p>
                  </div>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  {phase === 'listening' && (
                    <button
                      type="button"
                      onClick={handleDoneSpeaking}
                      className="font-local inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400"
                    >
                      <span>{copy.doneSpeaking}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleHangUp}
                    className="font-local inline-flex items-center gap-2 rounded-2xl bg-rose-600/90 px-5 py-3 text-sm font-bold text-white transition hover:bg-rose-600"
                  >
                    <PhoneOff className="h-4 w-4" />
                    <span>{copy.endCall}</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {errorMsg && (
            <div className="relative mt-6 flex items-center gap-2.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-left text-xs text-rose-100">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-300" />
              <span>{errorMsg}</span>
            </div>
          )}
        </section>
      )}

      {phase === 'completed' && createdCard && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 px-5 py-4 shadow-2xs">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-xs">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-local text-sm font-extrabold text-emerald-950 sm:text-base">
                  {copy.thankYouTitle}
                </h2>
                <p className="font-local text-xs text-emerald-800">
                  {copy.thankYouSub}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setPhase('idle');
                setCreatedCard(null);
                setCompletedCount(0);
              }}
              className="font-local inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 sm:w-auto"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.newCallBtn}</span>
            </button>
          </div>

          <FeedbackCard
            card={createdCard}
            displayLang={profile.language === 'en-IN' ? 'english' : 'local'}
            defaultExpanded={true}
            highlightNew={true}
          />
        </div>
      )}
    </div>
  );
}
