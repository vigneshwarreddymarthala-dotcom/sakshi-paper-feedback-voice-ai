import { Firestore } from '@google-cloud/firestore';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { DeliveryStatus } from './gcp.js';
import type { LocationEntry } from './locations.js';
import { DEFAULT_LOCATIONS } from './locations.js';
import type { CustomerProfile, QuestionTemplate } from './questions.js';
import { DEFAULT_QUESTION_TEMPLATES } from './questions.js';

export interface StoredQAItem {
  questionId: string;
  order: number;
  labelLocal: string;
  labelEnglish: string;
  questionSpoken: string;
  questionEnglish: string;
  answerLocal: string;
  answerEnglish: string;
  hasAudio: boolean;
  audioUrl: string | null;
  audioDurationSec: number;
  mimeType: string | null;
}

export interface PaperFeedbackCard {
  id: string;
  createdAt: string;
  startedAt: string;
  endedAt: string;
  durationSec: number;
  profile: CustomerProfile;
  deliveryStatus: DeliveryStatus;
  sentiment: 'Positive' | 'Neutral' | 'Negative';
  summaryLocal: string;
  summaryEnglish: string;
  keyTopics: string[];
  qaItems: StoredQAItem[];
  voiceProvider: string;
}

export interface AudioClipData {
  audioBase64: string;
  mimeType: string;
}

const PROJECT_ID =
  process.env.GOOGLE_CLOUD_PROJECT ||
  process.env.GCLOUD_PROJECT ||
  'sakshi-paper-voice-in';

const CARDS_COLLECTION = 'sakshi_feedback_cards';
const CONFIG_COLLECTION = 'sakshi_config';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const CARDS_FILE = path.join(DATA_DIR, 'cards.json');
const QUESTIONS_FILE = path.join(DATA_DIR, 'questions.json');
const LOCATIONS_FILE = path.join(DATA_DIR, 'locations.json');
const AUDIO_DIR = path.join(DATA_DIR, 'audio');

let firestore: Firestore | null = null;
let firestoreAvailable: boolean | null = null;

function getFirestore(): Firestore {
  if (!firestore) {
    firestore = new Firestore({ projectId: PROJECT_ID });
  }
  return firestore;
}

async function ensureLocalDirs() {
  await fs.mkdir(AUDIO_DIR, { recursive: true });
}

async function readLocalCards(): Promise<PaperFeedbackCard[]> {
  try {
    const raw = await fs.readFile(CARDS_FILE, 'utf-8');
    return JSON.parse(raw) as PaperFeedbackCard[];
  } catch {
    return [];
  }
}

export async function saveFeedbackCard(
  card: PaperFeedbackCard,
  audioClips: Map<number, AudioClipData>
): Promise<'firestore' | 'local'> {
  if (firestoreAvailable !== false) {
    try {
      const db = getFirestore();
      const docRef = db.collection(CARDS_COLLECTION).doc(card.id);
      await docRef.set(card);

      for (const [index, clip] of audioClips.entries()) {
        await docRef.collection('audio_clips').doc(String(index)).set({
          audioBase64: clip.audioBase64,
          mimeType: clip.mimeType,
          createdAt: card.createdAt,
        });
      }

      firestoreAvailable = true;
      return 'firestore';
    } catch (err) {
      console.warn('Firestore unavailable, using local fallback:', err);
      firestoreAvailable = false;
    }
  }

  await ensureLocalDirs();
  const cards = await readLocalCards();
  cards.unshift(card);
  await fs.writeFile(CARDS_FILE, JSON.stringify(cards, null, 2), 'utf-8');

  for (const [index, clip] of audioClips.entries()) {
    await fs.writeFile(
      path.join(AUDIO_DIR, `${card.id}_${index}.json`),
      JSON.stringify(clip),
      'utf-8'
    );
  }
  return 'local';
}

