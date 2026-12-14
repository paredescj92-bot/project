# Project memory

## Product intent & audience

- **EngiMate** — study platform for engineering students; tagline: "Study smarter. Engineer better." Developed by **Team UNI**.
- Four study tools: Unit Converter (8 unit families), Reviewer Creator (multi-section builders), Flashcard Maker (deck builder + flip-card study mode tracking reviews), AI Study Assistant.
- Supporting pages: landing, login/registration/password recovery, dashboard, Saved Materials, Profile, Settings.

## Brand personality & voice

- Premium, cinematic, futuristic engineering-tech; sophisticated and professional — explicitly **not** a gaming look.
- Loki-inspired emerald/antique-gold palette with dark cinematic atmosphere; original identity, no franchise assets.
- Usability and readability explicitly prioritized over decorative effects.
- Avoid: excessive neon, heavy animation, cartoon illustration, over-decoration, all-green/all-gold saturation.

## Visual design & UX direction

- Tokens: Obsidian Black `#080B0A`, Charcoal `#111715`, Dark Titanium `#252B2A`; Emerald `#16A36A`, Deep Emerald `#064E3B` (primary); Antique Gold `#C6A45C` (secondary accents, borders, premium details); Soft Ivory `#F1F0E8`, Muted Gray `#9CA8A1` (text).
- Type pairing: **Marcellus + Outfit**.
- Patterns: glass panels, dark metallic cards, gold top-edge glow on section cards, emerald glow on focus/active, faint technical grid, refined hovers.
- Auth pages: premium split-screen on desktop (brand panel + glass auth panel with gold corner accents); stacked full-screen on mobile.
- **Dashboard = "Engineering Command Center"** (live Supabase data only): welcome banner, four metallic stat cards (gold reserved for highest-value stats), four tool cards with glowing borders, 7-day study-load chart, recent AI conversations, activity feed, decks grid.
- Design-system application is incremental: Reviewer Creator done ("Study tool · 01" intro label, gold divider, live section counter).
- Flashcard study mode: green progress bar for mastered cards, completion screen with "Restart shuffled"; recall controls labeled "Still learning" / "Mastered", "Shuffle again" during sessions.
- Requirements: responsive, good contrast, accessible inputs/buttons, consistent spacing/components.

## Decisions, constraints & rationale

- Framework: Vite + React with Tailwind, lucide-react icons, `@/` path alias (per `.bolt/prompt`).
- Routing unified on **react-router**; avoid `nav` as a variable name. Fixed duplicate `AuthProvider` nesting in App.tsx.
- **AI assistant uses Google Gemini** (edge function `supabase/functions/ai-study-assistant/index.ts`). Model **`gemini-3.5-flash-lite`** with **`gemini-flash-latest`** alias fallback. Key via `x-goog-api-key` header; EngiMate system prompt as system instruction; history converted to Gemini format (`assistant`→`model`, last 20 messages); returns `{ reply }`. Missing key → "not configured" message; real errors surface verbatim. Requires `GEMINI_API_KEY` Supabase secret — **not yet added**; function returns 503 until set. Key never reaches the browser.
- **Plain-text AI replies (done)**: system prompt forces clean plain text — no Markdown/LaTeX symbols (`*`, `###`, `---`, backticks, `$`). Headings via ALL CAPS/colon labels; numbered/dashed lists; Unicode math (ΔU = Q - W, x², √). Only new replies affected; saved history keeps original formatting.
- AI chat persistence: message-level auto-save; "History" lists/reloads sessions; continuing a loaded session updates the same conversation; manual "Save" pins to Saved Materials.
- Supabase auth (email/password) with per-user row privacy; profile setup on new accounts.
- Password recovery page rendered unguarded (reset link signs the user in).
- Flashcard "reviewed" count increments only on card advance — intentional.
- **Flashcard Maker upgrade (done)**: Fisher-Yates shuffle on entering study mode + "Shuffle again" (reshuffles remaining cards); active recall controls — "Still learning" reinserts card two positions later in the round, "Mastered" marks done and drives session progress bar; completion screen with "Restart shuffled". Colors, layout, navigation kept intact.
- **Create from Saved Notes (done)**: picker offers saved notes *and* reviewers (rich reviewer content chosen as better AI material); sends content to ai-study-assistant edge function, which has a new flashcard-generation mode returning structured JSON Q&A; generated cards go into the deck builder, fully editable/savable. Depends on Gemini key being active; free-tier limits apply.
- Edge-function bug fixes (same pass): repaired broken model-fallback path (undefined variable) and removed a stray pasted key value in a type annotation; function redeployed.
- Dashboard stats derive from actual Supabase data; gold reserved for highest-value statistics.
- Design-system passes are strictly visual-only; build verified after each pass. No fake/sample AI responses allowed.
- Build passes cleanly.

## Open questions & assumptions

- User must still add `GEMINI_API_KEY` secret in Supabase before chat and flashcard generation work; after adding, verify both. Free-tier quota can exhaust — quota errors surface in chat.
- Remaining design-system sweep: Unit Converter, Flashcard Maker, AI Study Assistant tool pages; user should confirm before it runs.
- Re-verify visual consistency when new pages are added (auth, dashboard, Reviewer Creator done so far).
- Confirm dashboard chart/activity logic matches how "study hours" and combined daily load should be weighted.
- Verify `gemini-3.5-flash-lite` model name remains current; `gemini-flash-latest` alias is the safety net.
- Confirm user is satisfied with the new flashcard recall flow ("Still learning" reinsertion offset of 2 cards) and that the note/reviewer picker granularity is right.