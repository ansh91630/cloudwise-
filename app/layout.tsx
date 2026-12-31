import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "CloudWise — Cloud Service-Model & Cost Advisor",
  description:
    "Compare IaaS, PaaS, SaaS, and on-premise cloud costs, elasticity, SLA breaches, and service/deployment model recommendations.",
};

/**
 * Root layout shared by every page in the App Router.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased">
        <Navbar />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
          {children}
        </main>
        <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
          CloudWise &middot; Stateless Next.js App Router + Vercel Serverless + Neon Postgres (₹ INR rates from{" "}
          <code className="rounded bg-slate-100 px-1 py-0.5">config/rates.ts</code>)
        </footer>
      </body>
    </html>
  );
}
