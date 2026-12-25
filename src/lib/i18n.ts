export type Lang = 'en' | 'ta' | 'hi';

export const DEFAULT_LANG: Lang = 'en';

export const LANG_NAMES: Record<Lang, string> = {
  en: 'EN',
  ta: 'தமிழ்',
  hi: 'हिन्दी',
};

export interface StringSet {
  appName: string;
  heroSubline: string;
  checkPhotoVideo: string;
  checkVoiceNote: string;
  analyzingStep1: string;
  analyzingStep2: string;
  analyzingStep3: string;
  analyzingStep4: string;
  elapsedTime: string;
  cancel: string;
  verdictReal: string;
  verdictCaution: string;
  verdictLikelyAI: string;
  uncertaintyNote: string;
  listen: string;
  stop: string;
  askFamily: string;
  checkAnother: string;
  repeatClues: string;
  playbackSpeed: string;
  familyAlertTitle: string;
  familyAlertBody: string;
  openWhatsApp: string;
  shareFallback: string;
  copied: string;
  historyTitle: string;
  historyEmpty: string;
  historyEmptyHint: string;
  deleteCheck: string;
  deleteConfirmTitle: string;
  deleteConfirmBody: string;
  loginTitle: string;
  loginSubtitle: string;
  loginOptional: string;
  emailLabel: string;
  sendLink: string;
  sendingLink: string;
  loginError: string;
  trustedFamily: string;
  trustedFamilyHint: string;
  contactName: string;
  contactPhone: string;
  saveContact: string;
  saved: string;
  close: string;
  demoPresets: string;
  presetReal: string;
  presetCaution: string;
  presetLikelyAI: string;
  offlineBanner: string;
  photo: string;
  video: string;
  voice: string;
  selectLanguage: string;
  noChecksYet: string;
  startChecking: string;
  delete: string;
  back: string;
  next: string;
  confirm: string;
  loadingHistory: string;
  historyError: string;
  refresh: string;
  accessibilityAnalyzeBtn: string;
  accessibilityVerdictBanner: string;
  accessibilityClueCard: string;
  accessibilityMediaPicker: string;
  seconds: string;
  drawerContactSaved: string;
  drawerContactAdd: string;
  drawerHistorySub: string;
  drawerDatasetSub: string;
  drawerLoginSub: string;
  drawerDemoSub: string;
  drawerFooter: string;
  sampleLabel: string;
  sampleClueOne: string;
  sampleClueTwo: string;
  speed: string;
}

