# JobBoard web app (frontend)

A React single-page app on top of the microservices platform. People sign in with **Keycloak**, and each role gets its own space: candidates look for jobs and follow their applications, recruiters run the hiring pipeline, and administrators also watch the platform. Every business call goes through the **API Gateway** (`/api/**`) with the user's token. The gateway checks the role before routing, so the frontend also shows Eureka discovery, Feign checks, circuit breakers, the outbox, RabbitMQ events and the e-mail notifications working together.

![Pipeline board](docs/screenshots/pipeline.png)

## Who sees what

Sign in with one of the demo accounts. They all use the password `password`. **Create an account** on the sign-in page always makes a candidate.

| Account | Starts on | Pages |
|---|---|---|
| Visitor (not signed in) | **Open positions** | the public list of open jobs, with "Sign in to apply" |
| `candidate@jobboard.local` | **Find a job** | Find a job · My applications · My profile |
| `recruiter@jobboard.local` | **Pipeline** | Pipeline · Jobs · Candidates · Interviews · Notifications |
| `admin@jobboard.local` | **Pipeline** | the recruiter pages + **System**, plus Delete buttons and test e-mails |

Opening another role's page shows "This page isn't for your account" with a link back. That is only the friendly side: the gateway refuses the API calls with `403` anyway.

### Candidate space

| Page | What the candidate does | Calls |
|---|---|---|
| **Find a job** | browse open jobs by category, apply with a short message; jobs already applied to show their status | `GET /api/jobs`, `POST /api/applications/me` |
| **My applications** | follow each application on a progress tracker; withdraw it while no decision is made | `GET /api/applications/me`, `PATCH /api/applications/me/{id}/withdraw` |
| **My profile** | name and address (required before the first application); the e-mail is the sign-in address | `GET`/`PUT /api/candidates/me` |

| Applying | Following applications |
|---|---|
| ![Apply drawer](docs/screenshots/candidate-apply.png) | ![My applications](docs/screenshots/candidate-applications.png) |

### Recruiter desk

| Page | What you can do | Services used |
|---|---|---|
| **Pipeline** | Kanban board of every application, one column per status. Drag a card or pick a status on the card to move it; each move sends `PATCH /api/applications/{id}`, which triggers an e-mail. Create applications, filter by job, and load a demo data set with one click. | ms-application, ms-candidate, ms-job |
| **Jobs** | Browse postings by category, add categories, post and edit jobs, open or close a job. Shows the application count per job. | ms-job (+ ms-application) |
| **Candidates** | Searchable list with address and latest application status. Add and edit candidates. | ms-candidate (+ ms-application) |
| **Interviews** | Agenda grouped by day. Schedule an interview for an application in progress, cancel with a reason, open the meeting link. | ms-interview (+ the others for names) |
| **Notifications** | The e-mails sent by ms-notification, newest first, with the event payload. | ms-notification |
| **System** (admin) | Live health of the eight services (checked every 10 s) and the instances registered in Eureka. | every service, Eureka |

Errors come straight from the services and say how to fix them. A duplicate application shows the 409 message from ms-application; a stopped service shows the gateway's 503 fallback and which service to start.

| Public job board | A recruiter opening an admin page |
|---|---|
| ![Open positions](docs/screenshots/visitor-jobs.png) | ![Refused](docs/screenshots/role-refused.png) |

## Run it

