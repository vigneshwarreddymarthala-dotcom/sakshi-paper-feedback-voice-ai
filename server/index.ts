import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildCustomerQuestions,
  DEFAULT_QUESTION_TEMPLATES,
  formatLocationLabel,
  SUPPORTED_LANGUAGES,
  type AppLanguageCode,
  type CustomerProfile,
  type QuestionTemplate,
} from './questions.js';
import { DEFAULT_LOCATIONS, type LocationEntry } from './locations.js';
import {
  generatePaperFeedbackSummary,
  getGcpInfo,
  synthesizeVoice,
  transcribeCustomerAudio,
  translateText,
} from './gcp.js';
import {
  deleteFeedbackCard,
  getAudioClip,
  getLocations,
  getQuestionTemplates,
  getStorageMode,
  listFeedbackCards,
  saveFeedbackCard,
  saveLocations,
  saveQuestionTemplates,
  type AudioClipData,
  type PaperFeedbackCard,
  type StoredQAItem,
} from './storage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 8080;
const ADMIN_ACCESS_KEY = (process.env.ADMIN_ACCESS_KEY || 'sk-8429').trim();

function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const token = (req.header('x-admin-token') || '').trim();
  if (token !== ADMIN_ACCESS_KEY) {
    res.status(403).json({ error: 'Admin access required' });
    return;
  }
  next();
}

