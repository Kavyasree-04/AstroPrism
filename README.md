# AstroPrism

AstroPrism is a responsive astrology website built around reflection, curiosity, and personal agency. It presents reading themes and evergreen prompts for the 12 Sun signs, a consultation enquiry demo, customer accounts, appointment requests, and a role-restricted admin workspace.

The app's birth-chart calculator works locally with its offline city database and calculation modules. Horoscope and reflection experiences remain in the browser. The public consultation enquiry remains a local demo and does not persist form data. Next.js server-only modules handle authentication, customer and admin operations using Neon PostgreSQL and the restricted runtime role. Its copy presents astrology as a reflective framework rather than a guarantee or substitute for professional advice.

## Screenshots

The following full-page PNGs were captured in headless Chrome using consistent 1440 x 1000 desktop device metrics. Reduced-motion mode was enabled so scroll-reveal sections appear fully in the static captures.

<details>
<summary>Homepage - /</summary>
<p><img src="frontend/screenshots/home.png" alt="Full-page screenshot of the AstroPrism homepage" width="1200"></p>
</details>

<details>
<summary>About - /about</summary>
<p><img src="frontend/screenshots/about.png" alt="Full-page screenshot of the AstroPrism About page" width="1200"></p>
</details>

<details>
<summary>Services - /services</summary>
<p><img src="frontend/screenshots/services.png" alt="Full-page screenshot of the AstroPrism Services page" width="1200"></p>
</details>

<details>
<summary>Birth Chart Reading - /services/birth-chart</summary>
<p><img src="frontend/screenshots/birth-chart.png" alt="Full-page screenshot of the AstroPrism Birth Chart Reading page" width="1200"></p>
</details>

<details>
<summary>Relationship Reading - /services/relationship-reading</summary>
<p><img src="frontend/screenshots/relationship-reading.png" alt="Full-page screenshot of the AstroPrism Relationship Reading page" width="1200"></p>
</details>

<details>
<summary>Year Ahead Reading - /services/year-ahead</summary>
<p><img src="frontend/screenshots/year-ahead.png" alt="Full-page screenshot of the AstroPrism Year Ahead Reading page" width="1200"></p>
</details>

<details>
<summary>Horoscope - /horoscope</summary>
<p><img src="frontend/screenshots/horoscope.png" alt="Full-page screenshot of the AstroPrism Horoscope page" width="1200"></p>
</details>

<details>
<summary>Consultation - /consultation</summary>
<p><img src="frontend/screenshots/consultation.png" alt="Full-page screenshot of the AstroPrism Consultation page" width="1200"></p>
</details>

## Table of contents

