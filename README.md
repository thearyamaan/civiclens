# CivicLens

Report a street problem with a photo, find out whose job it is, and have the last word on whether it's really fixed.

**This is a hackathon demo. It is not connected to any government department.** It writes a complaint for you, but you send it yourself.

## What it does

- **Report.** Take a photo, blur faces and number plates, and drop a pin. AI suggests what the problem is, how bad it is and whose job it is. You can change any of it with a tap.
- **No duplicates.** If someone has already reported the same thing within 100 metres, you can add your photo and vote to theirs.
- **A ready-made complaint** in English and Hindi, with a map link and the official website or helpline for Delhi and Bengaluru.
- **Is it really fixed?** An authority needs a photo of the repair to mark something fixed. Only the people who reported or joined it can confirm it, or reopen it.
- **A scoreboard** showing what each department has fixed, and how often people kept the AI's answer.
- **English and Hindi**, on phones and computers, by touch, mouse or keyboard.

## How it works

| Part | What it uses |
|---|---|
| App | React and Vite |
| Reports, accounts, photos | Firebase Firestore and Authentication, on the free plan |
| AI | Gemini through Firebase AI Logic, protected by App Check. There is no AI key in the app |
| Map | MapLibre GL with [OpenFreeMap](https://openfreemap.org) tiles. No key, no billing |
| Place search | [Nominatim](https://nominatim.org) by OpenStreetMap |

- `src/ai.js` holds everything about the AI: the model, the time limits, the instructions and the keyword backup. It asks `gemini-3.5-flash-lite` for up to 10 seconds, then once more for 8, then sorts by keywords.
- `src/data.js` holds every read and write to Firebase. `firestore.rules` decides what is allowed.
- `src/text/en.js` and `src/text/hi.js` hold every word the app shows.
- `src/places.js` holds the offices for each city, and the place search.
- Each report keeps a small photo. Full photos and the history of changes are saved under it, because Firestore allows 1 MB per document.

## Running it

You need Node 22 or newer.

```bash
npm install
cp .env.example .env   # then add the reCAPTCHA site key
npm run dev
```

Without the site key everything works except the AI, and reports are sorted by keywords. `npm run dev` uses the live database.

To try things safely, use the Firebase emulators. They need Java 25 or newer, and never touch the live database.

```bash
npm run emulators   # in one terminal
npm run dev:test    # in another
```

| Command | What it does |
|---|---|
| `npm run lint` | Looks for mistakes in the code |
| `npm run build` | Builds the site into `dist` |
| `npm run test:rules` | Tests the security rules in the emulator |

### Making someone an authority

Everyone registers as a citizen. In the Firebase console, open Firestore, then `users`, then the person's ID, and change `role` to `authority`.

## Its limits

- The AI can be wrong. That is why people check its answer before sending.
- On the free plan, Google may use the photos and words sent to Gemini to improve its products. The app says so before you send.
- The blur is only as good as the person using it. Nothing checks that every face is hidden.
- Accounts aren't checked against real people, so someone could make a second account to vote or answer twice.
- "People kept the AI's answer" relies on what each person's browser sends.
- Free services can be slow or stop: OpenFreeMap makes no promises about uptime. If the map fails, the list still works.
- Place search follows the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/): it runs only when you press Search, at most once a second in each browser, and remembers answers. The policy's limit is for the whole app, so a busy site would need its own search server.
- Official websites and phone numbers were checked in December 2026 and can change.

## Credits

Maps and place data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, under the ODbL. Tiles by [OpenFreeMap](https://openfreemap.org), from [OpenMapTiles](https://openmaptiles.org). Fonts: Familjen Grotesk and Anek Devanagari, under the SIL Open Font License.