app.use(cors());
app.use(express.json({ limit: '25mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'sakshi-paper-feedback',
    gcp: getGcpInfo(),
    storage: getStorageMode(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/admin/verify', requireAdmin, (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/config', async (_req, res) => {
  try {
    const [templates, locations] = await Promise.all([
      getQuestionTemplates(),
      getLocations(),
    ]);
    res.json({
      templates,
      locations,
      supportedLanguages: SUPPORTED_LANGUAGES,
    });
  } catch (err) {
    console.error('Config load error:', err);
    res.status(500).json({ error: 'Failed to load configuration' });
  }
});

app.put('/api/admin/questions', requireAdmin, async (req, res) => {
  try {
    const incoming = req.body?.templates;
    if (!Array.isArray(incoming) || incoming.length === 0) {
      res.status(400).json({ error: 'At least one question is required' });
      return;
    }

    const enriched: QuestionTemplate[] = [];
    for (let i = 0; i < incoming.length; i++) {
      const q = incoming[i] as Partial<QuestionTemplate>;
      let textEnglish = (q.textEnglish || '').trim();
      let textTelugu = (q.textTelugu || '').trim();
      let textHindi = (q.textHindi || '').trim();

      if (!textEnglish && !textTelugu && !textHindi) continue;

      // Auto-fill any missing languages using Cloud Translation (preserving {name}/{location}!)
      if (!textEnglish) {
        const srcText = textTelugu || textHindi;
        textEnglish = await translateText(srcText, 'en');
      }
      if (!textTelugu) {
        textTelugu = await translateText(textEnglish, 'te', 'en');
      }
      if (!textHindi) {
        textHindi = await translateText(textEnglish, 'hi', 'en');
      }

      const labelEnglish = (q.labelEnglish || '').trim() || `Question ${i + 1}`;
      const labelTelugu =
        (q.labelTelugu || '').trim() ||
        (await translateText(labelEnglish, 'te', 'en'));
      const labelHindi =
        (q.labelHindi || '').trim() ||
        (await translateText(labelEnglish, 'hi', 'en'));

      enriched.push({
        id: q.id?.trim() || `q_${Date.now()}_${i}`,
        labelEnglish,
        labelTelugu,
        labelHindi,
        textEnglish,
        textTelugu,
        textHindi,
      });
    }

    if (enriched.length === 0) {
      res.status(400).json({ error: 'Questions cannot be empty' });
      return;
    }

    const saved = await saveQuestionTemplates(enriched);
    res.json({ templates: saved });
  } catch (err) {
    console.error('Save questions error:', err);
    res.status(500).json({ error: 'Failed to save questions' });
  }
});

app.post('/api/admin/questions/reset', requireAdmin, async (_req, res) => {
  try {
    const saved = await saveQuestionTemplates(DEFAULT_QUESTION_TEMPLATES);
    res.json({ templates: saved });
  } catch {
    res.status(500).json({ error: 'Failed to reset questions' });
  }
});

app.put('/api/admin/locations', requireAdmin, async (req, res) => {
  try {
    const incoming = req.body?.locations;
    if (!Array.isArray(incoming) || incoming.length === 0) {
      res.status(400).json({ error: 'At least one location is required' });
      return;
    }

    const cleaned: LocationEntry[] = incoming
      .map((item: Partial<LocationEntry>, i: number) => ({
        id: item.id?.trim() || `loc_${Date.now()}_${i}`,
        state: (item.state || '').trim(),
        district: (item.district || '').trim(),
        mandal: (item.mandal || '').trim(),
        village: (item.village || '').trim(),
      }))
      .filter((l: LocationEntry) => l.state && l.district && l.mandal && l.village);

    const saved = await saveLocations(
      cleaned.length > 0 ? cleaned : DEFAULT_LOCATIONS
    );
    res.json({ locations: saved });
  } catch (err) {
    console.error('Save locations error:', err);
    res.status(500).json({ error: 'Failed to save locations' });
  }
});

app.post('/api/questions', async (req, res) => {
  const profile = (req.body?.profile || {}) as CustomerProfile;
  const templates = await getQuestionTemplates();
  const lang: AppLanguageCode = profile.language || 'te-IN';

  let localizedName = (profile.name || '').trim() || 'Friend';
  let localizedLocation = formatLocationLabel(profile);

  // Transliterate/translate citizen name & location cleanly into spoken language script
  if (lang === 'te-IN') {
    if (localizedName && !/[\u0C00-\u0C7F]/.test(localizedName)) {
      localizedName = await translateText(localizedName, 'te', 'en');
    }
    if (localizedLocation && !/[\u0C00-\u0C7F]/.test(localizedLocation)) {
      localizedLocation = await translateText(localizedLocation, 'te', 'en');
    }
  } else if (lang === 'hi-IN') {
    if (localizedName && !/[\u0900-\u097F]/.test(localizedName)) {
      localizedName = await translateText(localizedName, 'hi', 'en');
    }
    if (localizedLocation && !/[\u0900-\u097F]/.test(localizedLocation)) {
      localizedLocation = await translateText(localizedLocation, 'hi', 'en');
    }
  }

  const payload = buildCustomerQuestions(
    profile,
    localizedName,
    localizedLocation,
    templates
  );
  res.json(payload);
});

app.post('/api/tts', async (req, res) => {
  try {
    const { text, languageCode, provider, voiceGender, elevenLabsVoiceId } =
      req.body || {};
    if (!text || typeof text !== 'string') {
      res.status(400).json({ error: 'text is required' });
      return;
    }

    const elevenLabsApiKey = req.header('x-elevenlabs-key') || undefined;
    const { audio, providerUsed } = await synthesizeVoice({
      text,
      languageCode: languageCode || 'te-IN',
      provider: provider === 'elevenlabs' ? 'elevenlabs' : 'google',
      voiceGender: voiceGender === 'male' ? 'male' : 'female',
      elevenLabsApiKey,
      elevenLabsVoiceId,
    });

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('X-TTS-Provider', providerUsed);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(audio);
  } catch (err) {
    console.error('TTS error:', err);
    res.status(503).json({ error: 'Cloud TTS unavailable' });
  }
});

app.post('/api/transcribe', async (req, res) => {
  try {
    const { audioBase64, mimeType, languageCode, fallbackTranscript } =
      req.body || {};
    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ error: 'audioBase64 is required' });
      return;
    }

    const result = await transcribeCustomerAudio({
      audioBase64,
      mimeType: mimeType || 'audio/webm',
      languageCode: languageCode || 'te-IN',
      fallbackTranscript,
    });
    res.json(result);
  } catch (err) {
    console.error('Transcribe error:', err);
    res.status(500).json({ error: 'Transcription failed' });
  }
});

interface IncomingQAItem {
  questionId: string;
  order: number;
  labelLocal: string;
  labelEnglish: string;
  questionSpoken: string;
  questionEnglish: string;
  answerLocal: string;
  answerEnglish: string;
  audioBase64?: string | null;
  mimeType?: string | null;
  audioDurationSec?: number;
}

