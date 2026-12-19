# Namma Civic Connect

A neighborhood issue board for [Bengaluru](https://namma-civic-connect.vercel.app/?city=bengaluru) and [Kalaburagi](https://namma-civic-connect.vercel.app/?city=kalaburagi) in Karnataka. Residents can document problems, support existing reports and share progress by tracking ID. This is an independent community project. Reports do not go to municipal authorities.

![Illustrated Bengaluru skyline](./public/bengaluru.webp)

![Illustrated Kalaburagi skyline](./public/kalaburagi.webp)

## Resident experience

- Pick a city in the header. The selection is remembered on the device. Bangalore and Gulbarga also work as city aliases. The dashboard, report feed, area list and map use the selected city. Tracking IDs work across both cities.

- Report a problem by category, severity, ward or area and landmark. Add an optional photo or map pin. Anonymous posting is the default.
- Get a CIV tracking ID and a shareable link. The original browser can review a resolution photo and verify the fix or reopen the problem with a public explanation.
- Search, sort, filter, comment, upvote and bookmark issues. See similar reports while filling in the form.
- Search for local addresses or landmarks, choose a matching road segment and drag the pin. Paste latitude and longitude or a full Google Maps place link containing coordinates. For device locations, review the accuracy estimate. If the radius exceeds 50 m, manually adjust the point.
- Confirmed pins preserve the reporter’s chosen coordinates. Dashed circles show approximate neighborhood centers for reports without pins. The original reporter can adjust a saved location while the issue is open.
- Google Places lets reporters attach a named place by ID, with a Google Maps link. Named places appear under Reports without map pins. The interactive street map uses Leaflet, Photon and OpenStreetMap.
- Follow updates through My Reports and in-app notifications. The feed and dashboard refresh every 45 seconds while visible.
- Ask Namma AI for reporting help in English or Kannada. The assistant checks tracking IDs locally. Other chat messages go to Google Gemini through a server route.

The initial feed includes 24 Bengaluru and 16 Kalaburagi fictional examples with generated artwork, sample votes and comments. Hide them in Filters or the dashboard to see resident-only statistics. Artwork prompts are in [docs/artwork.md](./docs/artwork.md).

## Staff workspace

[Sign in to the staff portal](https://namma-civic-connect.vercel.app/staff) with an assigned username and password. The login page has no public registration or role selector. These accounts belong to this independent portal.

| Role              | Access                                                                                                                                                   |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Resident          | Post, vote and comment without a staff login. Only the original browser can verify or reopen its own resolution.                                         |
| Municipal officer | Work on assigned reports in permitted cities. Add progress notes and attach a public proof photo to resolve an issue.                                    |
| City admin        | View and assign local reports, create local officer accounts and suspend or restore officer access in that city.                                         |
| Super admin       | Manage both cities, provision and suspend admins and officers, reset their passwords, assign complaints, update statuses with proof and review activity. |

The initial officer can receive assignments in both cities. Suspending access clears assignments only in the selected city. The other city retains its own permissions. Sample reports are read-only in the staff workspace. Use **Include samples** to see them. Work notes and resolution photos appear on the public timeline. Earlier proof remains visible when a complaint is reopened.

**Analyze report** sends the title, description, category, reported severity, status and up to 25 recent comments to Gemini on demand. The server omits separate author, location, image and account fields and attempts to redact contact details in free text. Avoid personal details in submissions. A review summarizes feedback, urgency signals and a proposed next step. It cannot change a report.

## Local development

Use Node.js 24 and npm. Install packages with `npm ci`, copy `.env.example` to `.env.local`, and start the app with `npm run dev`. Open http://localhost:3000.

Set `GEMINI_API_KEY` for AI replies. With no `BLOB_READ_WRITE_TOKEN`, local changes stay in the ignored `.data` folder. Keep production storage separate from local development and tests. Never prefix either credential with NEXT_PUBLIC.

Run `npm run check` for type checking and `npm run build` for a production build. For the two-browser test use a fresh local server and local data only. It adds a report, photo, vote and comment.

```sh
npx playwright install chromium
TEST_URL=http://localhost:3000 npm test
```

Alternatively, set `CHROME_CHANNEL=chrome` to test with installed Chrome.

## Location services

Set `GOOGLE_MAPS_API_KEY` on the server for [Places API (New)](https://developers.google.com/maps/documentation/places/web-service/place-autocomplete). Google suggestions appear after a pause in typing on the Google Maps tab. Only the selected place ID and resident-supplied text are saved for a Google place. The browser opens a [Google Maps URL](https://developers.google.com/maps/documentation/urls/get-started) without an API key.

Street search defaults to the [Photon public server](https://github.com/komoot/photon) for occasional use. Set `PHOTON_URL` to a dedicated Photon search endpoint ending in /api/ before scaling. Searches are bounded to the selected city region. Device GPS requires HTTPS or localhost and browser permission.

Street map and feed suggestions use a city-specific index of neighborhoods, landmarks and roads. Arrow keys, Enter, Escape and touch selection are supported. Street map suggestions stay in the browser. Choose Find for an additional Photon lookup.

The files under [public/places](./public/places/) are adapted from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The coordinates for mapped areas and buildings can represent their centers. Confirm the precise issue location manually. To refresh the indices use the Overpass extraction script.

```sh
node scripts/places.mjs kalaburagi
node scripts/places.mjs bengaluru
```

Run the city test with `TEST_URL=http://localhost:3000 node tests/cities.cjs`. It submits local test data only on localhost. Set `LIVE_PLACES=1` to exercise Google Places with the configured key.

## Account setup and tests

On an empty development installation, run `node scripts/staff.mjs --local` before starting the server. This generates a private local login sheet in `~/.local/share/namma-civic-connect/local-logins.txt` and appends a server-only STAFF_BOOTSTRAP value to .env.local. Use a separate local store.

Run `TEST_URL=http://localhost:3000 node tests/staff.cjs` against this local server. The test creates two reports, verifies permission boundaries and exercises account management, photo proof, reopening, verification and sign-out. Set LIVE_ANALYSIS=1 to also check Gemini with a test report. Use CHROME_CHANNEL=chrome for installed Chrome.

For a new production installation, run `node scripts/staff.mjs --production` once on a private machine. Save STAFF_BOOTSTRAP from `~/.local/share/namma-civic-connect/production.env` as a production-only secret. The matching initial passwords are in `staff-logins.txt` in the same directory. Transfer each person's credentials privately and change them under **Account**. Keep the super admin password in a password manager.

The first successful login persists the directory with salted scrypt password hashes. Redeploying or changing the seed cannot reset existing accounts. Staff sessions use an eight-hour HTTP-only cookie and server-side revocation. Password changes revoke sessions. Protect the private store as account data. Staff access is disabled on Vercel previews.

## Hosting and operations

Deploy as a Next.js app on Vercel. Connect a private Vercel Blob store, add GEMINI_API_KEY as a sensitive server variable and redeploy. The application uses the Mumbai region. Avoid connecting untrusted previews to live data.

- A random HTTP-only resident cookie associates reports and votes with a browser. Names are self-selected. Portal accounts do not establish government affiliation. Clearing cookies loses owner access. Local storage holds bookmarks and preferences.
- Public reports, comments and photos are visible to anyone. The image service re-encodes uploads to WebP. Avoid private information. Client requests never receive the owner or voter identifiers.
- Private Blob stores photos separately and a single JSON index with ETag-guarded writes for the community dataset. This design is intended for a small pilot. Back up the store, plan moderation, move to a database with pagination and add shared abuse controls before citywide use.
- Login, chat, analysis and submissions have per-instance request limits. Monitor provider usage and quotas. These limits are not global spending caps.
