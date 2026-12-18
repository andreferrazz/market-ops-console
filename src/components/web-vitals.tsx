"use client";

import { useReportWebVitals } from "next/web-vitals";
import { reportVital } from "@/lib/monitoring";

/** Sends Core Web Vitals (LCP, INP, CLS and friends) from real sessions. */
export function WebVitals() {
  useReportWebVitals(reportVital);
  return null;
}