app.post('/api/feedback', async (req, res) => {
  try {
    const { profile, startedAt, endedAt, durationSec, qaItems, voiceProvider } =
      req.body as {
        profile: CustomerProfile;
        startedAt: string;
        endedAt: string;
        durationSec: number;
        qaItems: IncomingQAItem[];
        voiceProvider?: string;
      };

    if (!profile || !Array.isArray(qaItems) || qaItems.length === 0) {
      res.status(400).json({ error: 'profile and qaItems are required' });
      return;
    }

    const id = `sk_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const summary = await generatePaperFeedbackSummary({
      profile,
      qaPairs: qaItems,
    });

    const audioClips = new Map<number, AudioClipData>();
    const storedQA: StoredQAItem[] = qaItems.map((item, idx) => {
      const hasAudio = Boolean(item.audioBase64 && item.audioBase64.length > 0);
      if (hasAudio && item.audioBase64) {
        audioClips.set(idx, {
          audioBase64: item.audioBase64,
          mimeType: item.mimeType || 'audio/wav',
        });
      }
      return {
        questionId: item.questionId,
        order: item.order ?? idx + 1,
        labelLocal: item.labelLocal,
        labelEnglish: item.labelEnglish,
        questionSpoken: item.questionSpoken,
        questionEnglish: item.questionEnglish,
        answerLocal: item.answerLocal,
        answerEnglish: item.answerEnglish,
        hasAudio,
        audioUrl: hasAudio ? `/api/feedback/${id}/audio/${idx}` : null,
        audioDurationSec: item.audioDurationSec || 0,
        mimeType: item.mimeType || null,
      };
    });

    const card: PaperFeedbackCard = {
      id,
      createdAt: new Date().toISOString(),
      startedAt: startedAt || new Date().toISOString(),
      endedAt: endedAt || new Date().toISOString(),
      durationSec: Math.max(1, Math.round(durationSec || 0)),
      profile,
      deliveryStatus: summary.deliveryStatus,
      sentiment: summary.sentiment,
      summaryLocal: summary.summaryLocal,
      summaryEnglish: summary.summaryEnglish,
      keyTopics: summary.keyTopics,
      qaItems: storedQA,
      voiceProvider: voiceProvider || 'google',
    };

    const storageUsed = await saveFeedbackCard(card, audioClips);
    res.status(201).json({ card, storageUsed });
  } catch (err) {
    console.error('Feedback creation error:', err);
    res.status(500).json({ error: 'Failed to generate feedback card' });
  }
});

app.get('/api/feedback', requireAdmin, async (_req, res) => {
  try {
    const cards = await listFeedbackCards();
    res.json({ cards, storage: getStorageMode() });
  } catch {
    res.status(500).json({ error: 'Failed to load feedback cards' });
  }
});

app.get('/api/feedback/:id/audio/:index', async (req, res) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const idx = Number(req.params.index);
    if (!id || Number.isNaN(idx)) {
      res.status(400).json({ error: 'Invalid audio parameters' });
      return;
    }

    const clip = await getAudioClip(id, idx);
    if (!clip) {
      res.status(404).json({ error: 'Audio clip not found' });
      return;
    }

    const buffer = Buffer.from(clip.audioBase64, 'base64');
    const contentType = (clip.mimeType || 'audio/wav').split(';')[0];
    const total = buffer.length;
    const range = req.headers.range;

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=86400');

    if (range) {
      const match = range.match(/bytes=(\d*)-(\d*)/);
      const start = match && match[1] ? parseInt(match[1], 10) : 0;
      const end =
        match && match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
      if (start >= total || start > end) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      const chunk = buffer.subarray(start, end + 1);
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Length', String(chunk.length));
      res.send(chunk);
      return;
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', String(total));
    res.send(buffer);
  } catch {
    res.status(500).json({ error: 'Failed to stream audio' });
  }
});

app.delete('/api/feedback/:id', requireAdmin, async (req, res) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    await deleteFeedbackCard(id);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to delete feedback card' });
  }
});

const distDir = path.resolve(__dirname, '../dist');
app.use(express.static(distDir));
app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Sakshi Paper Feedback Server listening on http://0.0.0.0:${PORT}`);
});
