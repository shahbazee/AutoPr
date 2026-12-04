# AutoPR — Definition of Done (DoD)

A task in **AutoPR** counts as **Done** only when it meets every required standard across four gates: **Coded**, **Tested**, **Reviewed**, and **Documented**. No task, feature, bug fix, or Pull Request is considered complete until all applicable checks pass.

---

## Summary of Completion Gates

| Gate | Core Requirement | Key Verification |
| --- | --- | --- |
| **1. Coded** | Clean, minimal, standards-compliant implementation | Matches acceptance criteria; passes `ruff`, `black`, and `oxlint`; no secrets or debug leftovers |
| **2. Tested** | Automated tests written, executed, and passing | Backend unit tests (`python manage.py test`), sandbox tests (`--network=none`), frontend build (`npm run build`) |
| **3. Reviewed** | Code diff, security, and behavior verified | Diff inspected, security & cost safeguards checked, PR approved and CI/checks green |
| **4. Documented** | User, developer, and API docs updated | Updated `README.md`, `docs/` manuals, `.env` docs, `.autopr.yml` notes, and clear PR summary |

---

## 1. Coded (Implementation Standards)

A task is **Coded** only when the implementation is complete, clean, and follows the repository's rules:

- **Acceptance Criteria Met:** All functional requirements from the GitHub issue or task description are implemented cleanly without unrelated edits.
- **Minimal & Maintainable Changes:** Changes are scoped to the task, with no duplicated logic, dead code, commented-out blocks, or leftover debug prints (`print()`, `console.log()`).
- **Python Style & Formatting (`pyproject.toml` / `.pre-commit-config.yaml`):**
  - Follows PEP 8 with a **79-character line limit** (`[tool.black]` and `[tool.ruff]` targeting `py312`).
  - Passes `ruff check .` (rules `E`, `W`, `F`, `I`, `N`) and `black --check .` with zero errors.
- **Frontend Style & Build (`frontend/`):**
  - React components follow Hooks rules and export guidelines enforced by `npm run lint` (`oxlint`).
  - Production bundle compiles cleanly via `npm run build` (`vite build`) without warnings or broken imports.
- **Database & Configuration Safety:**
  - Any Django model changes include generated migrations (`python manage.py makemigrations`) checked into version control.
  - No hardcoded API keys, OAuth secrets, encryption keys, or tokens—all credentials are read from environment variables via `.env` / `config/settings.py`.
- **Error Handling & Security:**
  - External API calls (GitHub, Groq) and subprocess/Docker calls handle timeouts and errors gracefully.
  - Authentication (`IsAuthenticated`, ownership checks like `IsJobOwner`) and webhook signature verification (`X-Hub-Signature-256`) are preserved.

---

## 2. Tested (Verification Standards)

A task is **Tested** only when automated tests verify both expected behavior and edge cases—never assumed to work without running checks:

- **Unit & Regression Tests:**
  - New features include unit tests covering happy paths, invalid inputs, and edge cases.
  - Bug fixes include a regression test that fails before the fix and passes after the fix.
- **Backend Test Suite:**
  - `python manage.py test` passes cleanly (all existing and newly added tests pass with no skipped assertions).
- **Isolated Docker Sandbox Verification (for AutoPR Job Pipeline Changes):**
  - Sandbox execution completes inside disposable containers (`autopr-sandbox-python:latest` or `autopr-sandbox-node:latest`) with external network egress disabled (`--network=none`), dropped Linux capabilities (`--cap-drop=ALL`), and enforced memory/CPU/timeout limits.
  - Auto-detected stacks (`python`, `django`, `fastapi`, `node`, `react`, `vue`, `angular`) and `.autopr.yml` overrides execute cleanly.
- **Frontend & End-to-End Verification:**
  - UI changes are verified in the browser across desktop and responsive layouts with no console errors or broken API calls.
  - `cd frontend && npm run lint && npm run build` completes with exit code `0`.
- **Failure & Retry Handling:**
  - Retry paths (up to `max_attempts = 3`), cancellation (`POST /api/jobs/<id>/cancel/`), and rate-limit/cost-cap guards (`max_cost = $1.00`) behave predictably under failure scenarios.

---

