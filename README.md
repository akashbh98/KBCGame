# Hot Seat Quiz Night

This is a studio-style quiz game in the "millionaire" format, for family nights, classrooms and parties. It's built with **Next.js 16 (App Router) + Tailwind CSS 4 + lucide-react**. There are no other runtime dependencies.

## Features
- **Host dashboard.** Create a room in one click, copy the invite link or send it with `mailto:`, and set up the game.
- **Mode A: Multiplayer + Fastest Finger First (FFF).** Guests join from their phones with a name, city and an optional selfie. The selfie is shrunk to about 8 KB of base64. FFF is 3 rapid ordering questions. Each phone times its own answers to the millisecond, so device clocks don't matter. The host sees a live board, and the fastest player with all orders correct is crowned. The hot-seat contestant can lock answers from their phone, and the host reveals them.
- **Mode B: In-person Hot Seat** (`/hotseat`). This mode skips FFF and runs on one screen. The host types the name, takes an optional photo, reads the question aloud and locks the answer with the A/B/C/D buttons.
- **Question engine.** There are about 1,480 curated questions across 5 difficulty tiers, from easy (Class 5) to KBC-style tough, in Science, History, Geography, Civics and Economy, Pop Culture, Sports, Mythology, Arts & Culture and General Knowledge. There are also 84 local trivia questions for 10 cities (Varanasi, Muzaffarnagar, Chandigarh, Delhi, Jaipur, Mumbai, Lucknow, Kolkata, Bengaluru, Hyderabad), which are added at levels 2, 5, 8 and so on. There are 18 FFF ordering questions.
- **A question bank that grows:**
  - *No repeats across games:* the host device remembers which questions it has already shown and picks fresh ones first. Settings shows how many are still unplayed, with a reset option.
  - *Friends suggest questions:* guests tap **Suggest a question** (in the lobby, after FFF, or after a game). The host approves or rejects each one. Approved questions join the host's pool and show "by <name>" when they come up. Suggestions are hidden from other guests and capped at 5 per friend and 30 per room.
  - *Host's own questions:* **Add a question** in Settings, **Upload custom JSON**, and **Export my questions** to back up the pool or move it to another device. You can also send the export to be merged into `src/data/` so everyone gets it.
- **Lifelines:** 50:50, Flip the Question (swaps in a question of the same difficulty, local for local), Double Dip (blocks the other lifelines for that question), and Ask the Room (30s, 45s or unlimited countdown, with an optional hint shown to everyone).
- **Timer:** Auto mode gives 30s early, 45s mid-game and no limit for the final third. The host can also set a strict 30s or 45s, or turn it off. It can be changed for each question. When time runs out the host can let the contestant walk away, count it as wrong, or add 15 seconds.
- **Rewards:** You can edit the 12- or 15-level ladder. Funny prizes are preset (chips, biscuits, Biopellets, a 100-Year Assurance Platform Subscription…), or you can load a ₹ cash ladder. You choose the safe havens.
- **Payouts:** A downloadable PNG or printable cheque with the winner's name, photo, date, reward and the host's signature, plus a UPI-style payment-success animation with a chime and confetti on all screens.
- **Face-cutout celebrations:** The contestant's photo appears with a crown and confetti at safe havens and on a win.
- **Sound:** Every sound is synthesized with the Web Audio API (no audio files): suspense loop, lock-in, correct, wrong buzzer, ticks, whoosh, fanfare and payment chime. There is a global mute.

## Run
```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build (type-checked)
npm run lint
```

## Real-time sync (zero config, free-tier friendly)
Rooms sync by polling a small API route (`/api/room/[code]`). Polling speeds up only when it matters:
phones check every 1s while a question is live, every 2–2.5s in the lobby or during FFF (FFF times are measured on the phone itself), and every 10s in a background tab.

- **No config:** state lives in server memory — perfect for `npm run dev` or a single `next start` server on your Wi-Fi.
- **Reliable on Vercel:** connect **Upstash for Redis** (Vercel → Storage, free plan). It sets `KV_REST_API_URL` / `KV_REST_API_TOKEN` and the app switches to Redis automatically (plain REST, no SDK). Serverless instances don't share memory, so do this for multiplayer on Vercel.
- **Cost:** each room is one Redis hash, so every poll is a single command and multi-step writes are single Lua scripts. A 1-hour game with 10 phones uses roughly 40K commands — about a dozen game nights inside Upstash's free 500K commands/month.
- Hot Seat mode runs entirely in the browser (localStorage) and never touches the network.

Each writer owns its own field (host → game state, each guest → their own player/answer field), so guests never overwrite each other. Correct answers are stripped from what guests receive.

## Question packs

`question-packs/` holds optional packs to upload from Settings → **Upload custom JSON**. `cricket.json` adds 303 cricket questions.

## Custom questions JSON
```json
[{ "q": "Which is the national bird of India?", "options": ["Sparrow","Peacock","Parrot","Crow"], "answer": "B", "tier": 1, "category": "General", "fact": "optional" }]
```
`answer` can be 0–3 or A–D. `tier` is 1 (easy) to 5 (Class 10).

---
This is an original fan-made game and isn't affiliated with any TV show. The cheque is a souvenir, not legal tender.
