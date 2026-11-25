# JobPilot AI — Complete 100 Functional REST API Documentation

This document catalogs the 100 functional backend API endpoints implemented for JobPilot AI. Every endpoint features request validation, token/cookie-based JWT authentication, model persistence, and consistent JSON responses.

---

## 📑 API Modules Allocation (API-001 to API-100)

- **API-001 – API-010**: Authentication, Sessions & Account Security
- **API-011 – API-020**: User Profile, Preferences & Saved Configurations
- **API-021 – API-030**: Resume Upload, Parsing, Editing & Management
- **API-031 – API-040**: Job Discovery, Search, Filtering & Requirements
- **API-041 – API-050**: AI Matching, Scoring, Eligibility & Skills Analysis
- **API-051 – API-060**: Applications, Submission History & Lifecycle Status Tracking
- **API-061 – API-070**: Auto-Apply Rules, Scheduling, Approval Queue & Execution Controls
- **API-071 – API-080**: Dashboard Metrics, Analytics & Reports
- **API-081 – API-090**: Notifications, Email Preferences & Alert Feeds
- **API-091 – API-100**: ATS Integrations, Audit Logs, GDPR Exports & Operational Health

---

### Module 1: Authentication, Sessions & Account Security (API-001 – API-010)

| ID | Method | Endpoint | Description | Auth Required |
|---|---|---|---|---|
| **API-001** | `POST` | `/api/auth/register` | Register new user account, initialize default preferences & automation settings | No |
| **API-002** | `POST` | `/api/auth/login` | Authenticate user, issue JWT HTTP-only cookie and bearer token | No |
| **API-003** | `POST` | `/api/auth/logout` | Clear session cookie and invalidate client state | No |
| **API-004** | `GET` | `/api/auth/me` | Fetch authenticated user identity and role | Yes |
| **API-005** | `POST` | `/api/auth/refresh` | Verify and refresh active user session | Yes |
| **API-006** | `PUT` | `/api/auth/password` | Update current password with salt re-hashing and audit log | Yes |
| **API-007** | `GET` | `/api/auth/sessions` | List active sessions, IP addresses, and device user-agents | Yes |
| **API-008** | `DELETE` | `/api/auth/sessions/:id` | Revoke a specific active session by ID | Yes |
| **API-009** | `POST` | `/api/auth/sessions/revoke-others` | Invalidate all concurrent sessions except the current one | Yes |
| **API-010** | `POST` | `/api/auth/forgot-password` | Generate security reset instructions | No |

---

### Module 2: User Profile, Preferences & Configurations (API-011 – API-020)

| ID | Method | Endpoint | Description | Auth Required |
|---|---|---|---|---|
| **API-011** | `GET` | `/api/preferences/profile` | Retrieve personal profile details | Yes |
| **API-012** | `PUT` | `/api/preferences/profile` | Update user personal details and professional headline | Yes |
| **API-013** | `GET` | `/api/preferences/job-preferences` | Get targeting preferences (titles, skills, workplace type, salary) | Yes |
| **API-014** | `PUT` | `/api/preferences/job-preferences` | Update job targeting preferences | Yes |
| **API-015** | `POST` | `/api/preferences/job-preferences/reset` | Reset preferences to factory defaults | Yes |
| **API-016** | `GET` | `/api/preferences/target-skills` | List user's target technical proficiencies | Yes |
| **API-017** | `POST` | `/api/preferences/target-skills` | Append a new target skill | Yes |
| **API-018** | `DELETE` | `/api/preferences/target-skills/:skill` | Remove skill from targets | Yes |
| **API-019** | `GET` | `/api/preferences/excluded-companies` | List blacklisted/excluded employers | Yes |
| **API-020** | `POST` | `/api/preferences/excluded-companies/toggle` | Toggle company in/out of excluded list | Yes |

---

### Module 3: Resume Upload, Parsing & Profile Management (API-021 – API-030)

| ID | Method | Endpoint | Description | Auth Required |
|---|---|---|---|---|
| **API-021** | `POST` | `/api/resumes/upload` | Upload PDF/DOCX file, parse skills, experience, and education | Yes |
| **API-022** | `GET` | `/api/resumes` | List all uploaded resume versions | Yes |
| **API-023** | `GET` | `/api/resumes/:id` | Get details and parsed data for single resume | Yes |
| **API-024** | `PATCH` | `/api/resumes/:id/parsed-data` | Update and correct parsed resume skills/info | Yes |
| **API-025** | `POST` | `/api/resumes/:id/set-default` | Designate primary default resume for matching | Yes |
| **API-026** | `DELETE` | `/api/resumes/:id` | Delete resume document and structured profile | Yes |
| **API-027** | `POST` | `/api/resumes/:id/reparse` | Re-run parsing pipeline against stored document | Yes |
| **API-028** | `GET` | `/api/resumes/:id/profile` | Get normalized ResumeProfile schema | Yes |
| **API-029** | `PUT` | `/api/resumes/:id/profile` | Update normalized ResumeProfile schema | Yes |
| **API-030** | `GET` | `/api/resumes/:id/download` | Download raw original resume file | Yes |

