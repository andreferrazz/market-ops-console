"use client";

import Link from "next/link";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { trailFor } from "@/lib/url/scope";
import { useScope, useScopeHref } from "./use-dashboard-state";

export function Breadcrumb() {
  const index = useDatasetIndex();
  const hrefFor = useScopeHref();
  const trail = trailFor(index, useScope());
  return (
    <nav aria-label="Drill path">
      <ol className="text-muted flex flex-wrap items-center gap-2">
        {trail.map((crumb, i) => {
          const last = i === trail.length - 1;
          return (
            <li key={crumb.label} className="flex items-center gap-2">
              {i > 0 && <span aria-hidden="true">/</span>}
              {last ? (
                <span aria-current="page" className="text-ink font-semibold">
                  {crumb.label}
                </span>
              ) : (
                <Link
                  href={hrefFor(crumb.scope)}
                  className="text-above hover:text-above-strong underline"
                >
                  {crumb.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
