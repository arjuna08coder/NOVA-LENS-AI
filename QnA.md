# Project Brief

## Original Request

Build the frontend for Nova AI Lens, a senior-friendly mobile-first AI reality-checker app designed for elderly smartphone users in India to check photos, videos, and voice notes for AI fakes or scams.

Core design & hackathon goal:
- Optimize for low cognitive load, high trust, and a live 60-second hackathon demo.
- Use a calm, high-contrast senior-friendly theme (light surface, dark ink, >=4.5:1 body contrast, >=3:1 large labels, zero neon gradients, zero technical charts or probability bars).
- Support language switching between English (EN), Tamil (தமிழ்), and Hindi (हिन्दी) with proper Indic script rendering and no text clipping.

Stack:
- React Native (Expo) with TypeScript (or responsive mobile-framed React/Next.js PWA fallback if native builds fail).
- Clean API client typed to a single backend contract:
  {
    "verdict": "REAL" | "CAUTION" | "LIKELY_AI",
    "clues": [string, string],
    "spokenText": string,
    "audioUrl"?: string,
    "shareSummary": string,
    "uncertaintyNote": string
  }

Exact screens (keep navigation minimal—no feed, no tabs, no settings drawer):
1. Home (Check Screen):
   - Compact header with "Nova AI Lens" title, language selector (EN | தமிழ் | हिन्दी), and a small modal trigger to set/edit the Trusted Family contact (name + WhatsApp number).
   - Two full-width stacked primary action buttons (min 72px height, >=16px gap): "Check Photo or Video" and "Check Voice Note".
   - File/media picker integration + clean drag/tap fallback for desktop demoing.
2. Analyzing Screen:
   - High-contrast status view with one localized step label (e.g., checking voice patterns / visual cues), elapsed timer, and a single "Cancel" button.
3. Verdict Screen:
   - Traffic-light verdict banner combining color + distinct icon + short label:
     - Green: "Looks Real"
     - Amber: "Be Careful"
     - Red: "Likely AI"
   - Exactly two plain-language clue cards (1 short sentence each; no spectrograms or percentages).
   - Short uncertainty disclaimer line beneath the verdict.
   - Big "Listen" button with play/stop/loading states (uses audioUrl if returned, otherwise falls back to browser/device TTS in the chosen language).
   - Big "Ask Family" button that opens WhatsApp via https://wa.me/<phone>?text=... (with Web Share API / copy-summary fallback) pre-filled with the verdict, two clues, and a note to check the original message.
   - "Check Another" button to return to Home.

Resilience & polish:
- Include a hidden or corner "Demo Presets" drawer (toggleable for judges) with 3 sample payloads (Real, Caution, Likely AI) and a simulated network-timeout/offline fallback banner so stage Wi-Fi never ruins the demo.
- Ensure keyboard/screen-reader accessibility labels on every button and verdict card.

Also settled in the conversation:
Build as a React/Next.js responsive mobile web app (PWA) centered in a mobile frame on desktop, since native mobile builds are not available in NOVA. Implement strict senior-friendly accessibility: WCAG AA contrast (4.5:1 body, 3:1 large text), system sans-serif font, 72px minimum touch targets, calm light surface/dark ink theme, zero neon gradients. Support English, Tamil (தமிழ்), and Hindi (हिन्दी) with a robust i18n setup, proper Indic script rendering, and no text clipping. Implement a typed API client matching the exact backend contract. Screens: 1) Home/Check with two full-width stacked primary buttons (Check Photo/Video, Check Voice Note), language selector, Trusted Family contact modal (name + WhatsApp number), and file/media picker. 2) Analysis/Result displaying verdict (REAL/CAUTION/LIKELY_AI), spokenText, audioUrl playback, clues, uncertaintyNote, and shareSummary. 3) Family Alert for one-tap WhatsApp sharing to the trusted contact. 4) History list of past checks. Minimal navigation, no tabs, no feed, no drawer. Include a hackathon demo mode with mock API responses so it works instantly without a backend.

## Discovery Q&A

**Q1: How should the History list work for Nova AI Lens?**

A: Sync checks across the user's devices with accounts

**Q2: What should happen to photos, videos, and voice notes after a check?**

A: Retain the media and result for later review

**Q3: What content and brand assets are ready for the app?**

A: No logo or approved translations yet—use a high-contrast text-only 'Nova AI Lens' mark with English UI copy plus placeholder Tamil/Hindi strings, and keep verdict labels strictly to Looks Real, Be Careful, and Likely AI.

**Q4: For text messages, Nova can connect Twilio so it works for real. Nothing is connected yet. Nova builds it on demo data either way, and connecting later switches it over with no rebuild. What would you like?**

A: Build on demo data, I'll connect Twilio later

**Q5: How should users sign in to accounts for cross-device History sync?**

A: Email one-time sign-in link

**Q6: Which account and admin structure does the app need?**

A: One role for all users; no admin area

## What You Are Getting

- Site type: Responsive mobile web app (PWA) for Nova AI Lens, centered in a mobile frame on desktop.
- Pages: Email sign-in, Home/check, Analysis and verdict, Family alert, History
- Features: Check photos, videos, and voice notes using the typed verdict API contract., Retain media and results for review and sync History across devices for signed-in users., Email one-time sign-in links; one user role and no admin area., English, Tamil, and Hindi language selection., Trusted Family contact, WhatsApp sharing, and verdict read-aloud., Demo presets for Real, Caution, and Likely AI, with…
- Integrations: Twilio messaging uses demo data initially; connect later.
- Language: English UI copy with placeholder Tamil and Hindi strings; language selection for English, Tamil, and Hindi.
- Look: Calm, high-contrast light surfaces and dark text, system sans-serif, text-only branding, and no neon gradients or technical charts.
- Experience: Visitors choose a photo, video, or voice note to check, see a clear analysis status, then review a verdict with two plain-language clues. They can listen to the result, share it with family, check another item, or review saved checks in History.

## Nova Will Decide

- Use a text-only Nova AI Lens mark; English UI copy with placeholder Tamil and Hindi strings.
- Use demo data for Twilio messaging initially; it can be connected later.
- Use mock responses and an offline fallback for the demo.
- The framework, hosting and database: Nova chooses and runs these

## Correction From The User

Nova's restatement above was shown to the user before the build choice, and this is what they corrected. It was written AFTER reading the brief, so where it disagrees with anything above — including the assumptions — **this is what the user meant, and this is what to build**:

- 1. Open directly to Home/Check in guest/demo mode; make email one-time sign-in optional for History sync so a login screen never blocks a live demo. 2. Keep media/History retention opt-in and local-first for the MVP, and include a clear "Delete check" action on History items. 3. Keep the verdict view strictly to the traffic-light banner ("Looks Real", "Be Careful", "Likely AI"), 2 plain-language clues, uncertaintyNote, Listen (audioUrl with browser/device TTS fallback), Ask Family (WhatsApp wa.me / Web Share fallback), and Check Another—no confidence scores, charts, or extra marketing sections. 4. Keep navigation minimal (no tabs, feed, or drawer), lock EN / தமிழ் / हिन्दी to the exact verdict labels, and isolate placeholder Tamil/Hindi strings in a single i18n file for easy review. 5. Label Twilio strictly as an optional/stubbed SMS connector rather than live backend messaging.
