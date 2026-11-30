// Initial state and mock data for AutoPR React SaaS App
export const initialRepositories = [
  {
    id: 'repo-1',
    name: 'shahbazee/learnix',
    isPrivate: false,
    defaultBranch: 'main',
    language: 'Python',
    openIssuesCount: 3,
    description: 'Adaptive micro-learning platform with Django REST framework API and OTP authentication.',
    updatedAt: '12 mins ago'
  },
  {
    id: 'repo-2',
    name: 'shahbazee/drf-microservice',
    isPrivate: true,
    defaultBranch: 'master',
    language: 'Python',
    openIssuesCount: 1,
    description: 'Payment settlement and webhook processing service with Celery and Redis queuing.',
    updatedAt: '2 hours ago'
  },
  {
    id: 'repo-3',
    name: 'shahbazee/nextjs-saas-starter',
    isPrivate: false,
    defaultBranch: 'main',
    language: 'TypeScript',
    openIssuesCount: 4,
    description: 'Modern Tailwind + Next.js template with Stripe subscriptions and RBAC security.',
    updatedAt: '1 day ago'
  },
  {
    id: 'repo-4',
    name: 'shahbazee/py-autopr-core',
    isPrivate: true,
    defaultBranch: 'main',
    language: 'Python',
    openIssuesCount: 2,
    description: 'PR automation and patch synthesis library interfacing with Grok API.',
    updatedAt: '3 days ago'
  }
];

export const initialIssues = [
  {
    id: 48,
    repoId: 'repo-1',
    repoName: 'shahbazee/learnix',
    title: 'Fix login redirect after OTP verification',
    description: 'When user completes SMS OTP verification, the callback redirects to undefined path causing a white screen error in production instead of directing to /dashboard.',
    author: 'shahbazee',
    createdAt: '3 hours ago',
    labels: ['bug', 'auth', 'high-priority']
  },
  {
    id: 52,
    repoId: 'repo-1',
    repoName: 'shahbazee/learnix',
    title: 'Prevent duplicate notification emails on password reset',
    description: 'Trigger signal sends two transactional emails instead of one when user clicks reset password button twice rapidly.',
    author: 'dev-team',
    createdAt: '1 day ago',
    labels: ['optimization', 'email']
  },
  {
    id: 55,
    repoId: 'repo-1',
    repoName: 'shahbazee/learnix',
    title: 'Add timeout to external webhook telemetry dispatch',
    description: 'HTTP client lacks 5s connect timeout in background thread, creating socket leaks during upstream network hiccups.',
    author: 'dev-team',
    createdAt: '2 days ago',
    labels: ['reliability']
  }
];

export const initialJobs = [
  {
    id: 'job-884',
    repoName: 'shahbazee/learnix',
    issueTitle: 'Fix login redirect after OTP (#48)',
    status: 'running',
    model: 'grok-build-0.1',
    cost: '$0.042',
    attempts: '1/3',
    startedAt: '2 mins ago',
    stage: 4,
    isCurrentActive: true
  },
  {
    id: 'job-883',
    repoName: 'shahbazee/drf-microservice',
    issueTitle: 'Add idempotent key check for Stripe webhooks (#19)',
    status: 'testing',
    model: 'grok-4.7',
    cost: '$0.285',
    attempts: '2/3',
    startedAt: '14 mins ago',
    stage: 4,
    isCurrentActive: false
  },
  {
    id: 'job-882',
    repoName: 'shahbazee/learnix',
    issueTitle: 'Sanitize markdown XSS in student review comments (#41)',
    status: 'done',
    model: 'grok-build-0.1',
    cost: '$0.068',
    attempts: '1/3',
    startedAt: '1 hour ago',
    stage: 6,
    isCurrentActive: false
  },
  {
    id: 'job-881',
    repoName: 'shahbazee/nextjs-saas-starter',
    issueTitle: 'Migrate old router push to App Router navigation (#12)',
    status: 'failed',
    model: 'grok-4.7',
    cost: '$0.410',
    attempts: '3/3 (Max attempts)',
    startedAt: '3 hours ago',
    stage: 4,
    isCurrentActive: false
  },
  {
    id: 'job-885',
    repoName: 'shahbazee/py-autopr-core',
    issueTitle: 'Update AST transformer to support Python 3.12 syntax (#7)',
    status: 'pending',
    model: 'grok-build-0.1',
    cost: '$0.000',
    attempts: '0/3',
    startedAt: 'Just now',
    stage: 1,
    isCurrentActive: false
  }
];

export const initialLogs = [
  { id: 1, text: "[00:01.04] [INFO] Worker dispatched on node: autopr-runner-us-east-4a" },
  { id: 2, text: "[00:02.12] [GIT] Cloned https://github.com/shahbazee/learnix.git (commit: 7f8a91b)" },
  { id: 3, text: "[00:04.50] [AST] Analyzing file tree (142 files indexed, 4 relevant candidates found)" },
  { id: 4, text: "[00:07.10] [GROK] Querying Grok API with context: src/auth/views.py & tests/test_auth.py" },
  { id: 5, text: "[00:10.20] [GROK] Patch synthesized (420 tokens, total cost so far: $0.042)" },
  { id: 6, text: "[00:13.40] [DOCKER] Spawning isolated sandbox container (python:3.11-slim)..." },
  { id: 7, text: "[00:16.10] [DOCKER] Applied unified diff patch to src/auth/views.py" },
  { id: 8, text: "[00:18.05] [TEST] Executing: pytest tests/test_auth.py -k test_otp_redirect" },
  { id: 9, text: "[00:21.80] [TEST] =================== 4 passed, 0 failed in 1.42s ===================" },
  { id: 10, text: "[00:24.40] [GIT] Tests verified! Checked out branch 'autopr/patch-login-redirect'" },
  { id: 11, text: "[00:27.00] [GIT] Committed: 'fix(auth): sanitize safe redirect after OTP verification'" },
  { id: 12, text: "[00:30.20] [GITHUB] Pushed branch to remote. Opening Pull Request #49..." },
  { id: 13, text: "[00:33.00] [SUCCESS] PR Created successfully! https://github.com/shahbazee/learnix/pull/49" }
];