- [Screenshots](#screenshots)
- [Project objectives and intended users](#project-objectives-and-intended-users)
- [Features](#features)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Routes](#routes)
- [Shared components](#shared-components)
- [Design system and responsive behavior](#design-system-and-responsive-behavior)
- [Horoscope explorer](#horoscope-explorer)
- [Consultation form and demo behavior](#consultation-form-and-demo-behavior)
- [Customer accounts and appointment workflow](#customer-accounts-and-appointment-workflow)
- [WhatsApp configuration and current limitations](#whatsapp-configuration-and-current-limitations)
- [Prerequisites](#prerequisites)
- [Local setup](#local-setup)
- [Environment variables](#environment-variables)
- [Available npm scripts](#available-npm-scripts)
- [Lint and production build](#lint-and-production-build)
- [Git and GitHub workflow](#git-and-github-workflow)
- [Deploying to Vercel](#deploying-to-vercel)
- [Current limitations](#current-limitations)
- [Potential future improvements](#potential-future-improvements)
- [Troubleshooting](#troubleshooting)
- [Beginner’s guide to the codebase](#beginners-guide-to-the-codebase)

## Project objectives and intended users

AstroPrism is intended for visitors who want to explore astrology themes through thoughtful prompts and reading descriptions. Its presentation emphasizes reflection and choice, not certainty or prediction.

The codebase is intended for developers maintaining a small Next.js website. Most page content is authored in route components, reading information is centralized in one typed data file, and shared navigation, illustrations, and the two interactive experiences live in reusable components.

## Features

- Home page with the AstroPrism introduction, approach, reading cards, and enquiry calls to action.
- About page describing the site’s reflective approach and areas of guidance without claiming a named astrologer’s credentials or biography.
- Services overview and three reading detail pages.
- Interactive horoscope explorer with a selectable Sun sign and a prompt for each of the 12 signs.
- Consultation form with required and optional fields, browser-side validation, and a local demo confirmation.
- Shared desktop and mobile navigation, footer, and reusable celestial SVG/CSS illustrations.
- Customer registration, password login, HTTP-only JWT cookie sessions, and logout through Next.js Server Actions.
- Customer dashboard with a profile, one introductory consultation entitlement, appointment requests, and My Sessions.
- Admin dashboard protected by a server-verified role, with customer and appointment views, time-slot management, and appointment status actions.
- PostgreSQL functions for unique introductory-entitlement allocation, slot booking, cancellation, admin status changes, and redemption.
- Page-level metadata for the root layout and the main routes.
- Responsive layouts and CSS motion preferences that honor reduced motion.

## Technology stack

Versions below are those declared in package.json.

| Technology | Version | Purpose in this project |
| --- | --- | --- |
| Next.js | 16.5.1 | App Router, route rendering, metadata, static generation for known reading slugs, and the production server. |
| React | 19.3.1 | Component model and client-side state for the horoscope selector and consultation demo. |
| React DOM | 19.3.1 | Renders React components in the browser. |
| TypeScript | ^5 | Types route and component code, including the shared reading data model. |
| Tailwind CSS | 4.3.3 | CSS framework entry point and theme integration; the visual design is primarily authored as custom CSS in frontend/src/app/globals.css. |
| @tailwindcss/turbopack | 4.3.3 | Connects Tailwind CSS processing to the Turbopack CSS rule in frontend/next.config.ts. |
| ESLint | ^9.39.5 | Static checks through the project’s lint script. |
| eslint-config-next | 16.5.1 | Next.js Core Web Vitals and TypeScript lint rules. |
| @types/node, @types/react, @types/react-dom | Declared in package.json | Type declarations for Node.js and React APIs. |

The project has no animation library, icon package, or payment integration. Celestial artwork and motion use inline SVG and CSS. Runtime account operations and PostgreSQL access are handled by server-only Next.js modules.

## Architecture

The App Router maps files in frontend/src/app to URLs. Public pages remain available without accounts. Auth forms and mutations use Next.js Server Actions and server-only repositories. These reload the current account role/status from PostgreSQL for protected requests and use approved SECURITY DEFINER PostgreSQL functions for writes. Signup and login share rate limits through Upstash Redis REST so limits work across Vercel instances.

~~~mermaid
flowchart TD
  Browser --> AppRouter["Next.js App Router"]
  AppRouter --> Layout["frontend/src/app/layout.tsx"]
  AppRouter --> Pages["Route page components"]
  Layout --> GlobalCSS["frontend/src/app/globals.css"]
  Pages --> Chrome["SiteHeader / SiteFooter"]
  Pages --> ServiceData["frontend/src/data/services.ts"]
  Pages --> Illustrations["CosmicIllustration"]
  Pages --> Horoscope["HoroscopeExplorer (client state)"]
  Pages --> Form["ConsultationForm (client state)"]
  Contact["frontend/src/config/contact.ts (not wired to the form)"]
  AuthActions["Next.js Server Actions"] --> ServerModules["Server-only auth and operations"]
  Dashboard["Customer / admin pages"] --> ServerModules
  ServerModules --> PostgreSQL["Neon PostgreSQL"]
  AuthActions --> RateLimit["Upstash Redis REST rate limiter"]
  PostgreSQL --> Functions["Approved transactional functions"]
~~~

The current ConsultationForm does not import or call the WhatsApp configuration helper. Submitting valid values prevents the browser’s default form navigation and changes local React state to display the demo confirmation.

frontend/next.config.ts enables Cache Components and partial prefetching, and configures the Tailwind Turbopack CSS loader. TypeScript’s @/* alias maps to frontend/src/*.

## Project structure

The deployable Next.js application lives in `frontend/`; PostgreSQL migrations, seeds, and tests live in `database/`. `backend/` is retained as legacy local material, including the first-admin provisioning command and historical Express tests/docs; it is not part of the Vercel deployment architecture. Historical Supabase migrations are archival references; the application does not use the Supabase runtime.

~~~text
AstroPrism/
|-- AGENTS.md
|-- README.md
|-- .gitignore
|-- frontend/
|   |-- package.json
|   |-- package-lock.json
|   |-- next.config.ts
|   |-- eslint.config.mjs
|   |-- tsconfig.json
|   |-- src/
|   |-- public/
|   `-- screenshots/
|-- backend/                 (legacy local provisioning and Express reference; not deployed)
`-- database/
    |-- migrations/           (standalone PostgreSQL baseline and increments; historical Supabase SQL retained)
    |-- seeds/
    `-- tests/                 (existing appointment transition SQL test)

## Routes

| Route | Responsibility |
| --- | --- |
| `/` | AstroPrism introduction, approach, reading cards, and enquiry entry points. |
| `/about`, `/contact`, `/faq` | Public information pages. |
| `/services` and `/services/[slug]` | Reading overview and three service detail pages. |
| `/tools` | Overview of customer horoscope and birth-chart tools. |
| `/consultation` | Consultation enquiry demo; submissions are not sent or saved. |
| `/login`, `/register` | Next.js Server Actions for customer authentication. |
| `/dashboard` | Protected customer profile, entitlement, appointments, and session history. |
| `/admin` | Role-protected customer, appointment, and availability management. |
| `/horoscope` | Protected interactive horoscope and reflection prompts. |

## Shared components

- `frontend/src/components/site-chrome.tsx`: shared header, role-aware navigation, footer, and mobile menu integration.
- `frontend/src/components/celestial-artwork.tsx` and `cosmic-illustration.tsx`: reusable SVG/CSS artwork.
- `frontend/src/components/auth-experience.tsx`: shared login/registration form UI, password visibility, and action feedback.
- `frontend/src/components/dashboard-experiences.tsx`: customer appointment requests and session list, plus admin schedule, appointment, and customer controls.
- `frontend/src/components/horoscope-explorer.tsx`: client-side 12-sign selector and temporary reflection state.
- `frontend/src/components/consultation-form.tsx`: browser validation and local demo confirmation.
- `frontend/src/data/services.ts`: typed reading descriptions and metadata used by service pages.

## Design system and responsive behavior

The visual system is authored primarily in `frontend/src/app/globals.css`, with account-specific and redesign styles in `auth.css` and `redesign.css`. Artwork uses SVG and CSS. Responsive rules adapt navigation, page heroes, grids, forms, and cards; reduced-motion preferences limit animations.

## Horoscope explorer

The horoscope page presents evergreen themes for the twelve signs. Sign selection and reflection responses live in React state and are not saved. The date finder uses approximate common Sun-sign date ranges; it is not a birth-chart or transit calculation. The route requires an active customer account.

## Consultation form and demo behavior

The consultation enquiry form validates in the browser and displays a local demo confirmation. It does not send or persist submitted details. Appointment requests are a separate authenticated dashboard workflow. The WhatsApp contact is not configured or wired to the form.

## Customer accounts and appointment workflow

Signup and password login use Next.js Server Actions and an HTTP-only JWT cookie. Server actions and server-rendered pages verify the session and reload the current role/status from PostgreSQL. Approved database functions perform registration, booking, cancellation, and admin mutations. Signup and login are rate-limited through a shared Upstash Redis REST store.

The current SQL schema includes `users`, `consultation_entitlements`, `appointment_slots`, and `appointments`. Registration allocates one introductory entitlement. Booking locks the requested slot and entitlement before creating a pending appointment. Admin transitions are constrained to the approved status changes. Completion redeems the entitlement; cancellation restores it and reopens the slot. Migrations are under `database/migrations/`, and SQL tests are under `database/tests/`.

## WhatsApp configuration and current limitations

`frontend/src/config/contact.ts` contains an empty `ASTROPRISM_WHATSAPP_NUMBER` placeholder and a validation helper. It is not connected to the consultation form; changing the placeholder alone will not enable live enquiries.

## Prerequisites

- A supported Node.js release and npm.
- A browser for viewing the site.
- A Neon PostgreSQL pooled connection URL for account and appointment functionality.
- An Upstash Redis REST database for shared signup/login rate limiting.
~~~powershell
node --version
npm.cmd --version
~~~

## Local setup

Run these commands from the `frontend` directory:

~~~powershell
npm.cmd ci
Copy-Item .env.example .env.local
npm.cmd run dev
~~~

Open http://localhost:3000. Stop the development server with **Ctrl+C**.

npm ci installs exactly from package-lock.json. When intentionally changing dependencies, use npm to update package.json and package-lock.json together. On macOS/Linux, use npm in place of npm.cmd.

## Environment variables

The Next.js server requires database, session-signing and shared rate-limit configuration. Copy `.env.example` to `.env.local` and configure:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon pooled PostgreSQL connection URL for the restricted `astroprism_runtime` role. Server only. |
| `AUTH_JWT_SECRET` | Yes | Random secret of at least 32 bytes used to sign sessions. Server only. |
| `JWT_ACCESS_TOKEN_TTL` | No | Allowed JWT expiry; defaults to `15m`. |
| `UPSTASH_REDIS_REST_URL` | Yes | HTTPS REST endpoint for the shared Upstash Redis rate-limit store. Server only. |
| `UPSTASH_REDIS_REST_TOKEN` | Yes | Upstash REST token. Server only; never use a `NEXT_PUBLIC_` prefix. |

Keep `.env.local` private; `.gitignore` excludes `.env*`. Do not put these values in browser-visible variables. Local signup/login fail closed until the Upstash variables are configured. The WhatsApp placeholder remains separate and is not used by the account system.

### First administrator setup

1. Public `/register` creates customer accounts only. Admin accounts are created through the local-only provisioning CLI retained in `backend/`.
2. Run the interactive provisioning command from `backend/` with `npm run admin:provision`. It prompts for the owner connection and hides the password input; it is not run by the website or Vercel.
3. The session cookie is HTTP-only, host-only, `Path=/`, `SameSite=Lax`, and Secure in production. Logout clears the cookie; stateless JWT revocation before expiry requires additional server-side session/denylist infrastructure.

## Available npm scripts

| Command | Purpose |
| --- | --- |
| npm.cmd run dev | Starts the Next.js development server. |
| npm.cmd run lint | Runs ESLint using eslint.config.mjs. |
| npm.cmd run build | Creates and type-checks the optimized production build. |
| npm.cmd test | Runs fixed-data unit tests for the birth-chart calculation prototype. |
| npm.cmd run start | Serves the previously built app from .next; run build first. |

`npm.cmd test` runs the authentication, rate-limit, customer/admin repository, and fixed-data birth-chart unit tests. Mocked tests do not replace an end-to-end test against Neon and the configured shared limiter.

## Lint and production build

Run lint, TypeScript checks, tests, and the production build from the `frontend` directory:

~~~powershell
npm.cmd run lint
npx.cmd tsc --noEmit
npm.cmd test
npm.cmd run build
~~~

To inspect the production build locally:

~~~powershell
npm.cmd run start
~~~

The production server defaults to port 3000. If it is already occupied, stop the other process or pass a supported port option, for example npm.cmd run start -- --port 3001.

## Git and GitHub workflow

If this local copy is not already a Git repository, initialize it once:

~~~bash
git init
git add .
git commit -m "Initial AstroPrism project"
git branch -M main
git remote add origin <your-github-repository-url>
git push -u origin main
~~~

Replace the repository placeholder with the URL of a repository you control. If Git is already initialized, do not run git init or add a second origin; inspect it with git status and git remote -v.

A typical feature or documentation change can use a branch and pull request:

~~~bash
git checkout -b docs/update-readme
git status
git add README.md
git commit -m "Document AstroPrism project"
git push -u origin docs/update-readme
~~~

Open a pull request on GitHub, review the changes, and merge when ready. Do not commit local environment files or secrets.

## Deploying to Vercel

AstroPrism is a Next.js App Router project and includes a lockfile and Next.js configuration. To deploy with Vercel’s Git integration:

1. Push the project to a GitHub repository.
2. In Vercel, import that repository.
3. Set the project root to `frontend` (the folder containing the Next.js package.json).
4. Allow Vercel to detect Next.js from package.json and use the npm lockfile for dependency installation.
5. Confirm the install command uses the lockfile (normally npm install or Vercel’s automatic npm install) and the build command is npm run build.
6. Configure `DATABASE_URL`, `AUTH_JWT_SECRET`, `JWT_ACCESS_TOKEN_TTL`, `UPSTASH_REDIS_REST_URL`, and `UPSTASH_REDIS_REST_TOKEN` in the frontend server runtime. Do not expose them to the browser.
7. Deploy a preview and inspect the public routes, `/login`, `/register`, `/dashboard`, and `/admin`. Verify protected routes and real account flows against Neon and the shared rate limiter.

No custom output directory or server is configured. Verify the deployment in the Vercel build log. The public consultation form remains demo-only. The Express service is not needed or deployed for application runtime.

## Current limitations

- Consultation submission is a local demo. It only displays a confirmation and does not submit or save an enquiry.
- The WhatsApp number remains unconfigured, and the current form has no WhatsApp handoff.
- Service prices and paid-session handling are not implemented. Admin-created appointment slots are fixed at 30 minutes.
- Horoscope content is a fixed set of general reflection prompts, not live or personalized astrology.
- No browser end-to-end test currently exercises the full Next.js/Neon/Upstash deployment.
- The public SVG files include starter assets; the site’s celestial artwork is primarily created with component SVG and CSS.

## Potential future improvements

These are ideas only; they are not implemented:

- Connect the consultation flow to an approved enquiry channel after confirming contact details and privacy expectations.
- Add service pricing, duration, and availability once verified business information is available.
- Add automated checks for routes, keyboard navigation, mobile layouts, horoscope selection, and form validation.
- Add sitemap, robots, and social sharing metadata if required for the intended launch.
- Add live chart calculations only with a selected data source, clear user consent, and documented interpretation limits.

## Troubleshooting

| Symptom | Checks |
| --- | --- |
| npm is not recognized in PowerShell | Install a supported Node.js release, reopen the terminal, or use npm.cmd as shown above. |
| npm ci fails | Confirm you are in `frontend` and that package.json and package-lock.json are present together. |
| Port 3000 is already in use | Stop the other server, or start on another port with npm.cmd run dev -- --port 3001. |
| A service detail URL shows not found | Check the slug against the entries in frontend/src/data/services.ts: birth-chart, relationship-reading, or year-ahead. |
| CSS or theme changes do not appear | Edit frontend/src/app/globals.css; restart the development server if the CSS/Turbopack pipeline reports an error. |
| Type or route errors mention generated Next.js files | Run the development server or production build to refresh generated route types; do not hand-edit next-env.d.ts. |
| Consultation appears to “submit” but no message is sent | This is expected: submission is explicitly a local demo confirmation and has no delivery integration. |

## Beginner’s guide to the codebase

A useful way to understand the app is to follow data and rendering:

1. **Start at frontend/src/app/layout.tsx.** It wraps every route, imports the global stylesheet, and defines default metadata.
2. **Open frontend/src/app/page.tsx.** This shows how a route composes sections, shared components, links, and service data.
3. **Read frontend/src/data/services.ts.** This is the single source for service titles, URLs, summaries, topics, and reflection notes.
4. **Compare frontend/src/app/services/page.tsx and frontend/src/app/services/[slug]/page.tsx.** The first lists the data; the second renders an individual record based on its URL slug.
5. **Inspect frontend/src/components/site-chrome.tsx.** This contains the shared header/footer and mobile navigation.
6. **Explore frontend/src/components/horoscope-explorer.tsx.** Look for the "use client" directive and useState; these control browser-side sign selection.
7. **Explore frontend/src/components/consultation-form.tsx.** It uses browser form constraints and React state for the demo confirmation.
8. **Read frontend/src/app/globals.css.** This is where color tokens, typography, component layout, breakpoints, and animation rules are maintained.
9. **Review frontend/src/config/contact.ts and frontend/next.config.ts.** These show the unconnected WhatsApp placeholder/helper and the app’s framework/build settings.

When changing a page, prefer the shared service data and components where they already apply. Keep the visible language aligned with the current behavior: do not describe the demo form as a live booking or invent business details.

## Offline birthplace dataset

AstroPrism includes a reduced, browser-loadable GeoNames `cities1000` dataset at `frontend/public/data/birth-chart/geonames-cities1000.json`. It contains place names, ASCII names, country and first-level administrative region labels/codes, WGS84 latitude/longitude, and IANA timezone identifiers. The source archive and GeoNames lookup files were downloaded on 2026-12-14; the packaged JSON contains 172,403 valid place records. The data is separate from the birth-chart calculation modules and supports local lookup without a live geocoding request.

**Attribution:** Place-name and coordinate data © [GeoNames](https://www.geonames.org/), licensed under [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/). GeoNames provides data as-is; city coordinates and timezone mappings represent the listed settlement and may not identify an exact address or local historical practice.
