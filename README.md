# Namma Civic Connect

Report a neighborhood issue, follow the repair and verify the result in **Bengaluru (Bangalore)** or **Kalaburagi (Gulbarga), Karnataka**.

**[Open Bengaluru](https://namma-civic-connect.vercel.app/?city=bengaluru)** · **[Open Kalaburagi](https://namma-civic-connect.vercel.app/?city=kalaburagi)** · **[Staff login](https://namma-civic-connect.vercel.app/staff)**

<p align="center">
  <a href="https://namma-civic-connect.vercel.app/?city=bengaluru"><img src="./public/bengaluru.webp" alt="Open Bengaluru, illustrated with Vidhana Soudha and Namma Metro" width="49%"></a>
  <a href="https://namma-civic-connect.vercel.app/?city=kalaburagi"><img src="./public/kalaburagi.webp" alt="Open Kalaburagi, illustrated with Buddha Vihar and Gulbarga Fort" width="49%"></a>
</p>

> This is an independent community portal. Submitting a report here does not contact government agencies or emergency services. Reports, comments, locations and photos are public. Avoid personal details.

[Run locally](#local-setup) · [Resident guide](#resident-walkthrough) · [Staff accounts](#local-staff-accounts) · [Complaint lifecycle](#complaint-lifecycle) · [Architecture](#project-architecture) · [API](#api-routes) · [Code map](#code-map) · [Configuration](#configuration) · [Tests](#testing) · [Deployment](#deploy-to-vercel) · [Troubleshooting](#troubleshooting)

## Local setup

Use [Node.js 24 LTS](https://nodejs.org/en/download) with npm and [Git](https://git-scm.com/downloads). The resident portal works locally without API keys, a cloud database or a staff account.

### 1. Download the project

```sh
git clone https://github.com/banke2408/namma-civic-connect.git
cd namma-civic-connect
```

Alternatively, use **Code → Download ZIP**, extract the archive and open a terminal in the folder containing [package.json](./package.json).

### 2. Install dependencies

```sh
node --version
npm --version
npm ci
```

### 3. Start the development server

```sh
npm run dev -- --hostname 127.0.0.1 --port 3039
```

Open **[http://127.0.0.1:3039](http://127.0.0.1:3039)**. You should see the community feed with sample reports. Switch cities, open a sample and check its timeline. Submit a fictional report locally and reload the page to confirm it persists.

Leave this terminal running. Use a second terminal in the project folder for tests. Press **Ctrl+C** in the server terminal to stop it.

> With no `BLOB_READ_WRITE_TOKEN`, local writes go to the ignored `.data/` directory. A configured token sends writes to the connected Blob store, even on localhost. Keep production credentials out of local development and tests.

## Resident walkthrough

1. **Choose a city.** Select Bengaluru or Kalaburagi in the header. The feed, ward list, map and dashboard follow that choice. The browser remembers it.
2. **Check for duplicates.** Search the Community Feed by keyword, area or tracking ID. Switch between List and Map. Filter by status, category, severity or ward. Sort by date, votes, severity or recent activity. If the issue exists, upvote it or add a comment.
3. **Report an issue.** Choose a category and severity, then enter a title, description, ward or area, and street or landmark. The form suggests similar unresolved complaints. Anonymous reporting is on by default. You can attach a JPEG, PNG or WebP up to 12 MB.
4. **Mark the spot.** Search a street or landmark, paste coordinates, use GPS, or paste a full Google Maps link containing coordinates. Drag the purple pin and select **Use this pin**. If device uncertainty exceeds 50 m, adjust the pin manually. You can also choose a named place in the Google Maps tab.
5. **Save the receipt.** Copy the ID, for example `#CIV-2026-1049`, or share the report link. **Track Issue** searches both cities. Keep the original browser to correct a pin while the issue is Open and to verify or reopen a fix.
6. **Follow up.** Find submitted, saved and upvoted issues in **My Reports**. The bell shows updates on submitted and bookmarked issues. Use **Resident Preferences** to set a public name for comments or leave it blank to comment anonymously.

**Categories** include Roads & Potholes, Garbage, Streetlights, Water Supply, Drainage, Trees & Parks and Other. Severity can be Low, Medium, High or Critical.

**Dashboard.** The initial dataset has 24 fictional Bengaluru reports and 16 fictional Kalaburagi reports. Turn off **Include fictional sample reports** to view resident-only statistics. The dashboard shows totals, category counts, open issues by severity and the three most upvoted unresolved reports. The resolution rate is the rounded percentage of visible reports marked Resolved, including those awaiting verification. Visible pages refresh every 45 seconds.

## Local staff accounts

The staff page has no public registration or role picker. For the live portal, request an account from its administrator. For your own installation, generate four private accounts.

1. Stop the development server. In the project root, run the following command **once** for a fresh local installation.

   ```sh
   node scripts/staff.mjs --local
   ```

2. The script creates or updates `.env.local` with a server-only `STAFF_BOOTSTRAP` value. Open the private login sheet at the path printed by the script. On macOS and Linux it is `~/.local/share/namma-civic-connect/local-logins.txt`. On Windows it is under `%USERPROFILE%\.local\share\namma-civic-connect\local-logins.txt`.
3. Restart the [development server](#3-start-the-development-server) and open **[local staff login](http://127.0.0.1:3039/staff)**. Use the generated username and password for the role you need.
4. Create a local resident report before testing assignments. **Include samples** shows fictional examples for reference. Staff cannot assign or update those examples.

You may see a Node.js module-type warning when the script imports `password.ts`. Look for **Saved login details** to confirm it completed.

The script stores its login files in your home directory, shared across clones. It refuses to overwrite them. The first successful staff sign-in saves the directory in the active data store. Regenerating a seed cannot reset an existing account.

| Role | Scope | Allowed actions |
| --- | --- | --- |
| Resident | Public feed | Report, upvote, comment and save. The original reporter can verify or reopen their own resolution. |
| Municipal officer | Assigned complaints in active cities | Review feedback, post progress and resolve with a work note and photo. The initial officer can receive assignments in either city. |
| City admin | Bengaluru or Kalaburagi, one initial account per city | Review local complaints, assign or reassign officers, create local officers and suspend or restore local access. City admins cannot post status updates. |
| Super admin | Both cities | Manage admins and officers, reset their passwords, assign work, update statuses with proof and review activity. |

**Team and Account.** Suspending an officer in a city clears their assignments there. After restoring access, assign the work again. Staff can change their own password under **Account**. Changing or resetting a password revokes that account’s sessions. The login sheet retains the initial values.

## Complaint lifecycle

```mermaid
flowchart LR
    A["Open"] -->|Work begins| B["In Progress"]
    B -->|Note and proof photo| C["Resolved"]
    A -->|Completed with proof| C
    C -->|Reporter confirms| D["Resolved and verified"]
    C -->|Reporter gives a reason| A
```

Try the full workflow on your local copy.

1. **Resident** · In a regular browser window, report a broken streetlight near Jagat Circle in Kalaburagi. Save the ID and keep the window open.
2. **Kalaburagi admin** · Sign in to `/staff` in a separate browser profile. Open **Complaints**, find the ID, choose **Assigned officer** and select **Assign officer**. Assignment leaves the public status unchanged.
3. **Officer** · Sign out of the admin account, then sign in as the officer. Open **My assignments**, post an **In Progress** note, then select **Resolved**, add a note and a photo, and choose **Post update**.
4. **Original reporter** · Return to the original window. Open the timeline, review the proof and select **Verify resolution** or **Still a problem**. Reopening keeps the same ID, comments and earlier proof.

Verification adds a timestamp to a Resolved report. The three status filters remain **Open**, **In Progress** and **Resolved**.

## Project architecture

This is a single **Next.js 16 App Router** application written in **TypeScript**. React 19 renders the public portal and staff workspace. Next.js route handlers validate requests with Zod, enforce access rules and call storage or external services. One development command starts the UI and API together.

```mermaid
flowchart TB
    Resident["Resident portal /"] --> Reports["Reports and photo routes"]
    Staff["Staff workspace /staff"] --> Auth["Staff route and permission checks"]
    Reports --> Store["Shared storage layer"]
    Auth --> Store
    Store -->|Local, no token| Local[".data folder"]
    Store -->|With Blob token| Cloud["Private Vercel Blob"]
    Resident --> Chat["Chat route"]
    Chat --> Gemini["Google Gemini"]
    Auth -->|Analyze report| Gemini
    Resident --> Search["Place search routes"]
    Search --> Places["Photon and Google Places"]
    Resident --> Map["Leaflet map and local place index"]
```

### How a write reaches the dashboard

1. **Input.** The form collects the issue and optionally compresses a photo in the browser. The server checks the payload, location bounds and permissions. Sharp validates and re-encodes uploaded images to WebP.
2. **Persistence.** The reports route allocates `CIV-<year>-<sequence>`, records an Open timeline entry and links the report to the resident’s browser. Both cities use the same sequence. Images are separate objects referenced by URL.
3. **Updates.** The staff route checks the session, role, city and assignment. Work notes and proof become public timeline entries. Assignment and staff activity remain internal. Reporter verification and reopening check the original browser and latest resolution.
4. **Readback.** The resident API returns public fields plus browser-specific `mine` and `voted` flags. The staff API returns a permitted subset of reports, team members and activity. The browser calculates dashboard totals from the selected city and sample visibility.

| Data | Where it lives | Behavior |
| --- | --- | --- |
| Reports, comments, history, votes and private staff state | Local `.data/reports.json` or private Blob `civic/v1/reports.json` | Local writes use a queue and file rename. Blob updates use conditional writes with version checks and retries. |
| Report photos and resolution proof | Local `.data/` or Blob `civic/photos/` | The app serves image URLs publicly, even when the underlying store is private. |
| Resident identity and preferences | HTTP-only cookie and browser local storage | The cookie links submissions and votes for up to one year. Local storage holds the city, bookmarks, display name and preferences. Clearing site data can remove owner access. |
| Staff authentication | HTTP-only session cookie and private server records | Passwords use salted scrypt hashes. Session tokens are stored as hashes on the server. Sessions expire after eight hours or can be revoked earlier. |

### API routes

All paths are relative to the site root. POST requests use JSON. Follow the linked route handlers for the exact request fields and validation rules.

| Method and route | Purpose |
| --- | --- |
| [GET / POST `/api/reports`](./app/api/reports/route.ts) | Fetch the feed or send `create`, `vote`, `comment`, `pin`, `googlePin`, `verify` or `reopen`. |
| [GET `/api/photo/[file]`](./app/api/photo/%5Bfile%5D/route.ts) | Read a stored WebP photo by filename. |
| [GET / POST `/api/staff`](./app/api/staff/route.ts) | Read the authorized workspace, sign in or out, assign reports, post status, analyze feedback and manage accounts. |
| [POST `/api/chat`](./app/api/chat/route.ts) | Request a Gemini reply with city context. |
| [POST `/api/places`](./app/api/places/route.ts) | Search Photon within the selected city. |
| [POST `/api/google-places`](./app/api/google-places/route.ts) | Get city-bounded Google Places suggestions and place IDs. |

### Code map

| Where to look | Responsibility |
| --- | --- |
| [app/page.tsx](./app/page.tsx) · [forms.tsx](./app/forms.tsx) · [ui.tsx](./app/ui.tsx) | City selection, feed, dashboard, reporting, comments, timeline and verification |
| [app/map.tsx](./app/map.tsx) · [location.tsx](./app/location.tsx) · [suggestions.tsx](./app/suggestions.tsx) | Leaflet, GPS, pin placement and autocomplete controls |
| [app/chat.tsx](./app/chat.tsx) · [lib/analysis.ts](./lib/analysis.ts) | Resident assistant and staff review of reports and comments |
| [app/staff/](./app/staff/) · [lib/staff.ts](./lib/staff.ts) · [lib/password.ts](./lib/password.ts) | Login, staff queue, city permissions, assignment checks, sessions and password handling |
| [app/api/](./app/api/) · [lib/http.ts](./lib/http.ts) | Server endpoints, request checks and per-instance rate limits |
| [lib/store.ts](./lib/store.ts) · [lib/compress.ts](./lib/compress.ts) · [lib/upload.ts](./lib/upload.ts) | Local and Blob storage, browser compression and server image processing |
| [lib/types.ts](./lib/types.ts) · [lib/team.ts](./lib/team.ts) · [lib/examples.ts](./lib/examples.ts) | City definitions, report and staff types, categories and fictional records |
| [public/places/](./public/places/) · [lib/places.ts](./lib/places.ts) · [lib/suggestions.ts](./lib/suggestions.ts) | Search indexes, coordinate parsing, city boundaries and result matching |
| [scripts/](./scripts/) · [tests/](./tests/) | Staff provisioning, place-index generation and browser tests |

## Configuration

Enable only the services you need. Use [`.env.example`](./.env.example) as a reference. If you already ran the staff script, **edit the existing `.env.local` in place** so you keep its generated value. Otherwise, create `.env.local` in the project root. Restart the development server after changes.

| Server variable | When to set it | If omitted |
| --- | --- | --- |
| `GEMINI_API_KEY` | Resident chat and staff report analysis | Tracking ID lookup still works in the browser. Generated responses are unavailable. |
| `GOOGLE_MAPS_API_KEY` | Google autocomplete with [Places API (New)](https://developers.google.com/maps/documentation/places/web-service/place-autocomplete) enabled | Local suggestions, GPS, manual pins and coordinate search remain available. |
| `PHOTON_URL` | Optional dedicated Photon search endpoint ending in `/api/` | **Find** uses the public Photon service. |
| `STAFF_BOOTSTRAP` | Generated by [scripts/staff.mjs](./scripts/staff.mjs) for a new staff directory | A fresh instance has no staff login. Resident features still work. |
| `BLOB_READ_WRITE_TOKEN` | Required for persistent storage on Vercel | Local development uses files. Vercel reports a storage configuration error. |

Keep secrets server-side. Never use `NEXT_PUBLIC_` for these variables or commit `.env.local`, login sheets, private handover files or exported data.

### Maps and AI

- **Local search** uses the bundled city indexes. Choose suggestions with touch, arrow keys and Enter. Escape dismisses the list. **Find** sends an additional search to [Photon](https://github.com/komoot/photon). Map tiles and external place searches need internet access.
- **Pins and places** have different meanings. A solid marker is a selected point. A dashed circle is an approximate area. A Google place stores the selected ID and opens a [Google Maps link](https://developers.google.com/maps/documentation/urls/get-started). Entries without coordinates appear under **Reports without map pins**.
- **Ask Namma AI** supports English and Kannada. Tracking IDs are checked against loaded reports. General questions send up to nine recent messages through the chat route.
- **Analyze report** sends the title, description, category, severity, status and up to 25 recent comments to Gemini on request. The server omits separate author, image, account and location fields and attempts to redact contact details in text. Staff review the suggested follow-up. AI cannot assign work or change a status.

## Testing

Use a disposable local installation with **no production storage token**. Browser tests write reports, votes, comments, photos and staff changes. For the staff test, use the original generated local credentials before changing any passwords.

1. Stop the development server and run the type check and production build. To serve that build locally, use `npm start` after a successful build. The browser tests below use the development server.

   ```sh
   npm run check
   npm run build
   ```

2. If you want to run the staff test, first [generate the local staff accounts](#local-staff-accounts). Start the [development server](#3-start-the-development-server) on `127.0.0.1:3039`.
3. In a second terminal, open the same project folder. Run the browser tests in order. Skip the final command if you have no staff accounts.

   ```sh
   npx playwright install chromium
   npm test
   node tests/cities.cjs
   node tests/staff.cjs
   ```

| Command | What it checks |
| --- | --- |
| `npm test` | Two resident browsers, photos, pins, permissions, votes, comments, tracking, filters, bookmarks and the dashboard |
| `node tests/cities.cjs` | City switching, aliases, location suggestions, GPS, boundaries and cross-city tracking |
| `node tests/staff.cjs` | All four roles, assignment restrictions, required proof, reopening, verification, password changes and sign-out. Requires [local staff accounts](#local-staff-accounts). |

If you already have Chrome, set `CHROME_CHANNEL=chrome` instead of installing Chromium. To use another local port, set `TEST_URL` to its full origin. For example, in macOS or Linux use `export TEST_URL=http://127.0.0.1:3000`. In PowerShell use `$env:TEST_URL = "http://127.0.0.1:3000"`.

Optional integration tests use your configured Google services. Set `LIVE_PLACES=1` for the city test or `LIVE_ANALYSIS=1` for the staff test. These make real provider requests.

## Deploy to Vercel

For a **new deployment**, use a separate repository or fork, store and credentials. If you manage the existing deployment, preserve its connected store and staff directory.

1. Fork the repository on GitHub and [import the fork into Vercel](https://vercel.com/new). Select the repository root and the **Next.js** preset. Use Node.js 24 and `npm run build`. [vercel.json](./vercel.json) specifies the Mumbai function region (`bom1`).
2. Create a [private Vercel Blob store](https://vercel.com/docs/vercel-blob/private-storage) and connect it to the production environment. Confirm `BLOB_READ_WRITE_TOKEN` is available. Keep previews isolated from production data. Staff access is disabled on Vercel previews.
3. For a fresh staff directory, run `node scripts/staff.mjs --production` **once on a trusted computer**, from the installed project folder. The command generates files locally. It does not upload them.
4. Open the generated `production.env` in the private directory printed by the script. Copy only the value of `STAFF_BOOTSTRAP` into a production-only server variable of that name. Keep `staff-logins.txt` private. If you deployed a fork, use your own domain followed by `/staff` instead of the original project URL printed in the sheet.
5. Add the optional keys from [Configuration](#configuration), then deploy or redeploy. Check the build logs and open the production URL. Verify the feed in both cities and sign in to `/staff` with a generated account.
6. Give each staff member their own login privately. Change initial passwords in **Account** and store the super admin password securely. Verify that each admin sees their own city. Sign out after testing.

**Operating limits.** The shared JSON index suits a small pilot. Back up the index and images together. Plan moderation, retention and recovery before collecting public data. For higher traffic, plan a paginated database, shared rate limits and a dedicated search endpoint. The current request limits apply per server instance.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Node cannot import `lib/password.ts` | Check `node --version` in the same terminal and switch to Node.js 24 before running the staff script. |
| Port 3039 is busy | Choose a free port with `--port`. Set `TEST_URL` to that same origin and open the matching `/staff` URL. |
| Staff login is unavailable | Check the generated `STAFF_BOOTSTRAP`, restart the local server or redeploy production, and confirm you are using the matching account sheet. |
| The setup script reports existing files | Check the printed directory and your existing `.env.local`. Reuse the original credentials for that installation. A second clone shares the same home-directory paths. |
| The staff queue is empty | Create a local report. Samples are hidden by default. Confirm the officer is active in that city and the admin has assigned the complaint. |
| The verification button is missing | Open the latest unverified resolution in the original browser. Use the same hostname throughout. `localhost` and `127.0.0.1` have different cookies. |
| The map is inaccurate | Check the city, grant location permission on localhost or HTTPS, zoom in and move the pin. A place name or area center may be far from the actual issue. |
| The feed cannot load on Vercel | Check the private Blob connection and production token, then redeploy. Vercel has no local-file fallback. |
| Chat or Google suggestions fail | Verify the corresponding server key, API enablement and quota. Try local street suggestions or lookup by tracking ID while the provider is unavailable. |

## Map data and artwork

The bundled indexes in [public/places](./public/places/) are adapted from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). To refresh them, run the [Overpass extraction script](./scripts/places.mjs) and review the changed JSON files before committing. This is optional for normal setup.

```sh
node scripts/places.mjs bengaluru
node scripts/places.mjs kalaburagi
```

The city illustrations and sample issue photos are fictional. See the [artwork notes](./docs/artwork.md) for their origins.
