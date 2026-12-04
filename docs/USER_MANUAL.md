# AutoPR User Manual

Welcome to **AutoPR** — an autonomous AI developer assistant for GitHub. AutoPR takes an open GitHub issue or a plain-English task description, writes the code changes and tests, verifies them inside an isolated Docker sandbox, and opens a GitHub Pull Request only after the tests pass.

---

## Table of Contents

1. [How AutoPR Works (Overview)](#1-how-autopr-works-overview)
2. [Step 1: Sign In and Connect Your GitHub Account](#2-step-1-sign-in-and-connect-your-github-account)
3. [Step 2: Navigate the Dashboard](#3-step-2-navigate-the-dashboard)
4. [Step 3: Sync and Enable Repositories](#4-step-3-sync-and-enable-repositories)
5. [Step 4: Create an AutoPR Job](#5-step-4-create-an-autopr-job)
   - [Option A: Solve an Open GitHub Issue](#option-a-solve-an-open-github-issue)
   - [Option B: Write a Custom Task in Plain English](#option-b-write-a-custom-task-in-plain-english)
   - [Review and Launch the Job](#review-and-launch-the-job)
6. [Step 5: Track Jobs and Live Execution](#6-step-5-track-jobs-and-live-execution)
   - [Jobs Queue and Audit Log](#jobs-queue-and-audit-log)
   - [Live Execution Console and 6-Stage Pipeline](#live-execution-console-and-6-stage-pipeline)
   - [Cost, Tokens, and Retry Attempts](#cost-tokens-and-retry-attempts)
7. [Step 6: Inspect Code Changes in Code Diffs](#7-step-6-inspect-code-changes-in-code-diffs)
8. [Step 7: Review Pull Requests and Request Follow-Up Changes (`@autopr`)](#8-step-7-review-pull-requests-and-request-follow-up-changes-autopr)
   - [Pull Requests List](#pull-requests-list)
   - [Pull Request Details](#pull-request-details)
   - [Requesting Updates with `@autopr` Comments](#requesting-updates-with-autopr-comments)
9. [Step 8: View Billing, Credits, and Usage History](#9-step-8-view-billing-credits-and-usage-history)
10. [Step 9: Manage Settings and Disconnect GitHub](#10-step-9-manage-settings-and-disconnect-github)
11. [Step 10: Ask the Built-In AutoPR Assistant](#11-step-10-ask-the-built-in-autopr-assistant)
12. [Optional Repository Configuration (`.autopr.yml`)](#12-optional-repository-configuration-autopryml)
13. [Troubleshooting & Frequently Asked Questions](#13-troubleshooting--frequently-asked-questions)

---

## 1. How AutoPR Works (Overview)

AutoPR follows a simple, verified workflow for every task you start:

1. **Choose a task:** Pick an open GitHub issue from a connected repository or write a custom task in plain English.
2. **Clone and analyze:** AutoPR clones your repository, detects the tech stack (Python, Django, FastAPI, Node.js, React, Vue, or Angular), and indexes the most relevant files.
3. **Generate code edits:** The AI creates a minimal code patch and unit tests for your task.
4. **Test in an isolated Docker sandbox:** All tests run inside a temporary Docker container with external network access disabled (`--network=none`). If tests fail, AutoPR reads the error output and automatically retries up to **3 attempts**.
5. **Open a Pull Request:** Only when tests pass does AutoPR push a new branch and open a Pull Request on GitHub. If all attempts fail, no branch or Pull Request is created.

> **Key Safeguards:**
> - Each job has a hard **$1.00 maximum cost cap** to prevent runaway AI usage.
> - Only **one active job per repository** runs at a time to avoid conflicting edits.
> - Opening a new issue on GitHub does **not** start a job automatically—you stay in control of every job you run.

---

## 2. Step 1: Sign In and Connect Your GitHub Account

To start using AutoPR, sign in with your GitHub account.

![AutoPR Homepage and Sign-In](screenshots/01-landing-page.png)

1. Open AutoPR in your web browser.
2. Click **Login** (or **Connect GitHub**) in the top-right corner, or **Connect GitHub Repository** in the center of the page.
3. On GitHub's authorization page, review the requested permissions (`read:user`, `user:email`, `repo`, `admin:repo_hook`) and click **Authorize**.
   - These permissions allow AutoPR to read your repositories and open issues, create branches and Pull Requests, and configure webhooks for `@autopr` comment updates.
   - Your GitHub access token is stored encrypted on the server.
4. Once authorized, you are redirected straight to your AutoPR **Dashboard**.

---

## 3. Step 2: Navigate the Dashboard

After signing in, the **Engineering Analytics Dashboard** gives you an overview of your repositories, job success rates, execution times, and spending.

![Engineering Analytics Dashboard](screenshots/02-dashboard-analytics.png)

### Top Navigation Bar
Use the top bar at any time to move between sections:
- **Dashboard:** Analytics, pass rates, repository quality, and token/latency metrics.
- **Repositories:** Sync GitHub repos, switch repos ON/OFF, and browse open issues.
- **Jobs:** View all past and running jobs with status, cost, and quick actions.
- **Console:** Jump into the Live Execution Console for the active or most recent job.
- **Code Diffs:** Inspect unified code patches across all completed jobs.
- **Pull Requests:** View Pull Requests opened by AutoPR and their GitHub review comments.
- **Billing:** Check your active plan, credit balance, daily/concurrent limits, and usage history.
- **Settings:** View your GitHub OAuth connection, disconnect GitHub, or check API health.
- **+ New Job:** Quickly open the plain-English task form from any screen.

### Dashboard Controls
- **Sub-tabs (`PR Insights`, `Repo Quality`, `LLM & Latency`):** Switch between overall job trends, repository health bars, and AI retry/latency telemetry.
- **KPI Cards:** Show your **Top Repository**, **PR Success Rate**, **Avg Execution Time**, and **Total LLM Spend**.
- **Chart Controls:** Switch between column (`Cols`) and trend line (`Curve`) views, daily (`D`) or monthly (`M`) grouping, job counts (`#`) or pass rate (`%`), and filter by outcome (`All Runs`, `Passed / PR Opened`, `Failed / Cancelled`).
- **Sample Preview:** Toggle **Sample Preview** in the top right if you want to preview sample data before running your first job.

---

## 4. Step 3: Sync and Enable Repositories

Before AutoPR can work on a repository, you need to sync your repositories from GitHub and make sure the target repository is turned **ON**.

![GitHub Repositories View](screenshots/03-repositories.png)

1. Click **Repositories** in the top navigation bar.
2. Click **Sync Repositories** in the top-right corner to import your public and private GitHub repositories.
3. Use the search box or filter pills (**All**, **ON**, **OFF**, **Public**, **Private**) to find a repository.
4. Check the toggle switch on the right side of each repository card:
   - **ON (Green):** AutoPR is allowed to run jobs and respond to `@autopr` PR comments on this repository.
   - **OFF (Gray):** AutoPR jobs are disabled for this repository until you turn it back ON.
5. From any active repository card, you have two ways to start work:
   - Click **Issues** to pick an existing open GitHub issue.
   - Click **Task** to write a custom task for that repository.

---

## 5. Step 4: Create an AutoPR Job

You can start a job either from an existing GitHub issue or by describing a task in plain English.

### Option A: Solve an Open GitHub Issue

![Select an Issue to Resolve](screenshots/04-repo-issues.png)

1. From **Repositories**, click **Issues** on the repository you want to work on.
2. Browse the list of open GitHub issues. You can search by issue number, title, or author, or filter by label pills (such as `bug` or `enhancement`).
3. Click **Refresh Issues** if a new issue was recently opened on GitHub.
4. Click **Solve with AutoPR** next to the issue you want AutoPR to fix. This opens the **Configure AI PR Dispatch** page with the issue title and description pre-filled.

### Option B: Write a Custom Task in Plain English

![Describe Plain English Task Modal](screenshots/06-custom-task-modal.png)

1. Click **+ New Job** in the top-right navigation bar (or **Custom Prompt Task** / **Describe Custom Task**).
2. Select the **Target Repository** from the dropdown.
3. Enter a short, clear **Task Title / Objective** (for example, `Handle JWT refresh token expiry gracefully`).
4. In **Task Instructions & Reproduction Context**, explain what should change, which files or modules are involved (if known), and what tests or behavior you expect.
5. Click **Proceed to Runner Config**.

### Review and Launch the Job

![Configure AI PR Dispatch](screenshots/05-configure-job.png)

1. On the **Configure AI PR Dispatch** screen, verify:
   - **Target Repository:** If the selected repository is currently **OFF**, click **Turn Repo ON** in the amber banner before launching.
   - **Quick task templates** (shown for custom tasks): Optional one-click templates (`Fix failing unit tests`, `Add input validation + tests`, `Fix bug & edge case`) to help structure your prompt.
   - **Task / Issue Objective** and **Task Instructions & Acceptance Criteria**: Review or refine the prompt details.
   - **Pre-Flight Run Profile (Right Panel):** Confirms the repository, base branch, **$1.00 Max** cost ceiling, and Docker sandbox settings.
2. Click **Run AutoPR Job**. AutoPR immediately queues the job and opens the **Live Execution Console**.

---

## 6. Step 5: Track Jobs and Live Execution

### Jobs Queue and Audit Log

Click **Jobs** in the top navigation bar to view all jobs across your repositories.

![Jobs Queue and Audit Log](screenshots/07-jobs-queue.png)

- **Summary Cards:** At the top, view **Total PRs Generated**, **Test Pass Rate**, **Avg Cost Per PR**, and **Total Jobs**.
- **Filters:** Filter the table by status (**All**, **Running**, **Testing**, **Done**, **Failed**) or search by job `#id`, repository name, task title, or branch name.
- **Row Actions:**
  - **Cancel:** Stops a currently running job (only shown while a job is active).
  - **PR:** Opens the Pull Request detail page (shown once a PR has been opened).
  - **Diff:** Opens the generated code diff for that job.
  - **Console:** Opens the Live Execution Console for that job.

### Live Execution Console and 6-Stage Pipeline

Clicking **Console** on any job (or launching a new job) opens the **Live Execution Console**.

![Live Execution Console](screenshots/08-job-live-console.png)

1. **Job Header:** Displays the job ID (e.g., `#job-102`), current status (`PR_OPENED`, `TESTING`, `CODING`, `FAILED`, etc.), attempt count (e.g., `ATTEMPT 1/3`), detected runtime stack (`STACK: PYTHON`, `DJANGO`, `REACT`, etc.), target branch, and current cost.
2. **6-Stage Execution Pipeline:** Shows real-time progress across six clear stages:
   - **01 Repo Cloned** — Clones the target repository.
   - **02 Retrieve Files** — Detects the stack, installs dependencies if needed, and indexes relevant code files.
   - **03 Code Patch** — Generates minimal code edits and tests.
   - **04 Docker Tests** — Runs tests inside the isolated Docker sandbox (`--network=none`).
   - **05 Git Push** — Pushes the verified branch to GitHub.
   - **06 Deliver PR** — Creates or updates the GitHub Pull Request.
3. **Live Console Terminal (`autopr-worker://`):**
   - Filter events using **All**, **Setup**, **Git**, **LLM**, or **Tests**, or search logs using the **Search logs...** box.
   - Toggle **Auto-scroll** to follow new lines as they arrive, or click **Copy** to copy the full log.
   - While a job is active, use **Pause Poll** / **Resume Poll** to control live updates, or click **Cancel Job** to stop execution early.
4. Once the job succeeds, click **View PR #...** in the top-right corner or **Inspect Code Diff** at the bottom of the terminal.

### Cost, Tokens, and Retry Attempts

Click the **Cost & Attempts** tab inside the Job Detail page to see exact token usage and retry details.

![Job Cost and Attempts Breakdown](screenshots/09-job-cost-attempts.png)

- **Prompt Tokens & Completion Tokens:** Total tokens sent to and generated by the AI model.
- **Attempts Used:** Number of attempts used out of the maximum 3 (`1/3`, `2/3`, `3/3`).
- **Budget Cap Bar:** Shows how much of the **$1.00 Max Limit** was used.
- **Per-Attempt Cost Breakdown:** Lists each AI inference call with its status (`PASSED` or `FAILED`) and exact dollar cost.
- **PR Review Feedback Loop Card:** Provides a direct shortcut to inspect the generated Pull Request and its comments.

---

## 7. Step 6: Inspect Code Changes in Code Diffs

Click **Code Diffs** in the top navigation bar (or **Open in Diffs Explorer** from any job) to review every line of code AutoPR changed.

![Code Diffs and Patch Explorer](screenshots/10-code-diffs-explorer.png)

- **Left Panel (Diff Viewer):**
  - Displays the number of changed files and total added (`+`) / deleted (`-`) lines.
  - Click file pills (for example, `All files (2)`, `retry_utils.py`, `test_retry_utils.py`) to focus on a single file or view all files together.
  - Click a file header bar to collapse or expand that file.
  - Use **Wrap** to toggle line wrapping for long lines.
  - Use **Copy Full Diff** (or the copy icon on a single file header) to copy the unified patch to your clipboard.
- **Right Panel (Linked PR & Patch List):**
  - When a job produced a Pull Request, a summary card at the top shows the PR number, status (`OPEN` / `MERGED` / `CLOSED`), branch flow, and buttons for **PR Details** and **GitHub**.
  - Below it, search or switch between jobs using the **With Diff**, **PR Opened**, and **All Jobs** tabs.

---

## 8. Step 7: Review Pull Requests and Request Follow-Up Changes (`@autopr`)

### Pull Requests List

Click **Pull Requests** in the top navigation bar to view all Pull Requests created by AutoPR.

![Pull Requests List](screenshots/11-pull-requests.png)

- Filter PRs by state (**All**, **Open**, **Closed**, **Merged**) or search by PR number, title, repository, or branch.
- Click **Refresh** to sync the latest PR states (`open`, `merged`, `closed`) directly from GitHub.
- For each PR, click **Diff** to inspect the patch, **GitHub** to open the PR on GitHub, or **Details** to view the PR summary and comments inside AutoPR.

### Pull Request Details

![Pull Request Detail Overview](screenshots/12-pr-detail-overview.png)

The **Overview** tab shows the PR number, current state, linked AutoPR job (`#job-...`), creation timestamp, branch direction (`head -> base`), full Pull Request description, and direct GitHub URL. Click **Open on GitHub** when you are ready to review or merge the PR on GitHub.

### Requesting Updates with `@autopr` Comments

If you want AutoPR to adjust an open Pull Request (for example, add more tests, fix a naming style, or handle another edge case), you do not need to create a new PR from scratch.

![Pull Request Review Comments with @autopr](screenshots/13-pr-review-comments.png)

1. Open the Pull Request on **GitHub**.
2. Leave a comment on the Pull Request that includes `@autopr` followed by your instructions. For example:
   ```text
   @autopr please also add a test verifying async_retry_with_backoff raises ValueError for negative max_delay
   ```
3. AutoPR's GitHub webhook automatically receives your comment, starts a follow-up job on the **same PR branch**, tests the updated changes in Docker, and pushes the new commit directly to the same Pull Request.
4. Click the **Review Comments** tab inside AutoPR (and click **Refresh Comments**) to view the comment history and AutoPR's confirmation reply.

> **Important Conditions for `@autopr` Comments:**
> - The Pull Request must still be **Open** and belong to a repository turned **ON** in AutoPR.
> - Always include instructions after `@autopr` (an empty `@autopr` mention cannot run a task).
> - If another job is currently running on the same repository, wait until it finishes before commenting `@autopr`.

---

## 9. Step 8: View Billing, Credits, and Usage History

Click **Billing** in the top navigation bar to check your plan quotas, remaining credits, and itemized job charges.

![Billing, Credits, and Usage History](screenshots/14-billing-usage.png)

### Plan & Credit Balance
- **Current Plan:** Shows your active tier (for example, `Hobby / Open Source`, `Pro Developer`, or `Team & Enterprise`).
- **Credit Balance:** Remaining credit balance in USD.
- **Billing Period:** Start and end dates of your current billing cycle.
- **Job Limits:** Your allowed daily jobs (`max_jobs_per_day`) and concurrent job limit (`max_concurrent_jobs`).

### Itemized Usage History
- Filter usage records using quick presets (**All Time**, **7 Days**, **30 Days**) or pick a custom **From** / **To** date range and click **Apply**.
- Each row shows the **Record ID**, linked **Job**, **LLM Cost ($)**, **Amount Charged ($)**, timestamp, and quick **Diff** / **Logs** buttons.

### Available Plans (Overview)
| Plan | Monthly Price | Annual Price (20% Off) | Highlights |
| --- | --- | --- | --- |
| **Hobby / Open Source** | $0 / forever | $0 / forever | 10 PRs/month, Bring Your Own Grok API Key, Standard Docker Sandbox |
| **Pro Developer** | $29 / month | $23 / month | 100 Autonomous PRs/month, Hosted Access, `@autopr` Comment Fixes, 3 Concurrent Workers |
| **Team & Enterprise** | $99 / month | $79 / month | Unlimited PR Deliveries, Self-Hosted Docker Runners, Webhooks & SLA |

---

## 10. Step 9: Manage Settings and Disconnect GitHub

Click **Settings** in the top navigation bar (or click the user profile icon next to `+ New Job`) to manage your account and check system health.

![Settings and Integrations](screenshots/15-settings.png)

- **Connected GitHub Account:** Shows your connected GitHub username, email, and granted OAuth scopes (`read:user`, `user:email`, `repo`, `admin:repo_hook`).
- **Disconnect GitHub:** Click **Disconnect GitHub** at any time to remove your stored GitHub OAuth connection and sign out of the workspace. You can reconnect anytime by signing in again.
- **Backend API Configuration:** Displays the API base URL used by your workspace (with a **Copy** button) and JWT Bearer authentication status.
- **DRF Infrastructure Health:** Click **Ping Health** to verify that the backend server is **Online (200 OK)** and inspect your total billed records and account spend.

---

## 11. Step 10: Ask the Built-In AutoPR Assistant

If you have questions while using the product, click the floating **Ask AutoPR** button in the bottom-right corner of any page.

![AutoPR Assistant Chat Widget](screenshots/16-autopr-assistant.png)

1. Sign in with GitHub (chat is available to signed-in users).
2. Click **Ask AutoPR** to open the assistant panel.
3. Click one of the **Quick Questions** or type your own question about AutoPR (for example, how GitHub sync works, sandbox security, pricing, or error messages) and press Enter.
4. Click the reset icon (top right of the chat header) to clear your conversation history, or **Close Chat** to minimize the panel.

---

## 12. Optional Repository Configuration (`.autopr.yml`)

Most repositories work automatically with zero configuration—AutoPR detects Python, Django, FastAPI, Node.js, React, Vue, and Angular projects (including common monorepo folders like `backend/` or `frontend/`).

If your repository needs custom install or test commands, you can add a `.autopr.yml` (or `.autopr.yaml`) file to your repository root:

```yaml
# Optional .autopr.yml example
runtime: python          # "python" or "node"
subdir: backend          # Subfolder in a monorepo (optional)
install: pip install -r requirements-dev.txt
test: pytest -q
memory: 1g               # Allowed: 512m, 1g, 1536m, 2g
timeout: 180             # Seconds (30 to 600)
env:
  APP_ENV: test
```

---

## 13. Troubleshooting & Frequently Asked Questions

| Issue / Message | What It Means | How to Fix It |
| --- | --- | --- |
| **Repository is turned OFF** | The selected repository's toggle switch is set to OFF. | Go to **Repositories** and switch the repo **ON**, or click **Turn Repo ON** on the job configuration page. |
| **A job is already running for this repository** | AutoPR limits each repository to 1 active job at a time. | Wait for the active job to finish, or click **Cancel** in **Jobs** / **Console** before starting a new one. |
| **429 / Rate limit error** | The Groq AI API per-minute or daily request/token limit was reached. | AutoPR automatically retries 429 errors up to 3 times. If it still fails, wait 2–5 minutes and run the job again. |
| **Corrupt patch or edit-apply error** | The AI generated an edit snippet that did not match the file cleanly. | This is a formatting issue, not a bug in your repo. AutoPR resets the workspace and retries automatically up to 3 times. |
| **Test failure or import error in Docker** | Tests failed inside the offline Docker sandbox (`--network=none`). | Open the job's **Live Console**, click the **Tests** filter, and check the traceback. Ensure required dependencies are listed in `requirements.txt` / `pyproject.toml` / `package.json`. |
| **Cost cap reached** | The job reached the strict **$1.00** per-job limit. | Execution stops automatically to protect credits. Break very large requests into smaller, focused tasks. |
| **Daily or concurrent job limit reached** | Your current plan's daily or concurrent limit was hit. | Wait for running jobs to finish or check your quotas under **Billing**. |
| **Opening a GitHub issue didn't start AutoPR** | AutoPR does not auto-run on new GitHub issues. | Open AutoPR -> **Repositories** -> **Issues** -> click **Solve with AutoPR**. Only `@autopr` comments on open AutoPR PRs trigger automatically. |
