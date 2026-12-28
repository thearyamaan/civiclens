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

## How good is the AI?

We tested `gemini-3.5-flash-lite` twice on 28 December 2026, with 10 photos each time, through the app's own code. The AI saw only the photo, with no words to help it. We wrote down the right answers before each test, ran each photo once, and swapped nothing afterwards.

| Test | Photos | Right |
|---|---|---|
| First instructions | 1 from the project's owner, 9 from Wikimedia Commons | **6 of 10** |
| New instructions | 10 new ones, all from Wikimedia Commons | **10 of 10** |

After the first test we wrote a clear definition of each category into the AI's instructions, because our own wording had caused two of the mistakes. We fixed the new instructions before choosing the new photos, and haven't changed them since.

Ten photos is a small test, and the two sets are different, so don't expect 10 out of 10 every time. We only scored the category, not how bad the AI said it was or whose job it is.

### Second test, new instructions

Every answer came on the first try, in 3.4 to 6.0 seconds.

| Photo | Right answer | AI said | Correct? | Time | Photo by |
|---|---|---|---|---|---|
| Dry pothole | Pothole | Pothole | Yes | 4.6 s | [Dan crxs](https://commons.wikimedia.org/wiki/File:Bache_mediano.jpg), CC BY 4.0 |
| Pothole full of water (hard) | Pothole | Pothole | Yes | 3.5 s | [Duke Makangila](https://commons.wikimedia.org/wiki/File:Bad_Roads.jpg), CC BY-SA 4.0 |
| Water shooting out of a pavement | Water leak | Water leak | Yes | 4.7 s | [Bart Everson](https://commons.wikimedia.org/wiki/File:Spurting_Sidewalk_-_New_Orleans,_October_2022.jpg), CC BY 4.0 |
| Water seeping up through a road (hard) | Water leak | Water leak | Yes | 4.8 s | [Thomas Booker (CoderThomasB)](https://commons.wikimedia.org/wiki/File:A_photo_of_a_water_leak_on_Camberwell_Place_2022-10-08_3.jpg), CC BY-SA 4.0 |
| Open sewer, full of rubbish (hard) | Sewage | Sewage | Yes | 3.6 s | [Echlin](https://commons.wikimedia.org/wiki/File:Kibera_may_15.jpg), CC BY-SA 4.0 |
| Rubbish along a road | Garbage | Garbage | Yes | 4.5 s | [Jay.Jarosz](https://commons.wikimedia.org/wiki/File:Litter_on_farmland.jpg), CC BY-SA 4.0 |
| Flooded road, no hole or leak to see (hard) | Something else | Something else | Yes | 3.7 s | [U. S. Fish and Wildlife Service - Northeast Region](https://commons.wikimedia.org/wiki/File:Flooded_road_at_Great_Swamp_(6097159338).jpg), Public domain |
| Fallen streetlight | Streetlight | Streetlight | Yes | 4.5 s | [Famartin](https://commons.wikimedia.org/wiki/File:2026-11-29_14_20_12_A_fallen_street_light_along_Barbara_Lane_in_the_Mountainview_section_of_Ewing_Township,_Mercer_County,_New_Jersey.jpg), CC BY-SA 4.0 |
| Cracked road | Road damage | Road damage | Yes | 6.0 s | [Marek Ślusarczyk (Tupungato)](https://commons.wikimedia.org/wiki/File:002_Damaged_road_surface_background_-_cracked_asphalt_blacktop_in_Spain.jpg), CC BY 3.0 |
| Uprooted tree | Dangerous tree | Dangerous tree | Yes | 3.4 s | [Biswarup Ganguly](https://commons.wikimedia.org/wiki/File:Fallen_Bodhi_Tree_-_2018-04-17_Norwester_Aftermath_-_Padmapukur_Water_Treatment_Plant_Road_-_Howrah_20180418081324.jpg), CC BY-SA 4.0 |

### First test, first instructions

Every answer came on the first try, in 3.4 to 7.7 seconds.

The owner's photo: 0 of 1 right.

| Photo | Right answer | AI said | Correct? | Time |
|---|---|---|---|---|
| Foam on a paved area | Something else | Sewage | **No** | 4.1 s |

Photos from Wikimedia Commons: 6 of 9 right.

| Photo | Right answer | AI said | Correct? | Time | Photo by |
|---|---|---|---|---|---|
| Rubbish by a road | Garbage | Garbage | Yes | 7.7 s | [Surya Prakash.S.A.](https://commons.wikimedia.org/wiki/File:Garbage_on_a_roadside.JPG), CC BY-SA 3.0 |
| Open sewer, rubbish all around (hard) | Sewage | Garbage | **No** | 7.7 s | [SuSanA Secretariat](https://commons.wikimedia.org/wiki/File:Open_sewer_system_(5933160345).jpg), CC BY 2.0 |
| Dry potholes | Pothole | Pothole | Yes | 7.2 s | [Sbb1413](https://commons.wikimedia.org/wiki/File:Potholes_(1_November_2026).jpg), CC BY-SA 3.0 |
| Potholes full of water (hard) | Pothole | Something else | **No** | 3.9 s | [KEmel49](https://commons.wikimedia.org/wiki/File:Potholes_on_road.jpg), CC BY-SA 4.0 |
| Overflowing bin | Garbage | Garbage | Yes | 4.2 s | [Acabashi](https://commons.wikimedia.org/wiki/File:Rubbish_bin_overflowing_Mount_Pleasant_Road_Tottenham,_London,_England_01.jpg), CC BY-SA 4.0 |
| Broken streetlight | Streetlight | Streetlight | Yes | 3.6 s | [Joxemai](https://commons.wikimedia.org/wiki/File:Damaged_light_donostia.JPG), CC BY-SA 4.0 |
| Burst water main, street under water (hard) | Water leak | Something else | **No** | 4.4 s | [Nickw25](https://commons.wikimedia.org/wiki/File:Burst_Water_Main_in_Melbourne_July_2019.jpg), CC BY-SA 4.0 |
| Cracked road | Road damage | Road damage | Yes | 5.5 s | [Klaftan](https://commons.wikimedia.org/wiki/File:Nassfeld_-_Richtung_Tr%C3%B6polach.jpg), CC BY-SA 4.0 |
| Fallen tree | Dangerous tree | Dangerous tree | Yes | 3.4 s | [Rakesh from Bangalore](https://commons.wikimedia.org/wiki/File:A_Fallen_Tree_in_Kulupwadi_Rd,_Borivali_(35520292).jpg), CC BY-SA 2.0 |

It got all three hard ones wrong. Two of them look like flooded roads, and our first instructions told it to call those "Something else".

The Commons photos in both tests were made smaller. The pothole full of water in the second test was also cropped, to leave out cars with number plates.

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

Headline photos, from Wikimedia Commons, both CC0: [Otro bache](https://commons.wikimedia.org/wiki/File:Otro_bache.jpg) and [Small waste dump](https://commons.wikimedia.org/wiki/File:Small_waste_dump.JPG), cropped.