const EN: StringSet = {
  appName: 'Nova AI Lens',
  heroSubline: 'Check photos, videos, and voice notes for AI fakes',
  checkPhotoVideo: 'Check photo or video',
  checkVoiceNote: 'Check voice note',
  analyzingStep1: 'Checking for visual clues...',
  analyzingStep2: 'Listening to voice patterns...',
  analyzingStep3: 'Looking at lighting and edges...',
  analyzingStep4: 'Comparing with known patterns...',
  elapsedTime: 'Time:',
  cancel: 'Cancel',
  verdictReal: 'Looks real',
  verdictCaution: 'Be careful',
  verdictLikelyAI: 'Likely AI',
  uncertaintyNote: 'AI detection is not perfect. When in doubt, ask someone you trust.',
  listen: 'Listen',
  stop: 'Stop',
  askFamily: 'Ask family',
  checkAnother: 'Check another',
  repeatClues: 'Repeat clues',
  playbackSpeed: 'Playback speed',
  familyAlertTitle: 'Share with family',
  familyAlertBody: 'Send this result to',
  openWhatsApp: 'Open WhatsApp',
  shareFallback: 'Share another way',
  copied: 'Copied to clipboard',
  historyTitle: 'Your checks',
  historyEmpty: 'No checks saved yet',
  historyEmptyHint: 'Tap Check photo or video, or Check voice note on the home screen to start',
  deleteCheck: 'Delete check',
  deleteConfirmTitle: 'Delete this check?',
  deleteConfirmBody: 'This will remove the result from your history.',
  loginTitle: 'Sign in',
  loginSubtitle: 'Sync your check history across devices',
  loginOptional: 'Sign-in is optional. You can use Nova AI Lens without an account.',
  emailLabel: 'Email address',
  sendLink: 'Send sign-in link',
  sendingLink: 'Sending link...',
  loginError: 'Could not send sign-in link. Please check your email and try again.',
  trustedFamily: 'Trusted family contact',
  trustedFamilyHint: 'Add a family member to share results quickly',
  contactName: 'Name',
  contactPhone: 'WhatsApp number',
  saveContact: 'Save contact',
  saved: 'Saved',
  close: 'Close',
  demoPresets: 'Demo presets',
  presetReal: 'Real',
  presetCaution: 'Be careful',
  presetLikelyAI: 'Likely AI',
  offlineBanner: 'You appear to be offline. Showing demo results.',
  photo: 'Photo',
  video: 'Video',
  voice: 'Voice',
  selectLanguage: 'Language',
  noChecksYet: 'No checks yet',
  startChecking: 'Start checking',
  delete: 'Delete',
  back: 'Back',
  next: 'Next',
  confirm: 'Confirm',
  loadingHistory: 'Loading your checks...',
  historyError: 'Could not load your history. Please refresh and try again.',
  refresh: 'Refresh',
  accessibilityAnalyzeBtn: 'Start analyzing selected media',
  accessibilityVerdictBanner: 'Verdict result banner',
  accessibilityClueCard: 'Clue detail card',
  accessibilityMediaPicker: 'Choose media file to check',
  seconds: 'seconds',
  drawerContactSaved: 'Saved contact',
  drawerContactAdd: 'Add a trusted contact',
  drawerHistorySub: 'Review past checks',
  drawerDatasetSub: 'Browse the test library',
  drawerLoginSub: 'Sync across devices',
  drawerDemoSub: 'Preview verdict screens offline',
  drawerFooter: 'A simple reality check for photos, videos and voice notes',
  sampleLabel: 'Sample result',
  sampleClueOne: 'The lighting looks uneven around the edges',
  sampleClueTwo: 'Some fine details look softer than expected',
  speed: 'Speed',
};

