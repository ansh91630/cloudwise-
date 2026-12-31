# CloudWise

## 1. Project Overview

- **Project name:** CloudWise
- **Student name:** Ansh
- **Roll number:** `2500320100219`
- **Problem statement:** Problem 2 — Cloud Service-Model and Cost Advisor
- **Summary (≤ 15 words):** Stateless advisor comparing cloud service models, hourly elasticity, SLA breaches, and monthly deployment costs.

---

## 2. System Parameters and Their File

Every rate, capacity, utilization threshold, discount, and assumption flag lives in **one single source of truth**: [`config/rates.ts`](config/rates.ts).

| Parameter | Value in `config/rates.ts` |
|---|---|
| Target utilization | `70%` (integer formula `ceil(rps * 100 / (capacity * 70))`) |
| Minimum instances per hour | `1` |
| Scale-up delay | `1 hour` (SLA impact only; billing uses `needed`) |
| Month length | `30 days` (`720 hours`) |
| IaaS VMs | Small ₹4/h (100 req/s), Medium ₹8/h (200 req/s), Large ₹16/h (400 req/s) |
| Reserved IaaS | `40%` off (billed `60%` for all `720 hours`, sized for peak) |
| PaaS | ₹6/h per instance, `150 req/s`, scales up `+1` instance/hour |
| SaaS | ₹150/user/month, unlimited traffic capacity |
| On-Premise | ₹2,40,000 per server amortized over `36 months` + ₹3,000/month upkeep (`400 req/s`) |
| Storage | ₹2/GB-month (IaaS & PaaS only) |
| Data transfer out | ₹5/GB (IaaS & PaaS only) |

Recommendation rules live in one shared ordered array in [`lib/rules.ts`](lib/rules.ts), imported by both `POST /api/estimate` and `/how-we-decide`.

---

## 3. Technical Architecture

