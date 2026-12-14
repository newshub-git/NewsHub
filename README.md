# NewsHub — Android + Website News Aggregator (starter)

This project displays headlines from configured public RSS feeds. It shows headline, publisher, published time and a link to the publisher's original article. It does **not** copy full articles.

## Architecture
- `server/`: Node.js + Express RSS aggregator. Fetches feeds, normalizes items, removes duplicates and caches results.
- `client/`: React + Vite responsive PWA. The same frontend can be packaged as an Android app with Capacitor.
- Free-first: public RSS feeds; no paid news API key is required for the included starter feeds.

## Requirements
- Node.js 20+
- Android Studio (only if you want to build the Android APK)
- For Android packaging: Java / Android SDK installed by Android Studio

## 1. Run the API
```bash
cd server
npm install
npm run dev
```
API runs at `http://localhost:4000`. Test: `http://localhost:4000/api/news`

## 2. Run the website
Open another terminal:
```bash
cd client
npm install
npm run dev
```
Open the Vite URL printed in the terminal (usually `http://localhost:5173`).

The frontend uses `VITE_API_URL` from `client/.env`. For local development it defaults to `http://localhost:4000`.

## 3. Build the website
```bash
cd client
npm run build
```
Upload `client/dist` to a static host (for example Cloudflare Pages or Netlify). Deploy the API separately (for example Render or another Node host), then set `VITE_API_URL` to the deployed API URL and rebuild.

## 4. Build Android app
First deploy the API and set `VITE_API_URL` in `client/.env` to its public HTTPS URL. Then:
```bash
cd client
npm run build
npx cap add android
npx cap sync android
npx cap open android
```
In Android Studio choose **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
For a local emulator, `localhost` inside Android is not your PC. Use your PC's LAN IP for testing, or deploy the API and use its HTTPS URL.

## Add / remove RSS sources
Edit `server/feeds.json`. Each feed has `name`, `url`, `category`, and `country`.
Only add feeds whose RSS use is permitted by the publisher's terms. RSS availability and terms can change. The app shows source attribution and links users to the original publisher.

## Important limitations
- "All news websites" cannot be guaranteed: there is no universal free feed covering every publisher.
- Some publishers block server requests, change RSS URLs, restrict reuse, or provide incomplete metadata. Remove failing feeds or replace them with permitted feeds.
- Breaking-news labels are based on recency, not editorial verification. This starter labels items published within the last 60 minutes as "NEW"; it does not independently verify a breaking event.
- Refresh runs every 5 minutes while the page is open. Hosting providers may sleep or limit free backend services.
- Before public/commercial launch, review each publisher's RSS terms, branding requirements, copyright rules, privacy policy and hosting/API limits.
