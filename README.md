# Hot Seat Quiz Night

This is a studio-style quiz game in the "millionaire" format, for family nights, classrooms and parties. It's built with **Next.js 16 (App Router) + Tailwind CSS 4 + lucide-react**. There are no other runtime dependencies.

## Features
- **Host dashboard.** Create a room in one click, copy the invite link or send it with `mailto:`, and set up the game.
- **Mode A: Multiplayer + Fastest Finger First (FFF).** Guests join from their phones with a name, city and an optional selfie. The selfie is shrunk to about 8 KB of base64. FFF is 3 rapid ordering questions. Each phone times its own answers to the millisecond, so device clocks don't matter. The host sees a live board, and the fastest player with all orders correct is crowned. The hot-seat contestant can lock answers from their phone, and the host reveals them.
- **Mode B: In-person Hot Seat** (`/hotseat`). This mode skips FFF and runs on one screen. The host types the name, takes an optional photo, reads the question aloud and locks the answer with the A/B/C/D buttons.
- **Question engine.** There are 97 curated questions across 5 difficulty tiers (Class 5 to Class 10) in Science, History, Geography, Civics and Pop Culture. There are also 50 local trivia questions for Varanasi, Muzaffarnagar, Chandigarh, Delhi, Jaipur and Mumbai, which are added at levels 2, 5, 8 and so on. There are 14 FFF ordering questions. Hosts can upload their own JSON questions (a template can be downloaded).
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

## Real-time sync (zero config)
Rooms are synced by polling a small API route (`/api/room/[code]`) about once a second.
- **No configuration:** state is kept in server memory. This works for `npm run dev`, a single `next start` server on your LAN, and small demos.
- **Reliable on Vercel:** add **Upstash Redis** (free tier, Vercel Marketplace). It sets `KV_REST_API_URL` / `KV_REST_API_TOKEN`, and the app switches to Redis automatically over its REST API, with no SDK. Serverless instances don't share memory, so production multiplayer on Vercel needs this.
- Hot Seat mode runs entirely in the browser (localStorage) and never needs the network.

Each writer has its own key (the host owns the game state, and each guest owns their own player and answer fields), so guests can't overwrite each other. Correct answers are removed from the state before it is sent to guests.

## Custom questions JSON
```json
[{ "q": "Which is the national bird of India?", "options": ["Sparrow","Peacock","Parrot","Crow"], "answer": "B", "tier": 1, "category": "General", "fact": "optional" }]
```
`answer` can be 0–3 or A–D. `tier` is 1 (easy) to 5 (Class 10).

---
This is an original fan-made game and isn't affiliated with any TV show. The cheque is a souvenir, not legal tender.
