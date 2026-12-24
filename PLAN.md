# Trust Signal — Project Plan

## Objective
Nova AI Lens — Check photos, videos, and voice notes for AI fakes.

## Design Aesthetic
**Theme:** Trust Signal
**Reasoning:** Built from the brand's own green-and-blue palette, treated as a high-contrast, light-trust utility for seniors: every element is a large, bordered pill that feels like a physical button, with calm, predictable motion.

## Color Palette
- Background: #43CD66
- Primary: #003399
- Accent: #112255
- Text: #112233
- Surface: #43CD66

## Typography
- Heading: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif
- Body: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif

## Design Direction
Decided once for this build. Every file carries the SAME answers below; none of them is re-decided per file.
- **Signature element:** Every major interactive surface — from home-screen action buttons to the verdict banner to history list items — shares the same 16px border-radius and a thick 2px #003399 outline, creating a unified 'tactile pill' motif that aids target recognition for elderly users.
- **Type intent:** System sans-serif throughout. Display and body are the same family, differentiated by weight and size only: Bold 700 for headlines and verdicts (min 24px), Medium 500 for buttons and clues (18px), Regular 400 for disclaimers (16px). Line-height 1.6 for body to aid readability. No all-caps.
- **Density:** Measured — 72px minimum touch targets with 16–24px gaps. One primary action per view. Content is centered in a max-w-md mobile frame with generous breathing room to prevent mis-taps.
- **Layout posture:** A single centered mobile column (max-w-md) framed inside a subtle desktop shadow. All content stacks vertically. No side-by-side columns, no complex grids. The eye lands first on the largest action button.
- **Motion budget:** Level 2 — component animation. Gentle, reassuring fades and slides (opacity 0→1, translateY 8px→0, 250ms ease-out) for page transitions and modal entrances to prevent disorientation; primary buttons scale to 0.98 on active press for tactile feedback. No scroll-triggered reveals, no parallax, no continuous motion that could cause distraction or vestibular issues. Reduced motion: all transitions become instantaneous.
- **Do not default into:** The tech-attractor dark mode with neon accents and glassmorphism, and the default generic AI SaaS look of purple gradients, confidence charts, and fine-print disclaimers.

