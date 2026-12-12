# Q.core architecture (high level)

Q.core is a fork of [Onyx](https://github.com/onyx-dot-app/onyx), an open
source AI chat and enterprise search platform. Q.core keeps the Onyx core and
adds its own brand, features and apps on top.

- `main` mirrors upstream Onyx.
- `staging` holds the Q.core work before the last upstream merge.
- `development` is `main` merged with the Q.core work. Do new work here.

For a deeper map of each Onyx feature, read `.agents/feature-map/` (start at
`INDEX.md` and `ARCHITECTURE.md`).

---

## System overview

```mermaid
flowchart LR
    subgraph Clients
        B[Browser]
        M[Mobile app<br/>Expo / React Native]
        D[Desktop app<br/>Tauri]
    end

    B & M & D --> N[nginx<br/>:80 / :3000]

    N -- "/api, SAML, SCIM" --> API[API server<br/>FastAPI]
    N -- "/mcp" --> MCP[MCP server]
    N -- "everything else" --> WEB[Web server<br/>Next.js]
    WEB -- "server-side calls" --> API

    API --> PG[(Postgres)]
    API --> OS[(OpenSearch)]
    API --> R[(Redis)]
    API --> FS[(File store<br/>S3-compatible)]
    API --> IMS[Inference model server]
    API --> LLM[LLM providers<br/>OpenAI, Anthropic, ...]

    BG[Celery workers + beat] --> PG
    BG --> OS
    BG --> R
    BG --> FS
    BG --> XMS[Indexing model server]
    BG --> SRC[Data sources<br/>Drive, Slack, Confluence, ...]

    MCP --> API
```

---

## Processes

All processes run as containers in `deployment/docker_compose/docker-compose.yml`.

| Process (Compose service) | Code | Job |
|---|---|---|
| `nginx` | `deployment/data/nginx/` | The single entry point. Routes `/api` to the API server, `/mcp` to the MCP server, and all other paths to the web server. Q.core adds the `/api/downloads` route for the app download page. |
| `web_server` | `web/` (Next.js, React, Tailwind) | The browser UI: chat, agents, projects, settings, the admin panel and the Q.core marketing pages. |
| `api_server` | `backend/onyx/main.py` (FastAPI) | Every `/api` route. A chat turn (retrieval, tool calls, LLM streaming) runs here. It runs the database migrations when it starts. |
| `background` | `backend/onyx/background/celery/` | Celery workers and the beat scheduler: connector indexing, permission sync, pruning, deletion, user file processing, scheduled tasks and the Q.core agent workflow tasks. |
| `inference_model_server` | `backend/model_server/` | Embeds queries for search. |
| `indexing_model_server` | `backend/model_server/` | Embeds document chunks during indexing. |
| `mcp_server` | `backend/onyx/mcp_server_main.py` | Exposes Q.core as an MCP server. It sends each call on to the API server. |
| `relational_db` | Postgres 15 | The source of truth. |
| `opensearch` | OpenSearch 3 | The search index. |
| `cache` | Redis 7 | The Celery broker, locks and the chat stream buffer. |
| `minio` and an S3-compatible object store | SeaweedFS / MinIO | The file store. The `s3-filestore` profile starts them, and `env.template` turns that profile on. |

The optional `webhook` profile adds `webhook_server`.

---

## Data stores

| Store | What it holds |
|---|---|
| **Postgres** | Users, chats, agents, connectors, credentials, settings and all Q.core tables. Alembic migrations live in `backend/alembic/versions/`. |
| **OpenSearch** | Document chunks, their vectors and a copy of each document's access list. |
| **Redis** | Celery queues and results, locks, sessions, and the buffer that lets a chat stream resume. |
| **File store** | Uploaded files, staged ingestion batches and connector checkpoints. The default is the bundled S3-compatible store (`FILE_STORE_BACKEND=s3`). Set `FILE_STORE_BACKEND=postgres` and remove `s3-filestore` from `COMPOSE_PROFILES` to keep files in Postgres. |

---

## Main flows

### 1. Ingestion: from a data source to the search index

```mermaid
sequenceDiagram
    participant Admin
    participant API as API server
    participant BG as Celery workers
    participant Src as Data source
    participant XMS as Indexing model server
    participant OS as OpenSearch
    participant PG as Postgres

    Admin->>API: Add a connector and its credential
    API->>PG: Save the connector
    BG->>Src: Fetch documents (on a schedule)
    BG->>BG: Split into chunks
    BG->>XMS: Embed the chunks
    BG->>OS: Write chunks, vectors and access lists
    BG->>PG: Save document rows and progress
```

### 2. A chat turn

```mermaid
sequenceDiagram
    participant U as User
    participant WEB as Web / mobile
    participant API as API server
    participant OS as OpenSearch
    participant LLM as LLM provider
    participant PG as Postgres

    U->>WEB: Send a message
    WEB->>API: POST /api/chat/... (streaming)
    API->>LLM: Prompt with the agent's tools
    LLM-->>API: Tool call (for example, internal search)
    API->>OS: Search with the user's access filter
    OS-->>API: Matching chunks
    API->>LLM: Results as context
    LLM-->>API: Answer tokens
    API-->>WEB: Stream tokens and citations
    API->>PG: Save the messages, and the Q.core telemetry
```

---

## What Q.core adds to Onyx

### Features

| Feature | Backend | Web | Tables |
|---|---|---|---|
| **Agent workflows**: run an agent on a schedule or when new documents arrive, with run history | `backend/onyx/server/features/agent_workflows/`, Celery tasks in `backend/onyx/background/celery/tasks/agent_workflows/` | The Workflow section of the agent editor, run buttons in the agent catalog, `/admin/workflows` | `agent_workflow`, `agent_workflow_run` |
| **Shared workspaces**: groups of users that share projects and chats | `backend/onyx/server/features/workspaces/` | The Workspaces section of the sidebar, `/app/workspaces/[id]` | `shared_workspace*` |
| **Insights**: LLM usage telemetry, spending, budget caps and alerts | `backend/onyx/server/insights/`, `backend/onyx/db/insights.py` | `/admin/insights/*` | `llm_telemetry_event`, `insights_budget_cap`, `insights_alert_rule` |
| **Brains**: per-project and per-user knowledge activity | `backend/onyx/server/insights/brain_api.py`, `backend/onyx/db/brain.py` | `/admin/knowledge/project-brains`, `/admin/knowledge/user-brains`, `/app/persona` | `brain_event` and config tables |
| **Knowledge graph settings** | Onyx's `/admin/kg` API | `/admin/kg` | Onyx's KG tables |

The agent workflow tasks use the Celery beat schedule
(`backend/onyx/background/celery/tasks/beat_schedule.py`):
`dispatch-due-agent-workflows` runs every 30 seconds and
`check-new-docs-agent-workflows` every 60 seconds. A workflow run calls the
normal chat engine (`run_chat_turn`).

Chat telemetry for Insights and Brains is recorded when a chat response is
saved (`backend/onyx/chat/persistence.py` calls
`record_chat_response_telemetry` in `backend/onyx/db/brain.py`).

### Brand and UI

- Q.core logo, wordmark and "Powered by Arquon" badge (`web/lib/opal/src/logos/`,
  `web/src/lib/app/components/Logo.tsx`).
- Fonts: Host Grotesk, Newsreader and JetBrains Mono (`web/src/app/layout.tsx`).
- Theme presets, the Q.core preloader, the sidebar skin and the chat
  background (`web/src/app/globals.css`, `web/src/providers/WorkspaceThemeProvider.tsx`).
- The workspace dock, app launcher and theme switcher in the app and admin
  headers (`web/src/layouts/chromes/`).
- Marketing pages: `/`, `/platform`, `/solutions`, `/security`,
  `/ai-token-economics`, `/downloads` and others (`web/src/components/marketing/`).

### Apps

| App | Code | Notes |
|---|---|---|
| Mobile (Android, iOS) | `mobile/` | Expo / React Native. Onyx's app with the Q.core brand, the Android local-HTTP and login fixes. Built in CI by `.github/workflows/build-mobile.yml` and EAS (`mobile/eas.json`). |
| Desktop | `desktop/` | Tauri. Still has the Onyx brand; the Q.core icons are in the repo. |

---

## Repository layout

| Path | Contents |
|---|---|
| `backend/onyx/` | The Python backend: API routes (`server/`), chat engine (`chat/`), connectors (`connectors/`), database access (`db/`), Celery tasks (`background/`). |
| `backend/ee/` | Enterprise Edition features. |
| `backend/alembic/` | Database migrations. |
| `backend/model_server/` | The embedding model servers. |
| `web/src/` | The Next.js app: routes (`app/`), page views (`views/`), feature sections (`sections/`), hooks and services (`lib/`). |
| `web/lib/opal/` | Opal, the shared UI component library. |
| `web/lib/shared/` | Design tokens and API types shared with the mobile app. |
| `mobile/` | The mobile app. |
| `desktop/` | The desktop app. |
| `deployment/` | Docker Compose, Helm charts and nginx config. |
| `docs/` | Q.core developer guides. See `docs/run-locally-with-docker.md`. |
