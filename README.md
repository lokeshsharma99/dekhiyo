# Dekhiyo — Hindi-first Stremio catalog addon

Hindi equivalent of Seetiyo (Tamil-first). Catalog + meta only — **no streams, no scraping**. Data from TMDB API v3. Titles use IMDb `tt` ids wherever TMDB provides them (`external_ids`), so stream addons you already have (Torrentio, MediaFusion, etc.) can resolve streams from Dekhiyo titles.

## Features
- Catalogs: Hindi Latest, Upcoming, Trending, Popular, Top Rated (`with_original_language=hi`), Hindi Classics (pre-2000, top rated), Hindi Kids, Hindi Dubbed, plus genre rows — Action, Comedy, Drama, Romance, Thriller, Family, Crime, Horror. Movies and series where sensible.
- **Automatic Hindi dub detection** with a `[Hindi Dubbed]` tag in descriptions and full score detail on the meta page.
- Search in English **and** Devanagari — the query goes to TMDB as-is; results are ranked Hindi-original first, Hindi-dubbed second, everything else after.
- `/configure` page: choose, rename and reorder rows, with a live preview. Settings travel as base64url JSON inside the install URL path — no database, no accounts, no edit codes.
- Meta: poster, backdrop, year, rating, genres, top-billed cast, YouTube trailer (from TMDB videos), release date, overview (Hindi overview preferred when TMDB has one, else English).
- In-memory cache, TTL 6 hours (configurable via `CACHE_TTL_MS`), for catalog pools, details and dub scores.

## Hindi dub detection — method and limits
For a non-Hindi-original title, Dekhiyo fetches one TMDB detail call with `translations, alternative_titles, spoken_languages, release_dates` appended and scores the signals:

| Signal | Points |
|---|---|
| Hindi translation present | +40 |
| Hindi alternative title (IN title, or a title in Devanagari) | +25 |
| Hindi overview present | +20 |
| Hindi in spoken languages | +10 |
| India (IN) release info present | +5 |

**Threshold: score ≥ 50 = "Hindi Dubbed"** (`DUB_THRESHOLD` env can change it). Translation + overview = 60 ✓, translation + alt title = 65 ✓, IN release alone = 5 ✗.

**Limits (honest):** this is a heuristic. TMDB having a Hindi translation/overview does not guarantee a Hindi audio track exists on any streaming source, and a real dub can be missed if TMDB has no Hindi metadata for it. Dub checks are bounded to the trending + popular pools (first 40 candidates per catalog build) and search results (first 20), and results are cached for 6h.

## Run locally
```bash
npm install
cp .env.example .env   # set TMDB_API_KEY to your own TMDB v3 key
npm start              # http://localhost:7000  (PORT env to change)
npm test               # unit tests (node:test, mocked TMDB)
npm run smoke          # boots server with mocked TMDB, checks manifest/catalog/configure
```
Without a key the server still boots and serves `/manifest.json` and `/configure`; catalogs return an empty list and log `TMDB_API_KEY not configured` — no crash.
For a quick offline demo: `TMDB_MOCK=1 npm start` uses the built-in mock TMDB data.

## Install into Stremio
1. Start/deploy Dekhiyo, open `https://<your-host>/configure`, arrange rows, copy the generated manifest URL.
2. Stremio → Addons → paste the URL into "Add addon".
URL pattern: `https://<your-host>/<base64-config>/manifest.json` (or plain `/manifest.json` for the default rows).

## Deploy notes
- **Vercel (serverless):** add an `api/index.js` that does `module.exports = require('../src/server').createApp({ tmdb: new (require('../src/tmdb').TmdbClient)({ apiKey: process.env.TMDB_API_KEY }) })` and route all paths to it in `vercel.json`. Note the in-memory cache becomes per-instance/short-lived on serverless — acceptable, just more TMDB calls.
- **Small VPS / home PC:** `npm install --omit=dev`, set `.env`, run under pm2 or systemd (`npm start`), reverse-proxy HTTPS (Caddy/nginx) in front, since Stremio clients prefer https addon URLs.

## Not yet
- No per-user accounts or server-side config storage (config lives in the URL by design).
- Dub detection is heuristic (see limits above); no audio-track verification.
- No streams — by design, same as Seetiyo.
- Kids filtering: movies use TMDB IN certification `≤ U`; series fall back to the Family genre + `include_adult=false`, which is coarser.
- Search dub-checking is bounded to the first 20 results.

## License
MIT-style personal/open code.
