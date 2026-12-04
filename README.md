# AutoPR

**AutoPR** is an autonomous AI software engineering platform for GitHub. Select an open GitHub issue or describe a task in plain English, and AutoPR retrieves relevant codebase context, generates minimal code edits and tests, verifies everything inside an isolated Docker sandbox, and opens a GitHub Pull Request only after tests pass.

![AutoPR Live Execution Console](docs/screenshots/08-job-live-console.png)

> **End-User Documentation:** Looking for a step-by-step product walkthrough with screenshots? Read the **[User Manual (Markdown)](docs/USER_MANUAL.md)**, open the **[Interactive Web Guide](docs/USER_MANUAL.html)**, or download the **[PDF User Manual](docs/AutoPR_User_Manual.pdf)**.

---

## Table of Contents

- [Key Features](#key-features)
- [How AutoPR Works](#how-autopr-works)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [1. Backend Setup](#1-backend-setup)
  - [2. Environment Variables](#2-environment-variables)
  - [3. Database & Migrations](#3-database--migrations)
  - [4. Build Docker Sandbox Images](#4-build-docker-sandbox-images)
  - [5. Frontend Setup](#5-frontend-setup)
  - [6. Run the Application](#6-run-the-application)
- [Repository Configuration (`.autopr.yml`)](#repository-configuration-autopryml)
- [API Overview](#api-overview)
- [Testing & Code Quality](#testing--code-quality)
- [Documentation](#documentation)

---

## Key Features

- **GitHub OAuth & Repository Sync:** Connect via GitHub OAuth (`read:user`, `user:email`, `repo`, `admin:repo_hook`) with encrypted token storage, sync public and private repositories, and toggle individual repositories **ON** or **OFF**.
- **Issue-Driven or Plain-English Tasks:** Launch jobs directly from open GitHub issues or write custom instructions with acceptance criteria.
- **Automatic Stack Detection:** Detects **Python**, **Django**, **FastAPI**, **Node.js**, **React**, **Vue**, and **Angular** projects (including monorepo subfolders such as `backend/` and `frontend/`).
- **Isolated Docker Sandboxes:** Executes test suites inside disposable containers (`autopr-sandbox-python:latest` and `autopr-sandbox-node:latest`) with external network egress disabled (`--network=none`), dropped Linux capabilities (`--cap-drop=ALL`), and enforced CPU/memory caps.
- **Test-Driven Retries:** Automatically feeds test tracebacks and patch errors back to the AI (`openai/gpt-oss-120b` via Groq) for up to **3 attempts** per job. No branch or PR is pushed unless tests pass.
- **`@autopr` PR Comment Loops:** Mention `@autopr` in any open AutoPR Pull Request comment on GitHub to trigger a verified follow-up commit on the same PR branch via webhooks.
- **Real-Time Telemetry & Diff Explorer:** Stream live worker logs across a 6-stage pipeline, inspect multi-file unified diffs, and track per-attempt token usage, latency, and cost against a hard **\$1.00 per-job cost cap**.
- **Billing, Quotas & Built-In Assistant:** Track plan limits (daily/concurrent jobs), credit balances, itemized usage records, and ask product questions via the RAG-powered **AutoPR Assistant** (`Chroma` + `HuggingFace` embeddings + `Groq`).

---

## How AutoPR Works

Every autonomous job runs asynchronously on Celery through six tracked stages:

1. **Cloning (`cloning`):** Clones the target repository into an isolated job workspace (or checks out the existing PR branch for `@autopr` follow-up jobs).
2. **Analyzing (`analyzing`):** Detects the runtime profile (or reads `.autopr.yml`), sets up dependencies into an isolated per-job volume when a supported manifest or custom `install` command is configured, and retrieves relevant source files by scanning the repository tree.
3. **Coding (`coding` / `retrying`):** Synthesizes structured file edits and tests using Groq (`openai/gpt-oss-120b`), then applies the patch locally.
4. **Testing (`testing`):** Runs `pytest`, `manage.py test`, `vitest`, `jest`, or `node --test` inside an offline Docker container (`--network=none`). Failures reset the workspace and retry up to 3 attempts.
5. **Pushing (`pushing`):** Pushes the verified branch to GitHub once tests pass.
6. **PR Opened (`pr_opened`):** Opens a new GitHub Pull Request (or posts a commit update comment on an existing PR) and records itemized token and billing usage.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend & API** | Python 3.12, Django, Django REST Framework, SimpleJWT, Cryptography (Fernet) |
| **Async Workers** | Celery, Redis |
| **Database** | PostgreSQL 16 (via `docker-compose.yaml`) |
| **AI & RAG** | Groq API (`openai/gpt-oss-120b`), LangChain, ChromaDB, HuggingFace `all-MiniLM-L6-v2` |
| **Sandboxing** | Docker (`python:3.12-slim` & `node:20-slim` with `--network=none`) |
| **Frontend** | React 19, Vite 8, Tailwind CSS 4, Lucide Icons, Lenis |
| **Tooling** | Ruff, Black, Pre-commit, Oxlint |

---

## Project Structure

```text
PR Agent/
├── apps/
│   ├── accounts/          # GitHub OAuth, encrypted token storage, JWT user endpoints
│   ├── ai_assistant/      # RAG knowledge base indexing and Q&A endpoint
│   ├── billing/           # Plans, credit balances, and per-job usage tracking
│   ├── jobs/              # Job lifecycle, AST/file retrieval, Groq client, Docker sandbox, analytics
│   ├── pull_request/      # PR synchronization, comments, and GitHub webhook handler
│   └── repo/              # GitHub repository sync, active toggles, and issue fetching
├── config/                # Django settings, root URL routing, Celery configuration
├── data/                  # Product knowledge PDF for the RAG assistant
├── docs/                  # User Manual (Markdown, HTML, PDF) and UI screenshots
├── frontend/              # React + Vite SPA workspace & dashboard
├── docker-compose.yaml    # PostgreSQL 16 service definition
├── Dockerfile.sandbox     # Legacy base Python sandbox Dockerfile
├── Dockerfile.sandbox.python
├── Dockerfile.sandbox.node
├── manage.py
├── pyproject.toml         # Black & Ruff configuration
├── requirements.txt       # Core Python dependencies
└── requirements-rag.txt   # Optional RAG assistant dependencies
```

---

## Getting Started

### Prerequisites

- **Python 3.12+**
- **Node.js 20+** and **npm**
- **Docker** (required for PostgreSQL via Compose and sandboxed test execution)
- **Redis** (running locally on port `6379` or configured via `CELERY_BROKER_URL`)
- **GitHub OAuth App** and **Groq API Key**

### 1. Backend Setup

```bash
# Create and activate a virtual environment
python -m venv venv
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# macOS / Linux:
# source venv/bin/activate

# Install core backend dependencies
pip install -r requirements.txt

# Optional: install dependencies for the AutoPR Assistant (RAG)
pip install -r requirements-rag.txt
```

### 2. Environment Variables

Create a `.env` file in the project root with the variables below (if a `.env.example` template is present, copy it first with `Copy-Item .env.example .env` in PowerShell or `cp .env.example .env` on macOS/Linux):

| Variable | Description | Example / Default |
| --- | --- | --- |
| `SECRET_KEY` | Django secret key | `change-me-in-production` |
| `DEBUG` | Enable Django debug mode | `True` |
| `ALLOWED_HOSTS` | Comma-separated allowed hostnames | `127.0.0.1,localhost` |
| `DATABASE_URL` | PostgreSQL connection URL | `postgres://autopr:<password>@localhost:5433/autopr` |
| `CELERY_BROKER_URL` | Redis broker URL for Celery | `redis://localhost:6379/0` |
| `CELERY_RESULT_BACKEND` | Redis backend for task results | `redis://localhost:6379/0` |
| `GITHUB_CLIENT_ID` | GitHub OAuth application Client ID | *(required)* |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth application Client Secret | *(required)* |
| `GITHUB_REDIRECT_URI` | GitHub OAuth callback URL | `http://localhost:8000/api/auth/github/callback/` |
| `GITHUB_WEBHOOK_SECRET` | Secret used to verify `X-Hub-Signature-256` | *(required)* |
| `TOKEN_ENCRYPTION_KEY` | Fernet key for encrypting stored GitHub tokens | *(required)* |
| `WEBHOOK_BASE_URL` | Public ngrok/tunnel base URL for GitHub webhooks | `https://your-tunnel.ngrok-free.dev` |
| `GROQ_API_KEY` | Groq API key for code/test synthesis and assistant | *(required)* |
| `RAG_ENABLED` | Enable the AI Assistant Q&A endpoint | `True` |

### 3. Database & Migrations

Start PostgreSQL using Docker Compose and apply Django migrations:

```bash
docker compose up -d
python manage.py migrate
```

### 4. Build Docker Sandbox Images

Build the isolated Python and Node.js runner images used to execute tests safely:

```bash
docker build -f Dockerfile.sandbox.python -t autopr-sandbox-python:latest .
docker build -f Dockerfile.sandbox.node -t autopr-sandbox-node:latest .
```

### 5. Frontend Setup

Build the production bundle (served by Django at `/`) or run the Vite dev server during development:

```bash
cd frontend
npm install
npm run build
cd ..
```

### 6. Run the Application

Start the Django server, a single Celery worker, and an `ngrok` tunnel (for GitHub webhooks) in separate terminals:

```bash
# Terminal 1: Django backend API & built frontend
python manage.py runserver

# Terminal 2: Single Celery worker (use --pool=solo on Windows to avoid prefork PermissionError)
celery -A config worker -l info --pool=solo

# Terminal 3: Expose localhost:8000 for GitHub webhooks (@autopr comments & PR sync)
ngrok http 8000

# Terminal 4 (optional, for frontend development with HMR at /static/)
cd frontend && npm run dev
```

After starting `ngrok`, copy its HTTPS forwarding URL into `WEBHOOK_BASE_URL` in `.env` (and add the host to `ALLOWED_HOSTS` if needed), then restart Django and re-sync your repositories so GitHub webhooks register against the active tunnel.

> **Important (GitHub OAuth):** Always open **`http://localhost:8000`** in your browser rather than `http://127.0.0.1:8000`. Using a different host than `GITHUB_REDIRECT_URI` (`localhost`) breaks the session cookie and causes a GitHub OAuth state mismatch.
>
> **Windows Celery Note:** Run only **one** worker process with `--pool=solo` on Windows; Celery's default `prefork` pool is unsupported on Windows and fails with `PermissionError`. On macOS/Linux, `celery -A config worker -l info` can be used.

*(Optional)* If `RAG_ENABLED=True`, build the Chroma vector index for the AutoPR Assistant:

```bash
python manage.py build_rag_index
```

---

## Repository Configuration (`.autopr.yml`)

Repositories work out of the box with automatic stack detection. To customize setup, test commands, or container resources, add a `.autopr.yml` (or `.autopr.yaml`) file to your target repository root:

```yaml
runtime: python          # "python" or "node"
subdir: backend          # Monorepo subfolder (optional)
install: pip install -r requirements-dev.txt
test: pytest -q
memory: 1g               # Allowed: 512m, 1g, 1536m, 2g
timeout: 180             # Seconds (30 to 600)
env:
  APP_ENV: test
```

---

## API Overview

| Prefix / Endpoint | Purpose |
| --- | --- |
| `/api/auth/github/login/`, `/callback/`, `/disconnect/`, `/refresh/` | GitHub OAuth flow, disconnect, and JWT refresh |
| `/api/me/` | Authenticated user profile and GitHub status |
| `/api/repos/`, `/sync/`, `/<id>/`, `/<id>/issues/` | Sync repos, toggle ON/OFF, fetch open GitHub issues |
| `/api/jobs/`, `/<id>/`, `/events/`, `/stream/`, `/diff/`, `/cost/`, `/cancel/` | Create, stream, inspect, and cancel autonomous jobs |
| `/api/analytics/` | Aggregated KPIs, distribution buckets, repo health, and model telemetry |
| `/api/pull-requests/`, `/sync/`, `/<id>/`, `/<id>/comments/` | PR status sync, metadata, and review comment history |
| `/api/billing/balance/`, `/api/billing/usage/` | Plan quotas, credit balance, and itemized usage records |
| `/api/webhooks/github/` | GitHub webhook receiver for `pull_request` and `@autopr` comments |
| `/api/assistant/ask/` | RAG-backed product assistant Q&A endpoint |
| `/api/health/` | Unauthenticated health check endpoint |

---

## Testing & Code Quality

```bash
# Run Django backend unit tests
python manage.py test

# Lint and format check (Python — scoped to apps/ and config/ to skip workspaces/)
ruff check apps config
black --check apps config

# Lint frontend
cd frontend && npm run lint
```

---

## Documentation

- **[User Manual (Markdown)](docs/USER_MANUAL.md)** — Full step-by-step guide with screenshots
- **[User Manual (HTML)](docs/USER_MANUAL.html)** — Printable single-page documentation with sidebar navigation
- **[User Manual (PDF)](docs/AutoPR_User_Manual.pdf)** — 17-page formatted PDF guide ready to share
- **[Definition of Done (Markdown)](docs/DEFINITION_OF_DONE.md)** | **[PDF](docs/AutoPR_Definition_of_Done.pdf)** — Completion criteria across Coded, Tested, Reviewed, and Documented gates