Prerequisites:
- **Node.js 20+**
- the backend running (see the [root README](../README.md#5-start-the-backend))
- **Keycloak** started from `Backend/` with `docker compose up -d keycloak`, which imports the `jobboard` realm

```bash
cd Frontend
npm install
npm run dev
```

Open http://localhost:5173 and click **Sign in**. As a recruiter with an empty board, click **Load demo data**. It creates 3 categories, 5 jobs, 6 candidates and 8 applications through the API, and it is safe to click twice because existing records are reused.

If Keycloak isn't running, visitors still see the open jobs, and the sign-in buttons say that sign-in is offline.

The Vite dev server proxies the calls, so the browser never needs CORS:

| Browser path | Goes to |
|---|---|
| `/api/**`, `/ms-notification/**` | API Gateway (`VITE_GATEWAY_URL`, default `http://127.0.0.1:8080`) |
| `/svc/health/<service>` | that service's `/actuator/health` (or `/health` for Node and Python) |
| `/svc/eureka` | Eureka registry `http://127.0.0.1:8761/eureka/apps` |

The browser talks to Keycloak directly (`VITE_KEYCLOAK_URL`, default `http://localhost:8180`, realm `jobboard`, client `jobboard-frontend`). Copy `.env.example` to `.env.local` to change any of these.

### Production build

```bash
npm run build      # type-checks, then writes dist/
npm run preview    # serves dist/ on http://localhost:4173 with the same proxy
```

When serving `dist/` from another web server, forward `/api/` to the gateway the same way (for example an nginx `location /api/ { proxy_pass http://api-gateway:8080; }`), and add the site's URL to the `jobboard-frontend` client's redirect URIs in Keycloak.

## How sign-in works

1. [`keycloak-js`](https://www.keycloak.org/securing-apps/javascript-adapter) runs the OpenID Connect authorization-code flow with PKCE against the public client `jobboard-frontend`. On page load it quietly checks for an existing session (`silent-check-sso.html`).
2. The realm roles in the token (`ADMIN`, `RECRUITER`, `CANDIDATE`) decide the home page and the navigation ([`src/auth/roles.ts`](src/auth/roles.ts)). [`RequireRole`](src/auth/RequireRole.tsx) guards each area.
3. [`api/client.ts`](src/api/client.ts) refreshes the token when needed and sends it as `Authorization: Bearer …` on every call.
4. The gateway validates the token and applies the role rules. For candidates it forwards their e-mail to the services, which return only their own profile and applications.

## Test

```bash
npm run typecheck  # TypeScript, strict mode
npm test           # Vitest + Testing Library (jsdom)
```

The tests cover:
- reading roles from a Keycloak token and choosing the home page;
- the route guard (allowed role, other role, visitor sent to sign-in, Keycloak down);
- the navigation shown to each role;
- the bearer header;
- API error messages, including the gateway fallback, 401/403 and network failures;
- pipeline grouping and the Pipeline page;
- the candidate's application tracker.

CI runs all three commands on every push.

## How it is built

- **React 18 + TypeScript + Vite 6**, React Router 6, `keycloak-js` 25. No UI kit: one hand-written stylesheet (`src/styles/`) built on design tokens.
- **Typography:** Bricolage Grotesque for headings and Atkinson Hyperlegible for text, self-hosted through Fontsource.
- **Look:** a recruiter's desk. The background is ledger-green paper, applications are index cards with a status-coloured tab, final decisions get a rubber stamp, and the active page is marked with a highlighter.
- **Accessibility:**
  - Every drag action also has a keyboard path (the status menu on each card).
  - Drawers close with Esc and give focus back to where it was.
  - Labels are visible or available to screen readers.
  - Focus rings are visible, and `prefers-reduced-motion` is respected.
  - The layout works on mobile.

```text
src/
├── api/          # client.ts (fetch, bearer token, error parsing), endpoints.ts, types.ts
├── auth/         # AuthProvider (keycloak-js), AuthContext, RequireRole, roles
├── components/   # Shell (role-aware sidebar), Drawer, Toast, Notice/Empty/StatusPill, Icon
├── lib/          # pipeline columns, formatting, useResource hook, demo data loader
├── pages/        # JobBoard, MyApplications, Profile (candidate); Pipeline, Jobs, Candidates,
│                 # Interviews, Notifications (desk); System (admin)
├── styles/       # tokens.css (colours, type scale, spacing), app.css
└── test/         # Vitest suites
```

## Limitations

- Candidates see an application's "Interview" status but not the interview slot; slots are listed for recruiters only.
- The System page checks the default ports (8080 to 8085, 8761, 8888). Services started on other ports still appear in the Eureka table.
