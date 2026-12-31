# CloudWise — 2 to 3 Minute Demo Video Script

Target length: **2 min 45 sec**  
Setup before recording:
- Open `http://localhost:3000` (or your live Vercel URL) with the **Benchmark Test Case** preloaded.
- Open two extra browser tabs: `/how-we-decide` and `/health`.
- Have `config/rates.ts` open in your editor to show the live change.

---

### 0:00 – 0:20 | Intro & Health Check
- **Say:** "Hi, I'm `<Your Name>`, roll number `<Your Roll No>`. This is **CloudWise**, my solution for Problem 2 — a stateless cloud service-model and cost advisor built with Next.js App Router, TypeScript, Tailwind, Recharts, Vitest, jsPDF, and Neon Postgres on free plans only."
- **Show:** Switch to the `/health` tab. Point out `roll_no`, `problem: 2`, and the 7-character `commit` SHA with `Cache-Control: no-store`.

### 0:20 – 0:55 | Benchmark Test Case & Cost Breakdown
- **Say:** "On the Advisor page, the form connects directly to `POST /api/estimate`. Let's load the exact benchmark case: 50 req/s off-peak, 500 req/s from 08 to 17, 100 GB storage, 50 GB data out, and 200 users."
- **Show:** Scroll to the **Monthly Cost Breakdown** table. Point out:
  - On-demand IaaS: **₹11,730**
  - Reserved IaaS: **₹14,274**
  - PaaS: **₹11,970**
  - SaaS: **₹30,000**
  - On-premise: **₹19,333.33**
  - Bonus Mixed IaaS plan: **₹10,578** (1 reserved Small + on-demand burst)
- **Mention:** "Compute, storage, and transfer sit in separate columns, and storage/transfer are excluded from SaaS and On-Premise as specified. All assumption flags are visible right underneath."

### 0:55 – 1:25 | Elasticity Simulator & Break-Even Chart
- **Say:** "Next is the elasticity simulator. Comparing hourly needed instances against fixed peak provisioning shows **51.0% waste** and **₹11,760 saved per month**."
- **Show:** Hover over Hour `08` on the chart. Point out the highlighted breach hours: **IaaS breach at 08**, **PaaS breaches at 08, 09, 10** (because PaaS scales +1 instance/hour).
- **Show:** Scroll to the bonus **On-Premise Break-Even Chart**. Point out **Month 84** against On-Demand IaaS. Toggle to **Reserved IaaS** or **PaaS** to show it updates dynamically.

### 1:25 – 1:50 | Recommendation Engine & `/how-we-decide`
- **Say:** "CloudWise returns exactly one service model and one deployment model with reasons quoting the actual inputs."
- **Show:** Switch to the **College ERP** template (campus data + bursty traffic) and click **Analyze Workload**. Show how it switches to **IaaS / hybrid Cloud** quoting peak vs average ratio.
- **Show:** Open `/how-we-decide` and say: "Both the API engine and this page read the exact same ordered arrays in `lib/rules.ts` and constants in `config/rates.ts`."

### 1:50 – 2:20 | Saved Scenarios, Compare & PDF Export
- **Say:** "When Neon `DATABASE_URL` is connected, scenarios persist statelessly in Postgres at `/scenario/{id}`."
- **Show:** Click **Save Scenario (Neon)**, open `/scenarios`, open `/scenario/{id}`, and open `/compare` to show two scenarios side-by-side with the cost delta and overlaid 24-hour traffic chart.
- **Show:** Click **Export PDF Report** to download a clean jsPDF summary.

### 2:20 – 2:45 | Tests & Architecture Close
- **Say:** "All calculation rules are verified by Vitest unit tests, and the project uses zero paid services or credit cards. Changing a single rate in `config/rates.ts` updates the API, UI, and tests immediately. Thank you!"
