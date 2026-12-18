# JobBoard recruiter desk (frontend)

A React single-page app for recruiters that runs on top of the microservices platform. Every business call goes through the **API Gateway** (`/api/**`), so the frontend shows the whole architecture working together: Eureka discovery, Feign checks, circuit breakers, the outbox, RabbitMQ events and the e-mail notifications.

![Pipeline board](docs/screenshots/pipeline.png)

## What it does

| Page | What you can do | Services used |
|---|---|---|
| **Pipeline** | Kanban board of every application, one column per status. Drag a card or pick a status on the card to move it; each move sends `PATCH /api/applications/{id}`, which triggers an e-mail. Create applications, filter by job, and load a demo data set with one click. | ms-application, ms-candidate, ms-job |
| **Jobs** | Browse postings by category, add categories, post and edit jobs, open or close a job, delete. Shows the application count per job. | ms-job (+ ms-application) |
| **Candidates** | Searchable list with address and latest application status. Add, edit, delete. | ms-candidate (+ ms-application) |
| **Interviews** | Agenda grouped by day. Schedule an interview for an application in progress, cancel with a reason, open the meeting link. | ms-interview (+ the others for names) |
| **Notifications** | The e-mails sent by ms-notification, newest first, with the event payload. Send a test e-mail. | ms-notification |
| **System** | Live health of the eight services (checked every 10 s) and the instances registered in Eureka. | every service, Eureka |

Errors come straight from the services and say how to fix them. A duplicate application shows the 409 message from ms-application; a stopped service shows the gateway's 503 fallback and which service to start.

| New application, duplicate refused | Jobs |
|---|---|
| ![New application drawer](docs/screenshots/new-application.png) | ![Jobs](docs/screenshots/jobs.png) |

| Candidates | Notifications |
|---|---|
| ![Candidates](docs/screenshots/candidates.png) | ![Notifications](docs/screenshots/notifications.png) |

## Run it

Prerequisites: **Node.js 20+** and the backend running (see the [root README](../README.md#5-start-the-backend)). At minimum you need Eureka, the API Gateway and the services behind the pages you open.

```bash
cd Frontend
npm install
npm run dev
```

Open http://localhost:5173. If the board is empty, click **Load demo data**: it creates 3 categories, 5 jobs, 6 candidates and 8 applications through the API. It is safe to click twice, because existing records are reused.

The Vite dev server proxies the calls, so the browser never needs CORS:

| Browser path | Goes to |
|---|---|
| `/api/**`, `/ms-notification/**` | API Gateway (`VITE_GATEWAY_URL`, default `http://127.0.0.1:8080`) |
| `/svc/health/<service>` | that service's `/actuator/health` (or `/health` for Node and Python) |
| `/svc/eureka` | Eureka registry `http://127.0.0.1:8761/eureka/apps` |

To point at another machine, copy `.env.example` to `.env.local` and change the two URLs.

### Production build

```bash
npm run build      # type-checks, then writes dist/
npm run preview    # serves dist/ on http://localhost:4173 with the same proxy
```

When serving `dist/` from another web server, forward `/api/` to the gateway the same way (for example an nginx `location /api/ { proxy_pass http://api-gateway:8080; }`).

## Test

```bash
npm run typecheck  # TypeScript, strict mode
npm test           # Vitest + Testing Library (jsdom)
```

The tests cover:
- the API client: error messages from Spring ProblemDetail, FastAPI and Express, the gateway's degraded fallback, and network failures;
- the pipeline grouping;
- the Pipeline page: rendering the columns, moving a card through the status menu (checks the PATCH sent and the toast), the empty state, and the unreachable-gateway message.

CI runs all three commands on every push.

## How it is built

- **React 18 + TypeScript + Vite 6**, React Router 6. No UI kit: one hand-written stylesheet (`src/styles/`) built on design tokens.
- **Typography:** Bricolage Grotesque for headings and Atkinson Hyperlegible for text, self-hosted through Fontsource (no external requests).
- **Look:** a recruiter's desk. The background is ledger-green paper, applications are index cards with a status-coloured tab, final decisions get a rubber stamp (Hired, Rejected, Withdrawn), and the active page is marked with a highlighter.
- **Accessibility:**
  - Every drag action also has a keyboard path (the status menu on each card).
  - Drawers close with Esc and give focus back to where it was.
  - Labels are visible or available to screen readers.
  - Focus rings are visible, and `prefers-reduced-motion` is respected.
  - The layout works on mobile.

```text
src/
├── api/          # client.ts (fetch + error parsing), endpoints.ts (one object per service), types.ts
├── components/   # Shell (sidebar), Drawer, Toast, Notice/Empty/StatusPill, Icon
├── lib/          # pipeline columns, formatting, useResource hook, demo data loader
├── pages/        # Pipeline, Jobs, Candidates, Interviews, Notifications, System
├── styles/       # tokens.css (colours, type scale, spacing), app.css
└── test/         # Vitest suites
```

## Limitations

- No login yet. The gateway routes are open in the default profile. With the Keycloak workshop profile you would add an OIDC login and send the bearer token from `api/client.ts`.
- The System page checks the default ports (8080 to 8085, 8761, 8888). Services started on other ports still appear in the Eureka table.
