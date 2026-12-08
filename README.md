# Travel guides

Mobile-first personal trip guides (Russian) in one app, one page per trip:

- **Tokyo** (`/tokyo/`), 4–11 December 2026: map with live location, ~200 curated places,
  toilets / bins / smoking areas / konbini / exchange layers, a day plan, a budget tracker in yen,
  phrases and a private "home" invite link. Anonymous PostHog analytics with an opt-out.
- **Thailand** (`/thailand/`), 11 December 2026 – 22 January 2027: Bangkok, Pattaya, Hua Hin,
  Phuket, Phi Phi, Krabi, Koh Samui / Phangan and Chiang Mai. ~450 places, 7-Eleven / exchange /
  pharmacy / hospital layers, city overviews, an 18+ nightlife briefing, a budget tracker in baht.
  No analytics.

The start page (`/`) reopens the last trip; «Ещё» has a switcher between trips.

## Layout

```
index.html               start page
tokyo/index.html         Tokyo page      → src/tokyo/
thailand/index.html      Thailand page   → src/thailand/
src/shared/              map, opening hours, analytics, markdown, utils, styles, trip switcher
public/poi/<trip>/       utility map layers from OpenStreetMap
scripts/<trip>/          data scripts
research/                Thailand research sources
```

## Develop

```bash
npm install
npm run dev
```

## Tokyo: private invite link

The home address is **not** in the repository or the built site. Put it in `home.local.json`
(git-ignored), then generate a link to share with friends:

```bash
npm run link -- https://<user>.github.io/travel-guide/tokyo/
```

The data travels in the URL fragment (`#h=…`), which browsers never send to the server.
The app stores it in `localStorage` and removes it from the address bar.

## Thailand: data

Research lives in `research/` (one JSON per region, `practical.json`, `adult-guide.md`,
`types-ru.json` for Russian place types). Merge and check it into `src/thailand/data/`:

```bash
npm run data
```

The script drops places outside their city, bad opening-hours strings and duplicates, and lists
what it dropped.

## Update the map layers

```bash
uv run scripts/tokyo/fetch_poi.py
```

```bash
uv run scripts/thailand/fetch_poi.py
```

Data © OpenStreetMap contributors, map tiles by OpenFreeMap.