## Kit Components
Already installed and compiled. In the named section, import each from the path shown (relative to the importing file) and render it as its usage line shows, with this site's copy and images in its props and children, and colour it as its Colours line says. Do NOT rewrite, copy or re-implement these files, and never list them in the build order. Keep real headings and text in the DOM.
- `aurora.aceternity-aurora-background` -> section **HomeCheck** in `src/pages/HomeCheckPage.tsx`: `import { AuroraBackground } from` `src/registry/kit/aceternity-aurora-background/components/ui/aurora-background.tsx`
  - Use: `<AuroraBackground>Your content here</AuroraBackground>`
  - Colours: Its colours already follow this site's palette: pass no hex or rgb colour props; to tint one, pass a theme class (`bg-primary`, `text-foreground`...) in className.
  - Props: showRadialGradient?: boolean = true
  - It paints its own background (the site's muted) over the section: write the text inside it in colours that read on muted, or pass className="bg-transparent" to keep the section's colour.
  - Why: Soft pale aurora is calm and airy for light trust.
- `card.cultui-organic-card` -> section **Verdict** in `src/pages/VerdictPage.tsx`: `import { OrganicCard } from` `src/registry/kit/cultui-organic-card/registry/default/ui/organic-card.tsx`
  - Use: `<OrganicCard className="max-w-[617px]" href="/" >{/* children */}</OrganicCard>`
  - Colours: Its colours already follow this site's palette: pass no hex or rgb colour props; to tint one, pass a theme class (`bg-primary`, `text-foreground`...) in className.
  - Props: backgroundColor?: string = "hsl(var(--card))"
  - Why: Composable card frames verdict content cleanly and calmly.

## File Structure
**Pages:**
- src/App.tsx
- src/pages/HomeCheckPage.tsx
- src/pages/AnalyzePage.tsx
- src/pages/VerdictPage.tsx
- src/pages/FamilyAlertPage.tsx
- src/pages/HistoryPage.tsx
- src/pages/LoginPage.tsx

**Shared Components:**
- src/components/Layout.tsx
- src/components/Header.tsx
- src/components/FamilyContactModal.tsx
- src/components/DemoPresetsDrawer.tsx

**Build Order:**
1. src/lib/i18n.ts
2. src/lib/api.ts
3. src/lib/localData.ts
4. src/context/AppContext.tsx
5. src/components/Layout.tsx
6. src/components/Header.tsx
7. src/components/FamilyContactModal.tsx
8. src/components/DemoPresetsDrawer.tsx
9. src/pages/LoginPage.tsx
10. src/pages/HistoryPage.tsx
11. src/pages/FamilyAlertPage.tsx
12. src/pages/VerdictPage.tsx
13. src/pages/AnalyzePage.tsx
14. src/pages/HomeCheckPage.tsx
15. src/App.tsx

## Routes
Every `<Link to>` and internal `<a href>` in this build must match one of these paths, and every path below must be declared as a `<Route>`.
- `/` → src/pages/HomeCheckPage.tsx
- `/analyze` → src/pages/AnalyzePage.tsx
- `/verdict` → src/pages/VerdictPage.tsx
- `/family-alert` → src/pages/FamilyAlertPage.tsx
- `/history` → src/pages/HistoryPage.tsx
- `/login` → src/pages/LoginPage.tsx

## Navigation
- History → `/history`
- Sign In → `/login`

## Roles
- user
A new signup receives **user**.
`user.role` is presentation only — the server enforces permissions. Role-aware UI is still required.

## Screen States
Every screen below must render these three distinctly. A failed request never fails silently.
- `src/pages/HistoryPage.tsx` — loading: A centered, large-text message: 'Loading your checks...' · empty: A calm message with an icon: 'No checks saved yet. Tap Check Photo or Voice Note on the home screen to start.' · error: A friendly message: 'Could not load your history. Please refresh and try again.'
- `src/pages/LoginPage.tsx` — loading: A disabled button state reading 'Sending link...' · empty: N/A · error: An inline message: 'Could not send sign-in link. Please check your email and try again.'

## Section Breakdown
- HomeCheck -> `src/pages/HomeCheckPage.tsx`
- Analyze -> `src/pages/AnalyzePage.tsx`
- Verdict -> `src/pages/VerdictPage.tsx`
- FamilyAlert -> `src/pages/FamilyAlertPage.tsx`
- History -> `src/pages/HistoryPage.tsx`
- Login -> `src/pages/LoginPage.tsx`

## Functional Requirements
- A visitor can open the app directly to the Home screen and tap 'Check Photo or Video' or 'Check Voice Note' to start a check without signing in.
- The Analyzing screen displays a localized step label, an elapsed timer, and a Cancel button that returns to Home.
- The Verdict screen renders the correct traffic-light banner (Looks Real / Be Careful / Likely AI) with exactly two plain-language clue cards, an uncertainty note, and functional Listen, Ask Family, and Check Another buttons.
- Tapping 'Ask Family' opens WhatsApp pre-filled with the verdict summary, clues, and a note, falling back to Web Share or copy-to-clipboard if WhatsApp is unavailable.
- The Listen button plays the returned audioUrl if present, otherwise triggers browser TTS in the selected language (EN / தமிழ் / हिन्दी).
- The hidden Demo Presets drawer (toggleable) injects mock Real, Caution, and Likely AI payloads instantly for hackathon judging, including a simulated offline banner.
- The History screen lists saved checks with a visible 'Delete check' action and handles an empty state gracefully; history is stored locally and never blocks the demo flow.
- All interactive elements meet WCAG AA contrast (4.5:1 body, 3:1 large) and have a minimum 72px touch target with clear focus and hover states.

## Animation Mandate
- **HomeCheck:** Compact header with text-only Nova AI Lens mark, language pill selector (EN | தமிழ் | हिन्दी), trusted-family modal trigger. Two full-width stacked 72px-high primary buttons with 16px gap. Hidden demo presets toggle in corner. KIT: `aurora.aceternity-aurora-background` is this section's hero background. It replaces any hero background this note describes; build everything else in the note around it.
- **Analyze:** High-contrast status view with one large localized step label, elapsed timer, and a single Cancel button centered below. No other distractions.
- **Verdict:** Traffic-light banner using locked green/amber/red with icon + exact label. Two plain-language clue cards below. Uncertainty disclaimer. Large Listen and Ask Family buttons stacked, then Check Another. No scores or charts. KIT: `card.cultui-organic-card` is this section's section. It replaces any section this note describes; build everything else in the note around it.
- **FamilyAlert:** Simple confirmation view showing the trusted contact name and a big button to open WhatsApp pre-filled with the shareSummary.
- **History:** Scrollable list of saved checks, each showing media type thumbnail hint, verdict label, date, and a clear Delete action. Empty state with illustration text.
- **Login:** Email input with large touch target, submit button for one-time sign-in link. Clear note that sign-in is optional and only needed to sync history.

## Call To Action
Check Photo or Video

## Domain Tag: safety