---

### Module 4: Job Discovery, Search & Requirements (API-031 – API-040)

| ID | Method | Endpoint | Description | Auth Required |
|---|---|---|---|---|
| **API-031** | `GET` | `/api/jobs` | Discover active jobs with search, location, workplace, and type filters | Optional |
| **API-032** | `GET` | `/api/jobs/:id` | Get full job description, salary, and requirements | Optional |
| **API-033** | `POST` | `/api/jobs/:id/save` | Toggle bookmark status for job | Yes |
| **API-034** | `GET` | `/api/jobs/user/saved` | List all bookmarked jobs for authenticated user | Yes |
| **API-035** | `DELETE` | `/api/jobs/:id/save` | Remove job bookmark | Yes |
| **API-036** | `GET` | `/api/jobs/sources/list` | List verified external job sources & career boards | No |
| **API-037** | `POST` | `/api/jobs/sources/sync` | Trigger job ingestion sync across verified sources | Yes |
| **API-038** | `GET` | `/api/jobs/feed/featured` | Fetch trending high-compensation opportunities | Optional |
| **API-039** | `POST` | `/api/jobs/search/by-skills` | Query jobs matching an array of technical skills | Optional |
| **API-040** | `GET` | `/api/jobs/:id/requirements` | Inspect structured requirements & apply methods | Yes |

---

### Module 5: AI Matching, Scoring & Eligibility Analysis (API-041 – API-050)

| ID | Method | Endpoint | Description | Auth Required |
|---|---|---|---|---|
| **API-041** | `GET` | `/api/matches` | Get all calculated job matches sorted by score | Yes |
| **API-042** | `POST` | `/api/matches/recalculate` | Recalculate semantic match across all active vacancies | Yes |
| **API-043** | `GET` | `/api/matches/eligible-high-score` | Get verified opportunities meeting >= 75% threshold | Yes |
| **API-044** | `GET` | `/api/matches/job/:jobId` | Get detailed multi-tier breakdown for job | Yes |
| **API-045** | `POST` | `/api/matches/job/:jobId/recalculate` | Re-score single job against candidate profile | Yes |
| **API-046** | `GET` | `/api/matches/insights/skills-gap` | Frequency report of missing skills in the market | Yes |
| **API-047** | `POST` | `/api/matches/compare-version` | Compare scores across resume versions | Yes |
| **API-048** | `GET` | `/api/matches/job/:jobId/eligibility` | Evaluate hard eligibility criteria (preferences & exclusions) | Yes |
| **API-049** | `GET` | `/api/matches/config/weights` | Inspect explainable scoring model weight configuration | Yes |
| **API-050** | `POST` | `/api/matches/simulate` | Simulate match score impact by hypothetical skill addition | Yes |

---

### Module 6: Applications & Status Tracking (API-051 – API-060)

| ID | Method | Endpoint | Description | Auth Required |
|---|---|---|---|---|
| **API-051** | `GET` | `/api/applications` | List applications with status and lifecycle stage filters | Yes |
| **API-052** | `POST` | `/api/applications/submit` | Create/submit application record (prevents duplicates) | Yes |
| **API-053** | `GET` | `/api/applications/:id` | View application details and transition history | Yes |
| **API-054** | `PATCH` | `/api/applications/:id/status` | Transition application stage (Applied, Interview, Offer, etc.) | Yes |
| **API-055** | `DELETE` | `/api/applications/:id` | Remove application record from tracking | Yes |
| **API-056** | `GET` | `/api/applications/export/csv` | Download complete applications history in CSV format | Yes |
| **API-057** | `POST` | `/api/applications/:id/notes` | Add interview notes and scheduled dates | Yes |
| **API-058** | `GET` | `/api/applications/:id/history` | Audit log of all status transitions | Yes |
| **API-059** | `POST` | `/api/applications/:id/retry` | Retry failed submission attempt | Yes |
| **API-060** | `POST` | `/api/applications/:id/withdraw` | Mark application status as Withdrawn | Yes |

---

### Module 7: Auto-Apply Rules, Scheduling & Execution (API-061 – API-070)

