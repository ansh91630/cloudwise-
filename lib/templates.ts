import type { WorkloadInput } from "./types";

export interface WorkloadTemplate {
  id: string;
  name: string;
  description: string;
  workload: WorkloadInput;
}

/**
 * Ready-to-load 24-hour workload templates for the form and viva demos.
 * Every array has exactly 24 entries representing hours 00 through 23.
 */
export const WORKLOAD_TEMPLATES: readonly WorkloadTemplate[] = [
  {
    id: "benchmark",
    name: "Benchmark Test Case",
    description:
      "Exact hackathon test case: 50 req/s off-peak, 500 req/s (08–17), 100 GB storage, 50 GB out, 200 users.",
    workload: {
      name: "Benchmark Test Case",
      users: 200,
      hourlyRps: [
        50, 50, 50, 50, 50, 50, 50, 50, // 00-07
        500, 500, 500, 500, 500, 500, 500, 500, 500, 500, // 08-17
        50, 50, 50, 50, 50, 50, // 18-23
      ],
      storageGb: 100,
      dataOutGb: 50,
      needsOsControl: false,
      dataMustStayOnCampus: false,
      sharedWithOtherColleges: false,
    },
  },
  {
    id: "college-erp",
    name: "College ERP",
    description:
      "Campus attendance, fees, and exam portal — busy 09–16, quiet overnight, data stays on campus.",
    workload: {
      name: "College ERP",
      users: 800,
      hourlyRps: [
        10, 8, 6, 5, 5, 10, 25, 80, // 00-07
        180, 340, 480, 400, 260, 350, 380, 300, 190, 120, // 08-17
        90, 70, 55, 40, 25, 15, // 18-23
      ],
      storageGb: 250,
      dataOutGb: 120,
      needsOsControl: true,
      dataMustStayOnCampus: true,
      sharedWithOtherColleges: false,
    },
  },
  {
    id: "food-delivery",
    name: "Food Delivery",
    description:
      "Sharp lunch (12–14) and dinner (19–22) spikes with low overnight orders on public cloud.",
    workload: {
      name: "Food Delivery App",
      users: 1200,
      hourlyRps: [
        40, 25, 15, 10, 10, 15, 35, 80, // 00-07
        120, 140, 160, 280, 620, 580, 320, 180, 200, 310, // 08-17
        540, 760, 720, 520, 280, 110, // 18-23
      ],
      storageGb: 180,
      dataOutGb: 400,
      needsOsControl: false,
      dataMustStayOnCampus: false,
      sharedWithOtherColleges: false,
    },
  },
];

export const DEFAULT_WORKLOAD: WorkloadInput = WORKLOAD_TEMPLATES[0].workload;
