import type { Metadata } from "next";
import { Suspense } from "react";
import { RuleForm } from "@/features/alerts/rule-form";
import { RuleList } from "@/features/alerts/rule-list";

export const metadata: Metadata = { title: "Alert rules" };

export default function AlertsPage() {
  return (
    <main
      id="main"
      className="@container relative flex w-full max-w-[1200px] flex-col gap-5 p-6 xl:overflow-y-auto"
    >
      <div>
        <h1 className="font-display text-[28px] leading-tight font-semibold">Alert rules</h1>
        <p className="text-muted">
          Get told when markets cross a line. The preview shows what a rule would flag today.
        </p>
      </div>
      <RuleForm />
      <Suspense fallback={<p className="text-muted">Loading saved rules…</p>}>
        <RuleList />
      </Suspense>
    </main>
  );
}