Standalone Mermaid source (ready to paste into [mermaid.live](https://mermaid.live) to export as PNG): [`docs/architecture.mmd`](docs/architecture.mmd).

```mermaid
flowchart LR
  User["Browser / Student / Evaluator"]

  subgraph Vercel["Vercel Hobby (Serverless PaaS - Free, No Card)"]
    UI["Next.js App Router UI<br/>Advisor, Scenarios, Compare, How We Decide"]
    Health["GET /health<br/>(force-dynamic, no-store)"]
    Estimate["POST /api/estimate<br/>(Validation + Pure Calculations)"]
    ScenariosAPI["/api/scenarios<br/>(GET, POST, DELETE)"]
    AiAPI["POST /api/parse-workload<br/>(Optional Bonus Helper)"]
  end

  subgraph Config["Shared Single Source of Truth"]
    Rates["config/rates.ts<br/>Rates and Assumption Flags"]
    Rules["lib/rules.ts<br/>Ordered Decision Rules"]
  end

  Neon[("Neon Postgres<br/>(Free DBaaS - JSONB scenarios)")]
  LLM["Optional Free AI API<br/>(Groq or Gemini Studio)"]
  PDF["Client-Side jsPDF<br/>PDF Scenario Export"]

  User -->|HTTPS| UI
  User -->|GET| Health
  UI -->|JSON Workload| Estimate
  UI -->|Save / Load / Compare| ScenariosAPI
  UI -->|Optional Text| AiAPI
  UI -->|Export| PDF

  Estimate --> Rates
  Estimate --> Rules
  UI -->|How We Decide| Rules
  UI -->|Assumptions Panel| Rates
  ScenariosAPI -->|HTTP SQL| Neon
  AiAPI -.->|Optional HTTPS| LLM
```

| Component | Where it runs | Cloud model | Why this model |
|---|---|---|---|
| Frontend UI (Next.js App Router + Tailwind + Recharts) | Vercel Hobby CDN & serverless rendering | **PaaS** | Zero server/OS patching; automatic HTTPS previews on every Git push. |
| Backend API (`/health`, `/api/estimate`, `/api/scenarios`, `/api/parse-workload`) | Vercel Serverless Functions | **PaaS (Serverless)** | Stateless pay-per-invocation functions scale automatically without idle VMs. |
| Database (`scenarios` table) | Neon Postgres (Free tier) | **DBaaS / PaaS** | Serverless Postgres over HTTP (`@neondatabase/serverless`), scales to zero when idle. |
| Report Export Storage | Generated on the user's browser via `jsPDF` | **Client-side** | Zero object-storage cost or disk state on the server. |
| Source Control & CI | Public GitHub repository + Vercel Git integration | **SaaS** | Managed version control, commit SHA injection, and automated deploys. |

---

## 4. Proof of Zero Cost

Every service used runs strictly on a permanently free tier with **no credit card required** and **no paid upgrade enabled**:

| Service | Plan | Credit Card Required? | Cost |
|---|---|---|---|
| GitHub | Free (Public Repo) | No | ₹0 |
| Vercel | Hobby | No | ₹0 |
| Neon Postgres | Free Tier (`@neondatabase/serverless`) | No | ₹0 |
| Recharts, jsPDF, Vitest, Tailwind CSS, Next.js | Open Source (MIT/Apache) | No | ₹0 |
| Optional AI helper (Groq or Google AI Studio Gemini) | Free tier (optional; manual entry works without it) | No | ₹0 |

---

## 5. Scaling to 800 Users

- **What fails first:**
  1. **Database connections (classic TCP Postgres):** If 800 concurrent users hit serverless functions simultaneously, traditional pooled TCP drivers exhaust `max_connections` quickly. CloudWise avoids this by using Neon's stateless **HTTP driver** (`@neondatabase/serverless`).
  2. **Cold starts & burst latency:** A sudden jump (like the benchmark 50 → 500 req/s step at hour 08) triggers concurrent serverless function boots or VM scale-up lag.
  3. **Read-heavy listing/compare routes:** Repeated `GET /api/scenarios` queries would hit the database continuously; adding indexed queries (already in `db/schema.sql`), pagination, and short edge caching for read-only catalog views keeps latency low.
  4. **Optional AI free-tier rate limits:** At 800 users, free Groq/Gemini quotas throttle requests first — handled gracefully with HTTP 502/503 fallback so manual workload entry never stops working.
- **How serverless elasticity handles it:**
  - `POST /api/estimate` is **100% stateless and CPU-light** (microseconds of pure TypeScript math, zero disk/memory writes), so Vercel spawns parallel function instances horizontally as traffic climbs and scales back to zero when idle.
  - Because `scenarios` stores precomputed `estimate` JSONB alongside `workload` JSONB, `/scenario/[id]` and `/compare` serve reads with a single indexed primary-key lookup.

---

## 6. Setup and API

### Local Setup

```powershell
Copy-Item .env.example .env.local
# Edit .env.local:
#   ROLL_NO=<your roll number>
#   DATABASE_URL=<optional Neon Postgres connection string for saving scenarios>
#   GROQ_API_KEY / GEMINI_API_KEY=<optional free AI helper key>

npm install
npm test        # Runs Vitest unit tests (benchmark test case verified)
npm run dev     # Starts http://localhost:3000
```

### Production Build Check

```powershell
npm run typecheck
npm run build
npm run start
```

### API Reference

| Method & Path | Purpose | Status Codes |
|---|---|---|
| `GET /health` | Uncached health payload `{ "roll_no", "problem": 2, "commit" }` | `200` |
| `POST /api/estimate` | Validates workload JSON and returns full costs, elasticity, SLA breaches, recommendation, and break-even data | `200`, `400` |
| `GET /api/scenarios` | Lists saved scenarios from Neon Postgres (newest first) | `200`, `503` (if `DATABASE_URL` unset) |
| `POST /api/scenarios` | Validates workload, recomputes estimate server-side, saves to Neon | `201`, `400`, `503` |
| `GET /api/scenarios/[id]` | Fetches one saved scenario by UUID | `200`, `400`, `404`, `503` |
| `DELETE /api/scenarios/[id]` | Deletes one saved scenario by UUID | `200`, `400`, `404`, `503` |
| `POST /api/parse-workload` | Optional bonus: plain English → validated workload JSON (requires free `GROQ_API_KEY` or `GEMINI_API_KEY`) | `200`, `400`, `502`, `503` |

Example `POST /api/estimate` request (benchmark test case):

```powershell
$body = @{
  users = 200
  hourlyRps = @(50,50,50,50,50,50,50,50,500,500,500,500,500,500,500,500,500,500,50,50,50,50,50,50)
  storageGb = 100
  dataOutGb = 50
  needsOsControl = $false
  dataMustStayOnCampus = $false
  sharedWithOtherColleges = $false
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/estimate" -ContentType "application/json" -Body $body
```

---

## 7. Important Links

- **Public GitHub Repository:** https://github.com/ansh91630/cloudwise-
- **Live Vercel Deployment:** https://cloudwise-psi-puce.vercel.app
- **Health Endpoint:** https://cloudwise-psi-puce.vercel.app/health
- **How We Decide (Rules & Rates):** https://cloudwise-psi-puce.vercel.app/how-we-decide
- **Demo Video (2 min 58 sec, MP4):** [`docs/cloudwise-demo.mp4`](docs/cloudwise-demo.mp4) · [GitHub link](https://github.com/ansh91630/cloudwise-/blob/main/docs/cloudwise-demo.mp4) (script in [`docs/demo-script.md`](docs/demo-script.md))
- **Architecture Diagram (PNG & Mermaid):** [`docs/architecture.png`](docs/architecture.png) · [GitHub link](https://github.com/ansh91630/cloudwise-/blob/main/docs/architecture.png) · [`docs/architecture.mmd`](docs/architecture.mmd)

---

## 8. Declaration (Including AI Tools)

I declare that this submission is my individual work for the 48-hour college hackathon and that every file can be explained and modified live during the viva. I used an AI coding assistant (Antigravity / Gemini) as a coding mentor and pair programmer to scaffold Next.js boilerplate, review TypeScript types, generate unit test assertions against the benchmark specification, and refine documentation. All requirements, calculations, test outputs, and deployment settings were reviewed and verified.
