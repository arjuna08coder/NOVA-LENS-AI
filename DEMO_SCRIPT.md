# Nova AI Lens — 60-Second Hackathon Demo Script

**Before starting:** Run `python backend/app.py` and `npm run dev` in two terminals. Open `http://localhost:5173` on a mobile-width viewport.

- **0:00–0:10 (Home & accessibility):** Show the hero landing banner (poster + actions never blocked). Toggle **A / A+** text size and switch language (`en` → `hi` → `ta` → `en`) in the menu. Mention the plain-language first-upload privacy notice.
- **0:10–0:22 (Scam message check):** Paste: `"URGENT: Digital arrest warrant! Share OTP and send money via UPI now."` Tap **Check message**. Show the red **Strong warning** verdict, **Scam risk: High**, plain clues, and honest rule: *"Do not send money or an OTP. Call the person on a number you already know."*
- **0:22–0:32 (Link check):** Go Home, paste `http://sbi-kyc-update.xyz/login`, tap **Check link**. Explain it never opens the link—pure rule-based detection (lookalike domain, `.xyz`, `http`).
- **0:32–0:44 (Voice / Warning card / Family Alert):** Tap **Read aloud** and **Save warning card** (PNG download in user's language). Tap **Alert family contact** → show prefilled WhatsApp / SMS / Call actions where the user always presses send.
- **0:44–0:53 (Real Dataset browser):** Open `/dataset` showing the live 50-sample `eval/` dataset filtered by language, media type, and label with inline audio playback (HTTP Range 206).
- **0:53–1:00 (Emergency Help & Practice):** Tap **I already sent money — Get help (1930)** to show India's cybercrime helpline (`1930`) and `cybercrime.gov.in`, then close on the 5-question offline **Spot-the-scam** quiz.