| ID | Method | Endpoint | Description | Auth Required |
|---|---|---|---|---|
| **API-061** | `GET` | `/api/automation/settings` | Get Auto-Apply configuration and run history | Yes |
| **API-062** | `PUT` | `/api/automation/settings` | Update thresholds, daily limits, and review modes | Yes |
| **API-063** | `POST` | `/api/automation/toggle` | Master switch ON/OFF (OFF by default) | Yes |
| **API-064** | `POST` | `/api/automation/run-cycle` | Execute automated discovery and application cycle | Yes |
| **API-065** | `GET` | `/api/automation/queue` | List applications awaiting candidate approval | Yes |
| **API-066** | `POST` | `/api/automation/queue/:id/approve` | One-click candidate approval for queued application | Yes |
| **API-067** | `POST` | `/api/automation/queue/:id/reject` | Dismiss/reject queued application | Yes |
| **API-068** | `POST` | `/api/automation/queue/bulk-approve` | Bulk approve all pending applications in queue | Yes |
| **API-069** | `GET` | `/api/automation/runs` | Inspect past automation batch runs and statistics | Yes |
| **API-070** | `POST` | `/api/automation/emergency-stop` | Emergency pause halting all running background tasks | Yes |

---

### Module 8: Dashboard Metrics, Analytics & Reports (API-071 – API-080)

| ID | Method | Endpoint | Description | Auth Required |
|---|---|---|---|---|
| **API-071** | `GET` | `/api/dashboard/summary` | Real-time summary counts and recent match previews | Yes |
| **API-072** | `GET` | `/api/dashboard/activity` | 7-day daily application cadence line/area chart data | Yes |
| **API-073** | `GET` | `/api/dashboard/high-matches` | Top high-scoring job recommendations | Yes |
| **API-074** | `GET` | `/api/dashboard/pipeline-metrics` | Pipeline stage conversion rates | Yes |
| **API-075** | `GET` | `/api/dashboard/daily-velocity` | Current daily submissions vs configured daily limits | Yes |
| **API-076** | `GET` | `/api/dashboard/activity-stream` | Chronological activity feed of status updates | Yes |
| **API-077** | `GET` | `/api/dashboard/score-trends` | Match score distribution trend line | Yes |
| **API-078** | `GET` | `/api/dashboard/top-demanded-skills` | Most frequent required skills across market | Yes |
| **API-079** | `GET` | `/api/dashboard/source-breakdown` | Job count distribution by career board source | Yes |
| **API-080** | `GET` | `/api/dashboard/executive-report` | Printable executive summary report | Yes |

---

### Module 9: Notifications & Email Preferences (API-081 – API-090)

| ID | Method | Endpoint | Description | Auth Required |
|---|---|---|---|---|
| **API-081** | `GET` | `/api/notifications` | Fetch unread and recent in-app notifications | Yes |
| **API-082** | `PATCH` | `/api/notifications/:id/read` | Mark individual notification as read | Yes |
| **API-083** | `POST` | `/api/notifications/read-all` | Mark all user notifications as read | Yes |
| **API-084** | `DELETE` | `/api/notifications/:id` | Delete specific notification | Yes |
| **API-085** | `DELETE` | `/api/notifications` | Clear entire notification inbox | Yes |
| **API-086** | `GET` | `/api/notifications/preferences` | Retrieve notification delivery channels | Yes |
| **API-087** | `PUT` | `/api/notifications/preferences` | Save notification preferences | Yes |
| **API-088** | `POST` | `/api/notifications/test` | Trigger test notification to verify delivery | Yes |
| **API-089** | `GET` | `/api/notifications/unread-count` | Lightweight endpoint for navbar badge counter | Yes |
| **API-090** | `GET` | `/api/notifications/filter/by-type` | Filter alerts (application, approval, interview) | Yes |

---

### Module 10: Integrations, Audit Logs, GDPR & Operations (API-091 – API-100)

| ID | Method | Endpoint | Description | Auth Required |
|---|---|---|---|---|
| **API-091** | `GET` | `/api/integrations` | List ATS connectors (Greenhouse, Lever, Workday, ZipRecruiter) | Yes |
| **API-092** | `POST` | `/api/integrations/connect` | Authenticate and securely mask provider API credentials | Yes |
| **API-093** | `DELETE` | `/api/integrations/:providerKey` | Disconnect third-party provider integration | Yes |
| **API-094** | `POST` | `/api/integrations/:providerKey/sync` | Trigger on-demand sync for connected integration | Yes |
| **API-095** | `GET` | `/api/integrations/:providerKey/health` | Ping provider API connection status and latency | Yes |
| **API-096** | `GET` | `/api/integrations/audit/logs` | Fetch user security and activity audit records | Yes |
| **API-097** | `GET` | `/api/integrations/export/account-data` | Complete GDPR JSON personal data export archive | Yes |
| **API-098** | `GET` | `/api/integrations/system/health` | Service uptime and memory diagnostics | No |
| **API-099** | `DELETE` | `/api/integrations/audit/logs` | Clear account audit log history | Yes |
| **API-100** | `POST` | `/api/integrations/account/deactivate` | Permanently wipe account and private records | Yes |
