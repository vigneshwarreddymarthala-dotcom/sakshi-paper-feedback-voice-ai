import textToSpeech from '@google-cloud/text-to-speech';
import { GoogleAuth } from 'google-auth-library';
import {
  formatLocationLabel,
  getLanguageOption,
  type AppLanguageCode,
  type CustomerProfile,
} from './questions.js';

const PROJECT_ID =
  process.env.GOOGLE_CLOUD_PROJECT ||
  process.env.GCLOUD_PROJECT ||
  'sakshi-paper-voice-in';

let ttsClient: textToSpeech.TextToSpeechClient | null = null;
const ttsCache = new Map<string, Buffer>();
const googleAuth = new GoogleAuth({
  scopes: ['https://www.googleapis.com/auth/cloud-platform'],
});

async function getAccessToken(): Promise<string> {
  const client = await googleAuth.getClient();
  const tokenResponse = await client.getAccessToken();
  const token =
    typeof tokenResponse === 'string' ? tokenResponse : tokenResponse?.token;
  if (!token) throw new Error('Could not obtain Google Cloud access token');
  return token;
}

function getTtsClient(): textToSpeech.TextToSpeechClient {
  if (!ttsClient) {
    ttsClient = new textToSpeech.TextToSpeechClient();
  }
  return ttsClient;
}

export interface TtsOptions {
  text: string;
  languageCode?: AppLanguageCode;
  provider?: 'google' | 'elevenlabs';
  voiceGender?: 'female' | 'male';
  elevenLabsApiKey?: string;
  elevenLabsVoiceId?: string;
}