const TA: StringSet = {
  appName: 'Nova AI Lens',
  heroSubline: 'AI போலியான புகைப்படங்கள், வீடியோக்கள் மற்றும் குரல் குறிப்புகளை சரிபார்க்கவும்',
  checkPhotoVideo: 'புகைப்படம் அல்லது வீடியோவைச் சரிபார்க்கவும்',
  checkVoiceNote: 'குரல் குறிப்பைச் சரிபார்க்கவும்',
  analyzingStep1: 'காட்சி குறிப்புகளைச் சரிபார்க்கிறது...',
  analyzingStep2: 'குரல் பாணிகளைக் கேட்கிறது...',
  analyzingStep3: 'வெளிச்சம் மற்றும் ஓரங்களைப் பார்க்கிறது...',
  analyzingStep4: 'தெரிந்த வடிவங்களுடன் ஒப்பிடுகிறது...',
  elapsedTime: 'நேரம்:',
  cancel: 'ரத்து செய்',
  verdictReal: 'உண்மையானது போல் தெரிகிறது',
  verdictCaution: 'கவனமாக இருங்கள்',
  verdictLikelyAI: 'AI இருக்கலாம்',
  uncertaintyNote: 'AI கண்டறிதல் சரியானதல்ல. சந்தேகம் இருந்தால், நீங்கள் நம்பும் ஒருவரைக் கேளுங்கள்.',
  listen: 'கேளுங்கள்',
  stop: 'நிறுத்து',
  askFamily: 'குடும்பத்தைக் கேளுங்கள்',
  checkAnother: 'மற்றொன்றைச் சரிபார்க்கவும்',
  repeatClues: 'குறிப்புகளை மீண்டும் சொல்',
  playbackSpeed: 'இயக்க வேகம்',
  familyAlertTitle: 'குடும்பத்துடன் பகிர்ந்து கொள்ளுங்கள்',
  familyAlertBody: 'இந்த முடிவை அனுப்பவும்',
  openWhatsApp: 'WhatsApp-ஐத் திறக்கவும்',
  shareFallback: 'வேறு வழியில் பகிரவும்',
  copied: 'கிளிப்போர்டுக்கு நகலெடுக்கப்பட்டது',
  historyTitle: 'உங்கள் சோதனைகள்',
  historyEmpty: 'இதுவரை சோதனைகள் சேமிக்கப்படவில்லை',
  historyEmptyHint: 'திரையில் புகைப்படம் அல்லது குரல் குறிப்பைச் சோதிக்க தட்டவும்',
  deleteCheck: 'சோதனையை நீக்கு',
  deleteConfirmTitle: 'இந்த சோதனையை நீக்கவா?',
  deleteConfirmBody: 'இது வரலாற்றிலிருந்து முடிவை அகற்றும்.',
  loginTitle: 'உள்நுழையவும்',
  loginSubtitle: 'உங்கள் சோதனை வரலாற்றை சாதனங்களுக்கு இடையே ஒத்திசைக்கவும்',
  loginOptional: 'கணக்கு இல்லாமல் Nova AI Lens-ஐப் பயன்படுத்தலாம்.',
  emailLabel: 'மின்னஞ்சல் முகவரி',
  sendLink: 'உள்நுழைவு இணைப்பை அனுப்பவும்',
  sendingLink: 'இணைப்பை அனுப்புகிறது...',
  loginError: 'உள்நுழைவு இணைப்பை அனுப்ப முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
  trustedFamily: 'நம்பகமான குடும்ப தொடர்பு',
  trustedFamilyHint: 'முடிவுகளை விரைவாகப் பகிர்வதற்கு ஒரு குடும்ப உறுப்பினரைச் சேர்க்கவும்',
  contactName: 'பெயர்',
  contactPhone: 'WhatsApp எண்',
  saveContact: 'தொடர்பைச் சேமிக்கவும்',
  saved: 'சேமிக்கப்பட்டது',
  close: 'மூடு',
  demoPresets: 'டெமோ முன்னமைவுகள்',
  presetReal: 'உண்மை',
  presetCaution: 'எச்சரிக்கை',
  presetLikelyAI: 'AI இருக்கலாம்',
  offlineBanner: 'நீங்கள் ஆஃப்லைனில் இருக்கலாம். டெமோ முடிவுகளைக் காட்டுகிறது.',
  photo: 'புகைப்படம்',
  video: 'வீடியோ',
  voice: 'குரல்',
  selectLanguage: 'மொழி',
  noChecksYet: 'இதுவரை சோதனைகள் இல்லை',
  startChecking: 'சோதனையைத் தொடங்குங்கள்',
  delete: 'நீக்கு',
  back: 'பின் செல்',
  next: 'அடுத்தது',
  confirm: 'உறுதி செய்',
  loadingHistory: 'உங்கள் சோதனைகளை ஏற்றுகிறது...',
  historyError: 'வரலாற்றை ஏற்ற முடியவில்லை. புதுப்பித்து மீண்டும் முயற்சிக்கவும்.',
  refresh: 'புதுப்பிக்கவும்',
  accessibilityAnalyzeBtn: 'தேர்ந்தெடுக்கப்பட்ட ஊடகத்தை பகுப்பாய்வு செய்யத் தொடங்கு',
  accessibilityVerdictBanner: 'தீர்ப்பு முடிவு பேனர்',
  accessibilityClueCard: 'குறிப்பு விவர அட்டை',
  accessibilityMediaPicker: 'சரிபார்க்க ஊடக கோப்பைத் தேர்ந்தெடுக்கவும்',
  seconds: 'வினாடிகள்',
  drawerContactSaved: 'சேமிக்கப்பட்ட தொடர்பு',
  drawerContactAdd: 'நம்பகமான தொடர்பைச் சேர்',
  drawerHistorySub: 'முந்தைய சோதனைகளைப் பார்',
  drawerDatasetSub: 'சோதனை மாதிரிகளைப் பார்',
  drawerLoginSub: 'சாதனங்களுக்கு இடையே ஒத்திசை',
  drawerDemoSub: 'ஆஃப்லைனில் தீர்ப்புத் திரைகளை முன்னோட்டமிடு',
  drawerFooter: 'புகைப்படங்கள், வீடியோக்கள் மற்றும் குரல் குறிப்புகளுக்கான எளிய சரிபார்ப்பு',
  sampleLabel: 'மாதிரி முடிவு',
  sampleClueOne: 'ஓரங்களில் வெளிச்சம் சீரற்றதாகத் தெரிகிறது',
  sampleClueTwo: 'சில நுட்பமான விவரங்கள் எதிர்பார்த்ததை விட மென்மையாக உள்ளன',
  speed: 'வேகம்',
};

