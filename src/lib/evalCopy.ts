import type { Lang } from './i18n';

/**
 * Copy for the evaluation dataset page and its menu entry.
 * Kept in one small dictionary so the dataset feature does not depend on the
 * older, machine-translated i18n.ts strings.
 */
export interface EvalCopy {
  dataset: string;
  title: string;
  subtitle: string;
  liveNote: string;
  files: string;
  size: string;
  byFolder: string;
  byMedia: string;
  filterLanguage: string;
  filterMedia: string;
  filterLabel: string;
  all: string;
  english: string;
  tamil: string;
  hindi: string;
  photo: string;
  audio: string;
  video: string;
  real: string;
  fake: string;
  scam: string;
  expected: string;
  source: string;
  licence: string;
  play: string;
  pause: string;
  audioError: string;
  openFile: string;
  preview: string;
  loading: string;
  loadingHint: string;
  errorTitle: string;
  errorHint: string;
  apiHint: string;
  retry: string;
  emptyTitle: string;
  emptyHint: string;
  clearFilters: string;
  showing: (from: number, to: number, total: number) => string;
  page: (page: number, pages: number) => string;
  prev: string;
  next: string;
  browseDataset: string;
}

const EN: EvalCopy = {
  dataset: 'Evaluation dataset',
  title: 'Evaluation dataset',
  subtitle:
    'Real test media kept beside the app, served live from the backend eval/ folder. Test-only — never used for training.',
  liveNote: 'Live from eval/manifest.csv',
  files: 'Files',
  size: 'Total size',
  byFolder: 'Folders',
  byMedia: 'Media',
  filterLanguage: 'Language',
  filterMedia: 'Media',
  filterLabel: 'Label',
  all: 'All',
  english: 'English',
  tamil: 'தமிழ்',
  hindi: 'हिन्दी',
  photo: 'Photo',
  audio: 'Audio',
  video: 'Video',
  real: 'Real',
  fake: 'AI-generated',
  scam: 'Scam',
  expected: 'Expected',
  source: 'Source',
  licence: 'Licence',
  play: 'Play sample',
  pause: 'Pause sample',
  audioError: 'Could not play this audio.',
  openFile: 'Open file',
  preview: 'Preview',
  loading: 'Loading the dataset…',
  loadingHint: 'Reading the backend eval/ folder',
  errorTitle: 'Could not reach the dataset API',
  errorHint: 'Check that the Nova backend is running.',
  apiHint: 'Start the backend:',
  retry: 'Try again',
  emptyTitle: 'No samples match these filters',
  emptyHint: 'Try another language, media type or label.',
  clearFilters: 'Clear filters',
  showing: (from, to, total) => `Showing ${from}–${to} of ${total}`,
  page: (page, pages) => `Page ${page} of ${pages}`,
  prev: 'Previous',
  next: 'Next',
  browseDataset: 'Browse the evaluation dataset',
};

