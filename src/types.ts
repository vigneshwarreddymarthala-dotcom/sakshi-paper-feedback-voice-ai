export type AppLanguageCode = 'te-IN' | 'en-IN' | 'hi-IN';

export interface LanguageOption {
  code: AppLanguageCode;
  shortCode: 'te' | 'en' | 'hi';
  nameNative: string;
  nameEnglish: string;
}

export interface LocationEntry {
  id: string;
  state: string;
  district: string;
  mandal: string;
  village: string;
}

export interface CustomerProfile {
  id: string;
  name: string;
  phone?: string;
  state: string;
  district: string;
  mandal: string;
  village: string;
  language: AppLanguageCode;
}

export interface QuestionTemplate {
  id: string;
  labelEnglish: string;
  labelTelugu: string;
  labelHindi: string;
  textTelugu: string;
  textEnglish: string;
  textHindi: string;
}

export interface InterviewQuestion {
  id: string;
  order: number;
  labelLocal: string;
  labelEnglish: string;
  textSpoken: string;
  textEnglish: string;
}

export type DeliveryStatus = 'Received' | 'Not Received' | 'Delayed' | 'Unclear';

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

export type DisplayLang = 'local' | 'both' | 'english';

export interface VoiceSettings {
  provider: 'google' | 'elevenlabs';
  voiceGender: 'female' | 'male';
  elevenLabsApiKey: string;
  elevenLabsVoiceId: string;
  displayLang: DisplayLang;
  autoAdvance: boolean;
}