export async function listFeedbackCards(): Promise<PaperFeedbackCard[]> {
  if (firestoreAvailable !== false) {
    try {
      const db = getFirestore();
      const snap = await db
        .collection(CARDS_COLLECTION)
        .orderBy('createdAt', 'desc')
        .limit(100)
        .get();
      firestoreAvailable = true;
      return snap.docs.map((d) => d.data() as PaperFeedbackCard);
    } catch {
      firestoreAvailable = false;
    }
  }

  const cards = await readLocalCards();
  return cards.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getAudioClip(
  cardId: string,
  index: number
): Promise<AudioClipData | null> {
  if (firestoreAvailable !== false) {
    try {
      const db = getFirestore();
      const doc = await db
        .collection(CARDS_COLLECTION)
        .doc(cardId)
        .collection('audio_clips')
        .doc(String(index))
        .get();
      firestoreAvailable = true;
      return doc.exists ? (doc.data() as AudioClipData) : null;
    } catch {
      firestoreAvailable = false;
    }
  }

  try {
    const raw = await fs.readFile(
      path.join(AUDIO_DIR, `${cardId}_${index}.json`),
      'utf-8'
    );
    return JSON.parse(raw) as AudioClipData;
  } catch {
    return null;
  }
}

export async function deleteFeedbackCard(cardId: string): Promise<void> {
  if (firestoreAvailable !== false) {
    try {
      const db = getFirestore();
      const docRef = db.collection(CARDS_COLLECTION).doc(cardId);
      const clips = await docRef.collection('audio_clips').get();
      const batch = db.batch();
      clips.forEach((c) => batch.delete(c.ref));
      batch.delete(docRef);
      await batch.commit();
      firestoreAvailable = true;
      return;
    } catch {
      firestoreAvailable = false;
    }
  }

  const cards = await readLocalCards();
  await ensureLocalDirs();
  await fs.writeFile(
    CARDS_FILE,
    JSON.stringify(cards.filter((c) => c.id !== cardId), null, 2),
    'utf-8'
  );
}

export async function getQuestionTemplates(): Promise<QuestionTemplate[]> {
  if (firestoreAvailable !== false) {
    try {
      const db = getFirestore();
      const doc = await db.collection(CONFIG_COLLECTION).doc('questions').get();
      firestoreAvailable = true;
      if (doc.exists) {
        const data = doc.data() as { templates?: QuestionTemplate[] };
        if (Array.isArray(data.templates) && data.templates.length > 0) {
          return data.templates;
        }
      }
      return DEFAULT_QUESTION_TEMPLATES;
    } catch {
      firestoreAvailable = false;
    }
  }

  try {
    const raw = await fs.readFile(QUESTIONS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as QuestionTemplate[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // defaults
  }
  return DEFAULT_QUESTION_TEMPLATES;
}

export async function saveQuestionTemplates(
  templates: QuestionTemplate[]
): Promise<QuestionTemplate[]> {
  const sanitized =
    Array.isArray(templates) && templates.length > 0
      ? templates
      : DEFAULT_QUESTION_TEMPLATES;

  if (firestoreAvailable !== false) {
    try {
      const db = getFirestore();
      await db.collection(CONFIG_COLLECTION).doc('questions').set({
        templates: sanitized,
        updatedAt: new Date().toISOString(),
      });
      firestoreAvailable = true;
      return sanitized;
    } catch {
      firestoreAvailable = false;
    }
  }

  await ensureLocalDirs();
  await fs.writeFile(QUESTIONS_FILE, JSON.stringify(sanitized, null, 2), 'utf-8');
  return sanitized;
}

export async function getLocations(): Promise<LocationEntry[]> {
  if (firestoreAvailable !== false) {
    try {
      const db = getFirestore();
      const doc = await db.collection(CONFIG_COLLECTION).doc('locations').get();
      firestoreAvailable = true;
      if (doc.exists) {
        const data = doc.data() as { locations?: LocationEntry[] };
        if (Array.isArray(data.locations) && data.locations.length > 0) {
          return data.locations;
        }
      }
      return DEFAULT_LOCATIONS;
    } catch {
      firestoreAvailable = false;
    }
  }

  try {
    const raw = await fs.readFile(LOCATIONS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as LocationEntry[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // defaults
  }
  return DEFAULT_LOCATIONS;
}

export async function saveLocations(
  locations: LocationEntry[]
): Promise<LocationEntry[]> {
  const sanitized =
    Array.isArray(locations) && locations.length > 0
      ? locations
      : DEFAULT_LOCATIONS;

  if (firestoreAvailable !== false) {
    try {
      const db = getFirestore();
      await db.collection(CONFIG_COLLECTION).doc('locations').set({
        locations: sanitized,
        updatedAt: new Date().toISOString(),
      });
      firestoreAvailable = true;
      return sanitized;
    } catch {
      firestoreAvailable = false;
    }
  }

  await ensureLocalDirs();
  await fs.writeFile(LOCATIONS_FILE, JSON.stringify(sanitized, null, 2), 'utf-8');
  return sanitized;
}

export function getStorageMode(): string {
  if (firestoreAvailable === true) return 'firestore';
  if (firestoreAvailable === false) return 'local';
  return 'firestore (auto)';
}