const TA: EvalCopy = {
  dataset: 'மதிப்பீட்டுத் தொகுப்பு',
  title: 'மதிப்பீட்டு தரவுத்தொகுப்பு',
  subtitle:
    'ஆப்பின் backend eval/ கோப்புறையிலிருந்து நேரடியாக வழங்கப்படும் சோதனை மீடியா. சோதனைக்கு மட்டுமே; பயிற்சிக்கு அல்ல.',
  liveNote: 'eval/manifest.csv இலிருந்து நேரடியாக',
  files: 'கோப்புகள்',
  size: 'மொத்த அளவு',
  byFolder: 'கோப்புறைகள்',
  byMedia: 'மீடியா',
  filterLanguage: 'மொழி',
  filterMedia: 'மீடியா',
  filterLabel: 'வகைப்பாடு',
  all: 'அனைத்தும்',
  english: 'English',
  tamil: 'தமிழ்',
  hindi: 'हिन्दी',
  photo: 'புகைப்படம்',
  audio: 'ஒலி',
  video: 'வீடியோ',
  real: 'உண்மையானது',
  fake: 'AI-உருவாக்கம்',
  scam: 'மோசடி',
  expected: 'எதிர்பார்ப்பு',
  source: 'மூலம்',
  licence: 'உரிமம்',
  play: 'ஒலியை இயக்கு',
  pause: 'ஒலியை நிறுத்து',
  audioError: 'இந்த ஒலியை இயக்க முடியவில்லை.',
  openFile: 'கோப்பைத் திற',
  preview: 'முன்னோட்டம்',
  loading: 'தரவுத்தொகுப்பு ஏற்றப்படுகிறது…',
  loadingHint: 'backend eval/ கோப்புறை படிக்கப்படுகிறது',
  errorTitle: 'தரவுத்தொகுப்பு API-ஐ அணுக முடியவில்லை',
  errorHint: 'Nova backend இயங்குகிறதா எனச் சரிபார்க்கவும்.',
  apiHint: 'backend-ஐ இயக்கவும்:',
  retry: 'மீண்டும் முயற்சி',
  emptyTitle: 'இந்த வடிகட்டிகளுக்கு மாதிரிகள் இல்லை',
  emptyHint: 'வேறு மொழி, மீடியா வகை அல்லது வகைப்பாட்டைத் தேர்ந்தெடுக்கவும்.',
  clearFilters: 'வடிகட்டிகளை அழி',
  showing: (from, to, total) => `${total}-இல் ${from}–${to} காட்டப்படுகிறது`,
  page: (page, pages) => `பக்கம் ${page} / ${pages}`,
  prev: 'முந்தையது',
  next: 'அடுத்தது',
  browseDataset: 'மதிப்பீட்டு தரவுத்தொகுப்பைப் பார்',
};

const HI: EvalCopy = {
  dataset: 'मूल्यांकन डेटासेट',
  title: 'मूल्यांकन डेटासेट',
  subtitle:
    'ऐप के backend eval/ फ़ोल्डर से सीधे परोसा जाने वाला असली परीक्षण मीडिया। केवल परीक्षण के लिए; प्रशिक्षण के लिए नहीं।',
  liveNote: 'सीधे eval/manifest.csv से',
  files: 'फ़ाइलें',
  size: 'कुल आकार',
  byFolder: 'फ़ोल्डर',
  byMedia: 'मीडिया',
  filterLanguage: 'भाषा',
  filterMedia: 'मीडिया',
  filterLabel: 'लेबल',
  all: 'सभी',
  english: 'English',
  tamil: 'தமிழ்',
  hindi: 'हिन्दी',
  photo: 'फ़ोटो',
  audio: 'ऑडियो',
  video: 'वीडियो',
  real: 'असली',
  fake: 'AI-निर्मित',
  scam: 'धोखाधड़ी',
  expected: 'अपेक्षित',
  source: 'स्रोत',
  licence: 'लाइसेंस',
  play: 'सैंपल चलाएँ',
  pause: 'सैंपल रोकें',
  audioError: 'यह ऑडियो नहीं चल सका।',
  openFile: 'फ़ाइल खोलें',
  preview: 'पूर्वावलोकन',
  loading: 'डेटासेट लोड हो रहा है…',
  loadingHint: 'backend eval/ फ़ोल्डर पढ़ा जा रहा है',
  errorTitle: 'डेटासेट API से संपर्क नहीं हो सका',
  errorHint: 'जाँचें कि Nova backend चल रहा है।',
  apiHint: 'backend चलाएँ:',
  retry: 'फिर कोशिश करें',
  emptyTitle: 'इन फ़िल्टरों से कोई सैंपल नहीं मिला',
  emptyHint: 'दूसरी भाषा, मीडिया या लेबल चुनें।',
  clearFilters: 'फ़िल्टर हटाएँ',
  showing: (from, to, total) => `${total} में से ${from}–${to} दिखाए जा रहे हैं`,
  page: (page, pages) => `पृष्ठ ${page} / ${pages}`,
  prev: 'पिछला',
  next: 'अगला',
  browseDataset: 'मूल्यांकन डेटासेट देखें',
};

export function getEvalCopy(lang: Lang): EvalCopy {
  if (lang === 'ta') return TA;
  if (lang === 'hi') return HI;
  return EN;
}