async function synthesizeWithElevenLabs(
  text: string,
  apiKey: string,
  voiceId = '21m00Tcm4TlvDq8ikWAM'
): Promise<Buffer> {
  const modelsToTry = ['eleven_v3', 'eleven_multilingual_v2'];
  let lastError: unknown;

  for (const modelId of modelsToTry) {
    try {
      const response = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
        {
          method: 'POST',
          headers: {
            'xi-api-key': apiKey,
            'Content-Type': 'application/json',
            Accept: 'audio/mpeg',
          },
          body: JSON.stringify({
            text,
            model_id: modelId,
            voice_settings: { stability: 0.5, similarity_boost: 0.75 },
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`ElevenLabs ${modelId} failed (${response.status})`);
      }

      const arrayBuffer = await response.arrayBuffer();
      return Buffer.from(arrayBuffer);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

async function synthesizeWithGoogleCloud(
  text: string,
  languageCode: AppLanguageCode = 'te-IN',
  voiceGender: 'female' | 'male' = 'female'
): Promise<Buffer> {
  const client = getTtsClient();
  const chirpVoice =
    voiceGender === 'male'
      ? `${languageCode}-Chirp3-HD-Charon`
      : `${languageCode}-Chirp3-HD-Aoede`;
  const stdVoice =
    voiceGender === 'male'
      ? `${languageCode}-Standard-B`
      : `${languageCode}-Standard-A`;

  const candidates = [chirpVoice, stdVoice, ''];
  let lastError: unknown;

  for (const voiceName of candidates) {
    try {
      const [response] = await client.synthesizeSpeech({
        input: { text },
        voice: {
          languageCode,
          ...(voiceName ? { name: voiceName } : {}),
          ssmlGender: voiceGender === 'male' ? 'MALE' : 'FEMALE',
        },
        audioConfig: {
          audioEncoding: 'MP3',
          speakingRate: voiceName.includes('Chirp3') ? 1.06 : 1.03,
        },
      });

      if (response.audioContent) {
        return Buffer.isBuffer(response.audioContent)
          ? response.audioContent
          : Buffer.from(response.audioContent as Uint8Array);
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error(`Google Cloud TTS failed for ${languageCode}`);
}

export async function synthesizeVoice(options: TtsOptions): Promise<{
  audio: Buffer;
  providerUsed: 'google' | 'elevenlabs';
}> {
  const cleanText = options.text.trim();
  const lang = options.languageCode || 'te-IN';
  const elevenKey =
    options.elevenLabsApiKey?.trim() || process.env.ELEVENLABS_API_KEY?.trim();
  const useElevenLabs = options.provider === 'elevenlabs' && Boolean(elevenKey);
  const voiceKey = useElevenLabs
    ? `el:${lang}:${options.elevenLabsVoiceId || 'default'}`
    : `gc:${lang}:${options.voiceGender || 'female'}`;
  const cacheKey = `${voiceKey}:${cleanText}`;

  const cached = ttsCache.get(cacheKey);
  if (cached) {
    return { audio: cached, providerUsed: useElevenLabs ? 'elevenlabs' : 'google' };
  }

  let audio: Buffer;
  let providerUsed: 'google' | 'elevenlabs' = 'google';

  if (useElevenLabs && elevenKey) {
    try {
      audio = await synthesizeWithElevenLabs(
        cleanText,
        elevenKey,
        options.elevenLabsVoiceId || '21m00Tcm4TlvDq8ikWAM'
      );
      providerUsed = 'elevenlabs';
    } catch {
      audio = await synthesizeWithGoogleCloud(cleanText, lang, options.voiceGender);
      providerUsed = 'google';
    }
  } else {
    audio = await synthesizeWithGoogleCloud(cleanText, lang, options.voiceGender);
    providerUsed = 'google';
  }

  if (ttsCache.size > 140) {
    const firstKey = ttsCache.keys().next().value;
    if (firstKey) ttsCache.delete(firstKey);
  }
  ttsCache.set(cacheKey, audio);

  return { audio, providerUsed };
}

function normalizeAudioMimeType(mimeType: string): string {
  const base = (mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (
    base === 'audio/webm' ||
    base === 'audio/mp4' ||
    base === 'audio/mpeg' ||
    base === 'audio/mp3' ||
    base === 'audio/wav' ||
    base === 'audio/ogg' ||
    base === 'audio/aac'
  ) {
    return base;
  }
  return 'audio/webm';
}

export async function translateText(
  text: string,
  target: 'en' | 'te' | 'hi',
  source?: 'en' | 'te' | 'hi'
): Promise<string> {
  if (!text.trim()) return text;
  if (source && source === target) return text;

  const brandToken = 'ZXSAKSHIZX';
  const targetBrand =
    target === 'te' ? 'సాక్షి' : target === 'hi' ? 'साक्षी' : 'Sakshi';

  const protectedText = text
    .replace(/\{name\}/gi, 'ZXNAMEZX')
    .replace(/\{location\}/gi, 'ZXLOCZX')
    .replace(/\{village\}/gi, 'ZXVILZX')
    .replace(/\{mandal\}/gi, 'ZXMANZX')
    .replace(/\{district\}/gi, 'ZXDISZX')
    .replace(/\{state\}/gi, 'ZXSTAZX')
    .replace(/సాక్షి|साक्षी|ساکشی|\bsakshi\b/gi, brandToken);

  try {
    const token = await getAccessToken();
    const res = await fetch(
      'https://translation.googleapis.com/language/translate/v2',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-goog-user-project': PROJECT_ID,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          q: protectedText,
          target,
          ...(source ? { source } : {}),
          format: 'text',
        }),
      }
    );

    if (!res.ok) return text;

    const data = (await res.json()) as {
      data?: { translations?: Array<{ translatedText?: string }> };
    };
    const translated = data.data?.translations?.[0]?.translatedText || protectedText;
    return translated
      .replace(/ZXNAMEZX/gi, '{name}')
      .replace(/ZXLOCZX/gi, '{location}')
      .replace(/ZXVILZX/gi, '{village}')
      .replace(/ZXMANZX/gi, '{mandal}')
      .replace(/ZXDISZX/gi, '{district}')
      .replace(/ZXSTAZX/gi, '{state}')
      .replace(/ZXSAKSHIZX/gi, targetBrand);
  } catch {
    return text;
  }
}

async function runSttRecognize(
  token: string,
  audioBase64: string,
  baseMime: string,
  primaryLang: string,
  altLangs: string[]
): Promise<string | null> {
  let config: Record<string, unknown> = {
    languageCode: primaryLang,
    alternativeLanguageCodes: altLangs.slice(0, 3),
    enableAutomaticPunctuation: true,
    speechContexts: [
      {
        phrases: [
          'Sakshi',
          'Sakshi paper',
          'newspaper',
          'paper',
          'received',
          'not received',
          'late',
          'delayed',
          'on time',
          'morning',
          'delivery',
          'quality',
          'good',
          'bad',
          'Kadapa',
          'Badvel',
          'Anantapur',
          'Nellore',
          'Proddatur',
          'Pulivendula',
          'Hyderabad',
          'Tirupati',
          'సాక్షి',
          'పేపర్',
          'అందింది',
          'రాలేదు',
          'ఆలస్యంగా',
          'సమయానికి',
          'బాగుంది',
          'साक्षी',
          'अखबार',
          'मिला',
          'नहीं मिला',
          'देर से',
          'अच्छा',
          'اخبار',
          'ملا',
          'نہیں ملا',
        ],
        boost: 8,
      },
    ],
  };

  if (baseMime === 'audio/webm') {
    config = { ...config, encoding: 'WEBM_OPUS', sampleRateHertz: 48000 };
  } else if (baseMime === 'audio/ogg') {
    config = { ...config, encoding: 'OGG_OPUS', sampleRateHertz: 48000 };
  } else if (baseMime === 'audio/mpeg' || baseMime === 'audio/mp3') {
    config = { ...config, encoding: 'MP3', sampleRateHertz: 24000 };
  } else if (baseMime === 'audio/wav') {
    config = { ...config, encoding: 'LINEAR16', sampleRateHertz: 16000 };
  } else {
    config = { ...config, encoding: 'ENCODING_UNSPECIFIED' };
  }

  const res = await fetch(
    'https://speech.googleapis.com/v1p1beta1/speech:recognize',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'x-goog-user-project': PROJECT_ID,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        config,
        audio: { content: audioBase64 },
      }),
    }
  );

  if (!res.ok) {
    const errTxt = await res.text();
    console.warn(`Cloud STT (${primaryLang}) failed:`, res.status, errTxt.slice(0, 240));
    return null;
  }

  const data = (await res.json()) as {
    results?: Array<{ alternatives?: Array<{ transcript?: string }> }>;
  };

  const transcript = (data.results || [])
    .map((r) => r.alternatives?.[0]?.transcript || '')
    .join(' ')
    .trim();

  return transcript || null;
}

/**
 * Multi-language STT supporting Telugu, English, Hindi, and Urdu mixed speech!
 */
async function transcribeMultiLanguageAudio(
  audioBase64: string,
  mimeType: string,
  preferredLang: AppLanguageCode = 'te-IN'
): Promise<string | null> {
  try {
    const token = await getAccessToken();
    const baseMime = normalizeAudioMimeType(mimeType);
    const allFour = ['te-IN', 'en-IN', 'hi-IN', 'ur-IN'];
    const alts = allFour.filter((l) => l !== preferredLang);

    // Primary call includes preferred language + all 3 companion languages (Telugu, English, Hindi, Urdu!)
    const first = await runSttRecognize(
      token,
      audioBase64,
      baseMime,
      preferredLang,
      alts
    );
    if (first) return first;

    // Fallback pass with Hindi/Urdu/English if primary returned empty
    const fallbackPrimary = preferredLang === 'en-IN' ? 'hi-IN' : 'en-IN';
    return await runSttRecognize(
      token,
      audioBase64,
      baseMime,
      fallbackPrimary,
      allFour.filter((l) => l !== fallbackPrimary)
    );
  } catch (err) {
    console.warn('Multi-language STT error:', err);
    return null;
  }
}

export interface TranscriptionResult {
  answerLocal: string;
  answerEnglish: string;
  heardSpeech: boolean;
}

export async function transcribeCustomerAudio(params: {
  audioBase64: string;
  mimeType: string;
  languageCode?: AppLanguageCode;
  fallbackTranscript?: string;
}): Promise<TranscriptionResult> {
  const lang = getLanguageOption(params.languageCode);

  const sttText = await transcribeMultiLanguageAudio(
    params.audioBase64,
    params.mimeType,
    lang.code
  );

  if (sttText) {
    const english = await translateText(sttText, 'en');
    return {
      answerLocal: sttText,
      answerEnglish: english,
      heardSpeech: true,
    };
  }

  if (params.fallbackTranscript && params.fallbackTranscript.trim().length > 0) {
    const raw = params.fallbackTranscript.trim();
    const english = await translateText(raw, 'en');
    return {
      answerLocal: raw,
      answerEnglish: english,
      heardSpeech: true,
    };
  }

  const noSpeechLocal =
    lang.code === 'hi-IN'
      ? 'आवाज़ स्पष्ट नहीं सुनाई दी (ऑडियो सेव हो गया है)'
      : lang.code === 'en-IN'
        ? 'No clear speech detected (audio saved)'
        : 'సమాధానం స్పష్టంగా వినిపించలేదు (ఆడియో సేవ్ చేయబడింది)';

  return {
    answerLocal: noSpeechLocal,
    answerEnglish: 'No clear speech detected (audio saved)',
    heardSpeech: false,
  };
}

export type DeliveryStatus = 'Received' | 'Not Received' | 'Delayed' | 'Unclear';

export interface PaperFeedbackSummary {
  deliveryStatus: DeliveryStatus;
  sentiment: 'Positive' | 'Neutral' | 'Negative';
  summaryLocal: string;
  summaryEnglish: string;
  keyTopics: string[];
}

function detectDeliveryStatus(text: string): DeliveryStatus {
  const lower = text.toLowerCase();
  if (
    /\b(not received|didn't receive|did not receive|didn't get|did not get|no paper|haven't got|never came|missing|not delivered|nahi mila|nahin mila)\b/i.test(
      lower
    ) ||
    lower.includes('రాలేదు') ||
    lower.includes('అందలేదు') ||
    lower.includes('नहीं मिला') ||
    lower.includes('نہیں ملا')
  ) {
    return 'Not Received';
  }
  if (
    /\b(late|delay|delayed|after 8|after 9|slow|der se|late aaya)\b/i.test(
      lower
    ) ||
    lower.includes('ఆలస్యంగా') ||
    lower.includes('లేట్') ||
    lower.includes('देर से') ||
    lower.includes('دیر')
  ) {
    return 'Delayed';
  }
  if (
    /\b(yes|received|got it|got the paper|on time|delivered|came|mila|mil gaya|haa|haan)\b/i.test(
      lower
    ) ||
    lower.includes('అందింది') ||
    lower.includes('వచ్చింది') ||
    lower.includes('అవును') ||
    lower.includes('मिला') ||
    lower.includes('हाँ')
  ) {
    return 'Received';
  }
  return 'Unclear';
}

function scoreSentiment(text: string, deliveryStatus: DeliveryStatus): 'Positive' | 'Neutral' | 'Negative' {
  const lower = text.toLowerCase();
  let score = 0;
  if (deliveryStatus === 'Received') score += 2;
  if (deliveryStatus === 'Not Received') score -= 3;
  if (deliveryStatus === 'Delayed') score -= 1.5;

  const pos = ['good', 'great', 'nice', 'excellent', 'on time', 'happy', 'love', 'super', 'best', 'బాగుంది', 'మంచి', 'अच्छा', 'बढ़िया'];
  const neg = ['bad', 'poor', 'worst', 'late', 'missing', 'wet', 'torn', 'rude', 'problem', 'issue', 'complaint', 'లేదు', 'సమస్య', 'खराब', 'समस्या'];

  for (const w of pos) if (lower.includes(w)) score += 1.5;
  for (const w of neg) if (lower.includes(w)) score -= 2;
  if (/\bnot\s+(good|happy|satisfied|on time)\b/i.test(lower)) score -= 3;

  if (score >= 1.5) return 'Positive';
  if (score <= -1.5) return 'Negative';
  return 'Neutral';
}

function extractTopics(combinedEnglish: string, deliveryStatus: DeliveryStatus): string[] {
  const lower = combinedEnglish.toLowerCase();
  const topics: string[] = [];

  if (deliveryStatus === 'Received') topics.push('Delivered');
  if (deliveryStatus === 'Not Received') topics.push('Missing Paper');
  if (deliveryStatus === 'Delayed') topics.push('Late Delivery');

  const matchers: Array<[string, RegExp]> = [
    ['On-Time Delivery', /\b(on time|early|morning|timely|regular)\b/],
    ['Print Quality', /\b(print|quality|pages|paper quality|color|ink|torn|wet)\b/],
    ['News Content', /\b(news|local news|articles|sports|editorial|content|stories)\b/],
    ['Delivery Agent', /\b(boy|agent|distributor|vendor|delivery person|throw)\b/],
    ['Subscription / Billing', /\b(bill|price|subscription|monthly|charge|cost)\b/],
  ];

  for (const [label, rx] of matchers) {
    if (rx.test(lower) && !topics.includes(label)) topics.push(label);
  }
  if (topics.length === 0) topics.push('Sakshi Reader Feedback');
  return topics.slice(0, 4);
}

export async function generatePaperFeedbackSummary(params: {
  profile: CustomerProfile;
  qaPairs: Array<{
    questionId: string;
    questionEnglish: string;
    answerLocal: string;
    answerEnglish: string;
  }>;
}): Promise<PaperFeedbackSummary> {
  const lang = getLanguageOption(params.profile.language);
  const deliveryQa =
    params.qaPairs.find((q) => q.questionId === 'paper_received') ||
    params.qaPairs[1];
  const feedbackQa =
    params.qaPairs.find((q) => q.questionId === 'open_feedback') ||
    params.qaPairs[2];

  const deliveryText = deliveryQa
    ? `${deliveryQa.answerEnglish} ${deliveryQa.answerLocal}`
    : params.qaPairs.map((q) => `${q.answerEnglish} ${q.answerLocal}`).join(' ');

  const deliveryStatus = detectDeliveryStatus(deliveryText);
  const combinedAll = params.qaPairs
    .map((q) => `${q.answerEnglish} ${q.answerLocal}`)
    .join(' ');
  const combinedEn = params.qaPairs.map((q) => q.answerEnglish).join(' ');

  const sentiment = scoreSentiment(combinedAll, deliveryStatus);
  const keyTopics = extractTopics(combinedEn, deliveryStatus);

  const locationStr = formatLocationLabel(params.profile);
  const parts: string[] = [];
  parts.push(
    `${params.profile.name} (${locationStr}) reported Sakshi paper delivery status as "${deliveryStatus}".`
  );
  if (deliveryQa && !deliveryQa.answerEnglish.startsWith('No clear speech')) {
    parts.push(`Delivery response: "${deliveryQa.answerEnglish}".`);
  }
  if (feedbackQa && !feedbackQa.answerEnglish.startsWith('No clear speech')) {
    parts.push(`Reader feedback: "${feedbackQa.answerEnglish}".`);
  }

  const summaryEnglish = parts.join(' ');
  const summaryLocal =
    lang.shortCode === 'en'
      ? summaryEnglish
      : await translateText(summaryEnglish, lang.shortCode, 'en');

  return {
    deliveryStatus,
    sentiment,
    summaryLocal,
    summaryEnglish,
    keyTopics,
  };
}

export function getGcpInfo() {
  return {
    projectId: PROJECT_ID,
    region: process.env.CLOUD_RUN_REGION || 'asia-south1',
    languagesSupported: ['te-IN', 'en-IN', 'hi-IN', 'ur-IN (STT)'],
  };
}