const HI: StringSet = {
  appName: 'Nova AI Lens',
  heroSubline: 'AI नकली फ़ोटो, वीडियो और वॉयस नोट की जाँच करें',
  checkPhotoVideo: 'फ़ोटो या वीडियो जाँचें',
  checkVoiceNote: 'वॉयस नोट जाँचें',
  analyzingStep1: 'दृश्य संकेतों की जाँच हो रही है...',
  analyzingStep2: 'आवाज़ के पैटर्न सुन रहे हैं...',
  analyzingStep3: 'रोशनी और किनारों को देख रहे हैं...',
  analyzingStep4: 'ज्ञात पैटर्न से तुलना कर रहे हैं...',
  elapsedTime: 'समय:',
  cancel: 'रद्द करें',
  verdictReal: 'असली लगता है',
  verdictCaution: 'सावधान रहें',
  verdictLikelyAI: 'संभवतः AI',
  uncertaintyNote: 'AI पहचान पूर्ण नहीं है। संदेह होने पर, किसी विश्वस्त व्यक्ति से पूछें।',
  listen: 'सुनें',
  stop: 'रोकें',
  askFamily: 'परिवार से पूछें',
  checkAnother: 'दूसरा जाँचें',
  repeatClues: 'संकेत दोहराएँ',
  playbackSpeed: 'चलाने की गति',
  familyAlertTitle: 'परिवार के साथ साझा करें',
  familyAlertBody: 'यह परिणाम भेजें',
  openWhatsApp: 'WhatsApp खोलें',
  shareFallback: 'दूसरे तरीके से साझा करें',
  copied: 'क्लिपबोर्ड पर कॉपी किया गया',
  historyTitle: 'आपकी जाँचें',
  historyEmpty: 'अभी तक कोई जाँच सहेजी नहीं गई',
  historyEmptyHint: 'शुरू करने के लिए होम स्क्रीन पर फ़ोटो या वॉयस नोट जाँचें पर टैप करें',
  deleteCheck: 'जाँच हटाएँ',
  deleteConfirmTitle: 'यह जाँच हटाएँ?',
  deleteConfirmBody: 'यह आपके इतिहास से परिणाम हटा देगा.',
  loginTitle: 'साइन इन करें',
  loginSubtitle: 'अपनी जाँच इतिहास को डिवाइसों के बीच सिंक करें',
  loginOptional: 'साइन-इन वैकल्पिक है। आप बिना खाते के Nova AI Lens का उपयोग कर सकते हैं।',
  emailLabel: 'ईमेल पता',
  sendLink: 'साइन-इन लिंक भेजें',
  sendingLink: 'लिंक भेजा जा रहा है...',
  loginError: 'साइन-इन लिंक नहीं भेजा जा सका। कृपया अपना ईमेल जाँचें और पुनः प्रयास करें।',
  trustedFamily: 'विश्वसनीय परिवार संपर्क',
  trustedFamilyHint: 'परिणाम जल्दी साझा करने के लिए एक परिवार सदस्य जोड़ें',
  contactName: 'नाम',
  contactPhone: 'WhatsApp नंबर',
  saveContact: 'संपर्क सहेजें',
  saved: 'सहेजा गया',
  close: 'बंद करें',
  demoPresets: 'डेमो प्रीसेट',
  presetReal: 'असली',
  presetCaution: 'सावधानी',
  presetLikelyAI: 'संभवतः AI',
  offlineBanner: 'आप ऑफ़लाइन लग रहे हैं। डेमो परिणाम दिखा रहे हैं।',
  photo: 'फ़ोटो',
  video: 'वीडियो',
  voice: 'आवाज़',
  selectLanguage: 'भाषा',
  noChecksYet: 'अभी तक कोई जाँच नहीं',
  startChecking: 'जाँच शुरू करें',
  delete: 'हटाएँ',
  back: 'वापस',
  next: 'अगला',
  confirm: 'पुष्टि करें',
  loadingHistory: 'आपकी जाँचें लोड हो रही हैं...',
  historyError: 'इतिहास लोड नहीं हो सका। कृपया रिफ्रेश करें और पुनः प्रयास करें।',
  refresh: 'रिफ्रेश करें',
  accessibilityAnalyzeBtn: 'चयनित मीडिया का विश्लेषण शुरू करें',
  accessibilityVerdictBanner: 'निर्णय परिणाम बैनर',
  accessibilityClueCard: 'सुराग विवरण कार्ड',
  accessibilityMediaPicker: 'जाँच के लिए मीडिया फ़ाइल चुनें',
  seconds: 'सेकंड',
  drawerContactSaved: 'सहेजा गया संपर्क',
  drawerContactAdd: 'विश्वसनीय संपर्क जोड़ें',
  drawerHistorySub: 'पिछली जाँचें देखें',
  drawerDatasetSub: 'परीक्षण नमूने देखें',
  drawerLoginSub: 'डिवाइसों के बीच सिंक करें',
  drawerDemoSub: 'ऑफ़लाइन में वर्डिक्ट स्क्रीन देखें',
  drawerFooter: 'फ़ोटो, वीडियो और वॉयस नोट के लिए सरल जाँच',
  sampleLabel: 'नमूना परिणाम',
  sampleClueOne: 'किनारों पर रोशनी असमान लगती है',
  sampleClueTwo: 'कुछ बारीक विवरण अपेक्षा से अधिक धुंधले लगते हैं',
  speed: 'गति',
};

const STRINGS: Record<Lang, StringSet> = { en: EN, ta: TA, hi: HI };

export type I18nKey = keyof StringSet;

export function t(key: I18nKey, lang: Lang): string {
  const set = STRINGS[lang] ?? STRINGS.en;
  const value = set[key];
  if (!value) {
    const fallback = STRINGS.en[key];
    return fallback ?? key;
  }
  return value;
}

export function getVerdictLabel(verdict: 'REAL' | 'CAUTION' | 'LIKELY_AI', lang: Lang): string {
  switch (verdict) {
    case 'REAL':
      return t('verdictReal', lang);
    case 'CAUTION':
      return t('verdictCaution', lang);
    case 'LIKELY_AI':
      return t('verdictLikelyAI', lang);
  }
}

export function getMediaTypeLabel(mediaType: 'photo' | 'video' | 'voice', lang: Lang): string {
  switch (mediaType) {
    case 'photo':
      return t('photo', lang);
    case 'video':
      return t('video', lang);
    case 'voice':
      return t('voice', lang);
  }
}
