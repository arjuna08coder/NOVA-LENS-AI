import type { Lang } from '../i18n'

export interface QuizQuestion {
  id: string
  prompt: string
  isScam: boolean
  explain: string
}

export const QUIZ_QUESTIONS: Record<Lang, QuizQuestion[]> = {
  en: [
    {
      id: 'en1',
      prompt: 'SMS: "Your electricity will be cut tonight at 9:30 PM. Call 98XXXX immediately and update bill."',
      isScam: true,
      explain: 'Scam: electricity boards do not threaten instant power cuts via personal mobile numbers.',
    },
    {
      id: 'en2',
      prompt: 'WhatsApp from a saved neighbour: "Chai at my place at 5 PM today? No hurry."',
      isScam: false,
      explain: 'Looks okay: no money, OTP, link, or urgent threat is involved.',
    },
    {
      id: 'en3',
      prompt: 'Video call: A man in police uniform says you are under "digital arrest" and must transfer money to verify your account.',
      isScam: true,
      explain: 'Scam: Indian police never put anyone under "digital arrest" or ask for money on video calls.',
    },
    {
      id: 'en4',
      prompt: 'Message: "Dear customer, click http://sbi-kyc-update.xyz and enter your OTP to unlock your bank account."',
      isScam: true,
      explain: 'Scam: lookalike domain (.xyz), unencrypted http, and asks for an OTP.',
    },
    {
      id: 'en5',
      prompt: 'Voice note from your daughter’s saved number asking to buy fresh coriander on your evening walk.',
      isScam: false,
      explain: 'Looks okay: ordinary request with no urgency, secrecy, or money transfer.',
    },
  ],
  hi: [
    {
      id: 'hi1',
      prompt: 'SMS: "आज रात 9:30 बजे बिजली काट दी जाएगी। तुरंत इस नंबर पर कॉल करके बिल अपडेट करें।"',
      isScam: true,
      explain: 'धोखाधड़ी: बिजली विभाग व्यक्तिगत मोबाइल नंबर से तुरंत बिजली काटने की धमकी नहीं देता।',
    },
    {
      id: 'hi2',
      prompt: 'पड़ोसी का संदेश: "शाम 5 बजे चाय पर आएंगे? कोई जल्दी नहीं।"',
      isScam: false,
      explain: 'ठीक लग रहा है: न पैसा, न ओटीपी, न कोई धमकी है।',
    },
    {
      id: 'hi3',
      prompt: 'वीडियो कॉल पर पुलिस की वर्दी में व्यक्ति कहे कि आप "डिजिटल अरेस्ट" में हैं और जांच के लिए पैसे भेजें।',
      isScam: true,
      explain: 'धोखाधड़ी: पुलिस कभी वीडियो कॉल पर डिजिटल अरेस्ट या पैसे की मांग नहीं करती।',
    },
    {
      id: 'hi4',
      prompt: 'मैसेज: "आपका केवाईसी बंद होने वाला है, http://sbi-kyc-update.xyz पर जाकर ओटीपी डालें।"',
      isScam: true,
      explain: 'धोखाधड़ी: नकली लिंक और ओटीपी मांगना पक्का संकेत है।',
    },
    {
      id: 'hi5',
      prompt: 'बेटी के सेव नंबर से साधारण संदेश: "शाम को लौटते समय धनिया ले आना।"',
      isScam: false,
      explain: 'ठीक लग रहा है: कोई पैसे या गोपनीय कोड नहीं मांगा गया।',
    },
  ],
  ta: [
    {
      id: 'ta1',
      prompt: 'SMS: "இன்று இரவு 9:30 மணிக்கு மின்சாரம் துண்டிக்கப்படும். உடனே இந்த எண்ணுக்கு அழைக்கவும்."',
      isScam: true,
      explain: 'மோசடி: மின்வாரியம் தனிப்பட்ட எண்ணில் இருந்து உடனடி துண்டிப்பு மிரட்டல் அனுப்பாது.',
    },
    {
      id: 'ta2',
      prompt: 'அண்டை வீட்டார் செய்தி: "மாலை 5 மணிக்கு தேநீருக்கு வருகிறீர்களா?"',
      isScam: false,
      explain: 'சரியானது போல் உள்ளது: பணம், ஓடிபி அல்லது அச்சுறுத்தல் இல்லை.',
    },
    {
      id: 'ta3',
      prompt: 'வீடியோ அழைப்பில் "டிஜிட்டல் அரெஸ்ட்" என்று கூறி பணம் அனுப்பச் சொல்வது.',
      isScam: true,
      explain: 'மோசடி: காவல்துறை வீடியோ அழைப்பில் பணம் கேட்காது.',
    },
    {
      id: 'ta4',
      prompt: 'செய்தி: "http://sbi-kyc-update.xyz இணைப்பைத் திறந்து ஓடிபி உள்ளிடவும்."',
      isScam: true,
      explain: 'மோசடி: போலி இணையதள இணைப்பும் ஓடிபி கோரிக்கையும்.',
    },
    {
      id: 'ta5',
      prompt: 'மகளின் தெரிந்த எண்ணிலிருந்து: "மாலை வரும்போது கொத்தமல்லி வாங்கி வாருங்கள்."',
      isScam: false,
      explain: 'சரியானது போல் உள்ளது: சாதாரண குடும்பச் செய்தி.',
    },
  ],
}
