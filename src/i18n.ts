import type { AppLanguageCode } from './types';

export interface UiCopy {
  badge: string;
  welcomeTitle: string;
  welcomeSub: string;
  step1: string;
  step2: string;
  step3: string;
  chooseLang: string;
  nameLabel: string;
  namePlaceholder: string;
  locationSearchLabel: string;
  locationSearchPlaceholder: string;
  stateLabel: string;
  districtLabel: string;
  mandalLabel: string;
  villageLabel: string;
  customVillagePlaceholder: string;
  continueBtn: string;
  privacyNote: string;
  ringTitle: string;
  ringSub: string;
  ringBtn: string;
  ringHint: string;
  listenCue: string;
  speakCue: string;
  connectingCue: string;
  finishingCue: string;
  doneSpeaking: string;
  endCall: string;
  thankYouTitle: string;
  thankYouSub: string;
  newCallBtn: string;
  tabCall: string;
  tabHistory: string;
  historyHeading: string;
  noHistoryTitle: string;
  noHistorySub: string;
  logoutBtn: string;
}

const COPY: Record<AppLanguageCode, UiCopy> = {
  'te-IN': {
    badge: '1 నిమిషం సాక్షి వాయిస్ ఫీడ్‌బ్యాక్',
    welcomeTitle: 'ఈరోజు సాక్షి పేపర్ అందిందా? మీ మాటల్లో చెప్పండి',
    welcomeSub: 'తెలుగు, ఇంగ్లీష్, హిందీ లేదా ఉర్దూలో సహజంగా మాట్లాడవచ్చు.',
    step1: 'పేరు & గ్రామం',
    step2: 'రింగ్ కాల్',
    step3: 'నమోదు',
    chooseLang: 'భాష ఎంచుకోండి · Language',
    nameLabel: 'మీ పేరు (Your Name)',
    namePlaceholder: 'ఉదా: రవి కుమార్',
    locationSearchLabel: 'గ్రామం / మండలం / జిల్లా వెతకండి',
    locationSearchPlaceholder: 'ఉదా: Badvel, Kadapa, Proddatur...',
    stateLabel: 'రాష్ట్రం (State)',
    districtLabel: 'జిల్లా (District)',
    mandalLabel: 'మండలం (Mandal)',
    villageLabel: 'గ్రామం / నగరం (Village / City)',
    customVillagePlaceholder: 'లేదా మీ గ్రామం పేరు టైప్ చేయండి...',
    continueBtn: 'కాల్‌కు కొనసాగండి · Continue',
    privacyNote: 'మీ వాయిస్ ఫీడ్‌బ్యాక్ కాల్ సమయంలో మాత్రమే రికార్డ్ అవుతుంది',
    ringTitle: 'రింగ్ నొక్కి మీ ఫీడ్‌బ్యాక్ చెప్పండి',
    ringSub: 'సాక్షి పేపర్ డెలివరీపై చిన్న ప్రశ్నలకు సమాధానం చెప్పండి.',
    ringBtn: 'కాల్ చేయండి',
    ringHint: 'తెలుగు, ఇంగ్లీష్, హిందీ లేదా ఉర్దూలో మాట్లాడవచ్చు',
    listenCue: 'వినండి · Listen...',
    speakCue: 'ఇప్పుడు మాట్లాడండి · Speak Now',
    connectingCue: 'కనెక్ట్ అవుతోంది · Connecting...',
    finishingCue: 'ఫీడ్‌బ్యాక్ కార్డ్ సిద్ధమవుతోంది...',
    doneSpeaking: 'పూర్తయింది · Next',
    endCall: 'కాల్ ఆపండి',
    thankYouTitle: 'ధన్యవాదాలు! మీ సాక్షి ఫీడ్‌బ్యాక్ నమోదైంది',
    thankYouSub: 'కింద Q & A నొక్కి మీ సమాధానాలు మరియు వాయిస్ వినండి.',
    newCallBtn: 'మళ్ళీ కాల్ చేయండి',
    tabCall: 'కాల్ · Ring',
    tabHistory: 'నా ఫీడ్‌బ్యాక్',
    historyHeading: 'నా సాక్షి ఫీడ్‌బ్యాక్',
    noHistoryTitle: 'ఇంకా కాల్స్ నమోదు కాలేదు',
    noHistorySub: 'రింగ్ నొక్కి మీ సాక్షి పేపర్ ఫీడ్‌బ్యాక్ చెప్పండి.',
    logoutBtn: 'Log Out',
  },
  'en-IN': {
    badge: '1-Minute Sakshi Voice Feedback',
    welcomeTitle: 'Did you receive Sakshi paper today?',
    welcomeSub: 'Speak naturally in English, Telugu, Hindi, or Urdu.',
    step1: 'Name & Area',
    step2: 'Ring Call',
    step3: 'Submitted',
    chooseLang: 'Choose Language',
    nameLabel: 'Your Name',
    namePlaceholder: 'e.g., Ravi Kumar',
    locationSearchLabel: 'Quick Search Village / Mandal / District',
    locationSearchPlaceholder: 'Type village, mandal, or district...',
    stateLabel: 'State',
    districtLabel: 'District',
    mandalLabel: 'Mandal / Town',
    villageLabel: 'Village / City / Area',
    customVillagePlaceholder: 'Or type your village / colony name...',
    continueBtn: 'Continue to Call',
    privacyNote: 'Voice is recorded only during your feedback call',
    ringTitle: 'Tap Ring to share your feedback',
    ringSub: 'Answer a few quick voice questions about Sakshi paper delivery.',
    ringBtn: 'Ring Now',
    ringHint: 'Speak freely in English, Telugu, Hindi, or Urdu',
    listenCue: 'Listen...',
    speakCue: 'Speak Now',
    connectingCue: 'Connecting...',
    finishingCue: 'Preparing your Feedback Card...',
    doneSpeaking: 'Done Speaking',
    endCall: 'End Call',
    thankYouTitle: 'Thank you! Your Sakshi feedback is saved',
    thankYouSub: 'Tap Q & A below to review or replay your voice answers.',
    newCallBtn: 'New Call',
    tabCall: 'Ring Call',
    tabHistory: 'My History',
    historyHeading: 'My Sakshi Feedback History',
    noHistoryTitle: 'No Calls Recorded Yet',
    noHistorySub: 'Tap Ring to record your Sakshi newspaper delivery feedback.',
    logoutBtn: 'Log Out',
  },
  'hi-IN': {
    badge: '1 मिनट साक्षी वॉइस फीडबैक',
    welcomeTitle: 'क्या आज साक्षी अखबार मिला? अपनी आवाज़ में बताएं',
    welcomeSub: 'हिन्दी, तेलुगु, अंग्रेज़ी या उर्दू में सहजता से बोलें।',
    step1: 'नाम और स्थान',
    step2: 'रिंग कॉल',
    step3: 'दर्ज',
    chooseLang: 'भाषा चुनें · Language',
    nameLabel: 'आपका नाम (Your Name)',
    namePlaceholder: 'उदा: रवि कुमार',
    locationSearchLabel: 'गाँव / मंडल / जिला खोजें',
    locationSearchPlaceholder: 'गाँव, मंडल या जिले का नाम लिखें...',
    stateLabel: 'राज्य (State)',
    districtLabel: 'जिला (District)',
    mandalLabel: 'मंडल (Mandal)',
    villageLabel: 'गाँव / शहर (Village / City)',
    customVillagePlaceholder: 'या अपने गाँव / कॉलोनी का नाम लिखें...',
    continueBtn: 'कॉल शुरू करें · Continue',
    privacyNote: 'आवाज़ केवल फीडबैक कॉल के दौरान रिकॉर्ड की जाती है',
    ringTitle: 'रिंग दबाएं और अपना फीडबैक दें',
    ringSub: 'साक्षी अखबार की डिलीवरी पर छोटे सवालों के जवाब दें।',
    ringBtn: 'कॉल करें',
    ringHint: 'हिन्दी, तेलुगु, अंग्रेज़ी या उर्दू में बोलें',
    listenCue: 'सुनिए · Listen...',
    speakCue: 'अब बोलिए · Speak Now',
    connectingCue: 'कनेक्ट हो रहा है...',
    finishingCue: 'फीडबैक कार्ड तैयार हो रहा है...',
    doneSpeaking: 'हो गया · Next',
    endCall: 'कॉल बंद करें',
    thankYouTitle: 'धन्यवाद! आपका साक्षी फीडबैक दर्ज हो गया है',
    thankYouSub: 'नीचे Q & A दबाकर अपने जवाब और आवाज़ सुनें।',
    newCallBtn: 'नई कॉल करें',
    tabCall: 'कॉल · Ring',
    tabHistory: 'मेरा फीडबैक',
    historyHeading: 'मेरा साक्षी फीडबैक इतिहास',
    noHistoryTitle: 'अभी कोई कॉल दर्ज नहीं है',
    noHistorySub: 'रिंग दबाकर साक्षी अखबार का फीडबैक रिकॉर्ड करें।',
    logoutBtn: 'Log Out',
  },
};

export function getUiCopy(lang: AppLanguageCode): UiCopy {
  return COPY[lang] || COPY['te-IN'];
}
