export type AppLanguageCode = 'te-IN' | 'en-IN' | 'hi-IN';

export interface LanguageOption {
  code: AppLanguageCode;
  shortCode: 'te' | 'en' | 'hi';
  nameNative: string;
  nameEnglish: string;
  closingLocal: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    code: 'te-IN',
    shortCode: 'te',
    nameNative: 'తెలుగు',
    nameEnglish: 'Telugu',
    closingLocal:
      'మీ విలువైన సమయానికి మరియు ఫీడ్‌బ్యాక్‌కు సాక్షి తరఫున ధన్యవాదాలు!',
  },
  {
    code: 'en-IN',
    shortCode: 'en',
    nameNative: 'English',
    nameEnglish: 'English',
    closingLocal:
      'Thank you very much for your valuable time and feedback for Sakshi newspaper!',
  },
  {
    code: 'hi-IN',
    shortCode: 'hi',
    nameNative: 'हिन्दी',
    nameEnglish: 'Hindi',
    closingLocal:
      'साक्षी अखबार को अपना कीमती समय और फीडबैक देने के लिए बहुत-बहुत धन्यवाद!',
  },
];

export function getLanguageOption(code?: string): LanguageOption {
  return (
    SUPPORTED_LANGUAGES.find((l) => l.code === code) || SUPPORTED_LANGUAGES[0]
  );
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

export const DEFAULT_QUESTION_TEMPLATES: QuestionTemplate[] = [
  {
    id: 'greeting_location',
    labelEnglish: 'Greeting & Location',
    labelTelugu: 'శుభాకాంక్షలు & ప్రాంతం',
    labelHindi: 'अभिवादन और स्थान',
    textTelugu:
      'నమస్కారం {name} గారు! శుభోదయం, బాగున్నారా? సాక్షి పేపర్ నుండి మాట్లాడుతున్నాము. మీరు {location} నుండి మాట్లాడుతున్నారా?',
    textEnglish:
      'Hello {name}! Good morning, how are you? This is Sakshi newspaper care. Are you speaking from {location}?',
    textHindi:
      'नमस्ते {name} जी! सुप्रभात, आप कैसे हैं? हम साक्षी अखबार से बात कर रहे हैं। क्या आप {location} से बोल रहे हैं?',
  },
  {
    id: 'paper_received',
    labelEnglish: 'Paper Delivery Check',
    labelTelugu: 'పేపర్ డెలివరీ',
    labelHindi: 'अखबार डिलीवरी',
    textTelugu:
      'సరే అండి. ఈరోజు ఉదయం మీకు సాక్షి పేపర్ సమయానికి అందిందా?',
    textEnglish:
      'Thank you. Did you receive your Sakshi newspaper on time this morning?',
    textHindi:
      'ठीक है जी। क्या आज सुबह आपको साक्षी अखबार समय पर मिला?',
  },
  {
    id: 'open_feedback',
    labelEnglish: 'Your Feedback',
    labelTelugu: 'మీ ఫీడ్‌బ్యాక్',
    labelHindi: 'आपका फीडबैक',
    textTelugu:
      'సాక్షి పేపర్ డెలివరీ లేదా నాణ్యత గురించి మీరు ఇంకా ఏమైనా ఫీడ్‌బ్యాక్ ఇవ్వాలనుకుంటున్నారా?',
    textEnglish:
      'Is there any feedback you would like to share about Sakshi paper delivery or quality?',
    textHindi:
      'साक्षी अखबार की डिलीवरी या गुणवत्ता के बारे में क्या आप कोई और फीडबैक देना चाहेंगे?',
  },
];

export function formatLocationLabel(profile: CustomerProfile): string {
  const parts = [profile.village, profile.mandal, profile.district]
    .map((p) => (p || '').trim())
    .filter(Boolean);
  // Deduplicate adjacent identical names (e.g. Kadapa Town, Kadapa Urban)
  const unique: string[] = [];
  for (const p of parts) {
    if (!unique.some((u) => u.toLowerCase() === p.toLowerCase())) {
      unique.push(p);
    }
  }
  return unique.join(', ') || profile.state || 'your area';
}

export function buildCustomerQuestions(
  profile: CustomerProfile,
  localizedName: string,
  localizedLocation: string,
  templates: QuestionTemplate[] = DEFAULT_QUESTION_TEMPLATES
): {
  language: AppLanguageCode;
  questions: InterviewQuestion[];
  closingSpoken: string;
  closingEnglish: string;
} {
  const lang = getLanguageOption(profile.language);
  const nameEn = profile.name?.trim() || 'Friend';
  const locEn = formatLocationLabel(profile);

  const applyVars = (text: string, useLocal: boolean) =>
    text
      .replace(/\{name\}/gi, useLocal ? localizedName : nameEn)
      .replace(/\{location\}/gi, useLocal ? localizedLocation : locEn)
      .replace(/\{village\}/gi, profile.village || locEn)
      .replace(/\{mandal\}/gi, profile.mandal || locEn)
      .replace(/\{district\}/gi, profile.district || locEn)
      .replace(/\{state\}/gi, profile.state || 'Andhra Pradesh');

  const activeTemplates =
    Array.isArray(templates) && templates.length > 0
      ? templates
      : DEFAULT_QUESTION_TEMPLATES;

  const questions: InterviewQuestion[] = activeTemplates.map((tpl, idx) => {
    const rawSpoken =
      lang.code === 'hi-IN'
        ? tpl.textHindi || tpl.textEnglish
        : lang.code === 'en-IN'
          ? tpl.textEnglish
          : tpl.textTelugu || tpl.textEnglish;

    const labelLocal =
      lang.code === 'hi-IN'
        ? tpl.labelHindi || tpl.labelEnglish
        : lang.code === 'en-IN'
          ? tpl.labelEnglish
          : tpl.labelTelugu || tpl.labelEnglish;

    return {
      id: tpl.id || `q_${idx + 1}`,
      order: idx + 1,
      labelLocal,
      labelEnglish: tpl.labelEnglish || `Question ${idx + 1}`,
      textSpoken: applyVars(rawSpoken, lang.code !== 'en-IN'),
      textEnglish: applyVars(tpl.textEnglish || rawSpoken, false),
    };
  });

  const closingSpoken =
    lang.code === 'te-IN' && localizedName
      ? `${localizedName} గారు, ${lang.closingLocal}`
      : lang.code === 'hi-IN' && localizedName
        ? `${localizedName} जी, ${lang.closingLocal}`
        : nameEn && nameEn !== 'Friend'
          ? `Thank you, ${nameEn}, for your valuable feedback for Sakshi newspaper!`
          : lang.closingLocal;

  return {
    language: lang.code,
    questions,
    closingSpoken,
    closingEnglish: `Thank you, ${nameEn}, for your valuable feedback for Sakshi newspaper!`,
  };
}