## 3. Reviewed (Code Review & Quality Gate)

A task is **Reviewed** only when changes have been independently inspected before merging:

- **Self-Review Before Opening PR:**
  - Author inspects the full unified diff (`git diff` or AutoPR **Code Diffs** explorer) line by line to confirm only intended files and changes are included.
  - Verified that no temporary files, `.env`, local databases, or generated workspace artifacts (`workspaces/`, `staticfiles/`) are accidentally staged.
- **Peer / Maintainer Review on GitHub Pull Request:**
  - Pull Request has a clear title, linked issue (`Fixes #<number>`), summary of changes, and verification evidence (commands run and results observed).
  - All review comments are resolved—either manually or via `@autopr <instructions>` follow-up commits verified by passing sandbox tests.
- **Security & Resource Guardrails Verified:**
  - Encrypted GitHub tokens (`apps/accounts/services/crypto.py`), branch-only Git writes, repository `is_active` toggle enforcement, and billing/quota checks remain intact.
- **Approval & Merge Readiness:**
  - All automated checks pass and at least one reviewer approves the Pull Request (or maintainer sign-off is recorded) before merging to the target branch.

---

## 4. Documented (Knowledge & User Readiness)

A task is **Documented** only when anyone using or maintaining the project can understand the change:

- **Code-Level Documentation:**
  - Non-obvious business rules, edge-case guards, and public helper functions include clear docstrings or concise comments explaining *why* (not just *what*).
- **Developer & Setup Documentation (`README.md`):**
  - New environment variables, dependencies (`requirements.txt`, `requirements-rag.txt`, `frontend/package.json`), Dockerfiles, management commands, or API endpoints are reflected in `README.md`.
- **End-User Documentation (`docs/`):**
  - Any user-facing UI flow, setting, or workflow change is reflected in `docs/USER_MANUAL.md`, `docs/USER_MANUAL.html`, and `docs/AutoPR_User_Manual.pdf` (with updated screenshots when screens change).
- **Knowledge Base & Assistant (`data/`):**
  - If product behavior, pricing, limits, or FAQ answers change, the knowledge PDF in `data/` and Chroma index (`python manage.py build_rag_index`) are updated accordingly.
- **Pull Request Record:**
  - PR description clearly explains what changed, why it changed, how it was tested, and any breaking changes or migration steps required.

---

## 5. Autonomous Job Definition of Done (AutoPR Agent Runs)

When **AutoPR** executes an autonomous coding job on a user's repository, that job counts as **Done (`pr_opened` / `done`)** only when every automated stage succeeds:

1. **Repository Active & Budget Available:** Target repository is switched **ON**, no conflicting job is active on that repo, daily/concurrent plan limits allow execution, and accumulated job cost is below **$1.00**.
2. **Clean Checkout & Context Retrieval:** Repository cloned cleanly (or existing PR branch checked out for `@autopr` follow-ups) and relevant files indexed.
3. **Valid Minimal Patch Applied:** AI edits apply cleanly without corruption or breaking unrelated code.
4. **Tests Pass in Offline Docker Sandbox:** Existing test suite and generated task tests pass inside an isolated `--network=none` container (within at most **3 attempts**).
5. **Branch Pushed & PR Delivered:** Clean branch pushed to GitHub, Pull Request created (or updated via commit + bot comment), unified diff saved, and token/cost usage recorded in Billing.

*If tests fail after 3 attempts, the cost cap is reached, or the job is cancelled, no branch or Pull Request is created and the job ends cleanly with failure logs.*

---

## 6. Quick Sign-Off Checklist

Use this checklist before marking any task **Done**:

- [ ] **Coded:** Acceptance criteria implemented; `ruff check .`, `black --check .`, and `npm run lint` pass; migrations included; no secrets hardcoded.
- [ ] **Tested:** Unit/regression tests added and passing (`python manage.py test`); frontend builds cleanly (`npm run build`); Docker sandbox verification passes.
- [ ] **Reviewed:** Full code diff inspected; no unintended files staged; PR summary and test evidence posted; review comments resolved and PR approved.
- [ ] **Documented:** `README.md`, `docs/` user manuals, `.env` variables, and code comments/docstrings updated to match the final behavior.
