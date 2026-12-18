"use client";

import Link from "next/link";
import { useState } from "react";
import { StatusGlyph, STATUS_LABEL } from "@/components/status-chip";
import type { Scope } from "@/lib/data/selectors";
import type { Status } from "@/lib/data/schema";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { useScope, useScopeHref } from "./use-dashboard-state";

const GLYPH_CLASS: Record<Status, string> = {
  on_track: "text-above",
  at_risk: "text-below",
  off_track: "text-ink",
};

function sameScope(a: Scope, b: Scope): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** The whole hierarchy in one list, so drilling never loses sight of the siblings. */
export function MarketTree() {
  const index = useDatasetIndex();
  const [open, setOpen] = useState(false);
  const current = useScope();
  const hrefFor = useScopeHref();
  const { regions, markets, products } = index.dataset;
  const openMarketId =
    current.level === "market" || current.level === "product" ? current.marketId : null;

  const item = (
    scope: Scope,
    label: string,
    indent: string,
    extra?: React.ReactNode,
    bold = false,
  ) => {
    const active = sameScope(scope, current);
    return (
      <Link
        href={hrefFor(scope)}
        aria-current={active ? "page" : undefined}
        className={`flex min-h-8 items-center gap-2 rounded-md pr-2 text-[13px] ${indent} ${
          active
            ? "bg-ink text-surface font-semibold"
            : `hover:bg-line ${bold ? "font-semibold" : ""}`
        }`}
      >
        {extra}
        {label}
      </Link>
    );
  };

  // On a phone the tree would push the content a screen and a half down, so it
  // starts folded there. From `md` up it is always shown and the button is gone.
  return (
    <div className="flex w-full flex-col md:contents">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="market-tree"
        onClick={() => setOpen((on) => !on)}
        className="border-line bg-surface mx-3 mt-3 flex min-h-11 items-center justify-between rounded-(--radius-control) border px-3 font-semibold md:hidden"
      >
        Browse markets
        <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      <nav
        id="market-tree"
        aria-label="Markets"
        className={`${open ? "flex" : "hidden"} relative w-full flex-col gap-0.5 p-3 md:flex md:w-60 md:shrink-0 xl:overflow-y-auto`}
      >
        {item({ level: "portfolio" }, "Portfolio", "pl-2", null, true)}
        <ul className="flex flex-col gap-0.5">
          {regions.map((region) => (
            <li key={region.id}>
              {item({ level: "region", regionId: region.id }, region.name, "pl-5", null, true)}
              <ul className="flex flex-col gap-0.5">
                {markets
                  .filter((m) => m.regionId === region.id)
                  .map((market) => (
                    <li key={market.id}>
                      {item(
                        { level: "market", marketId: market.id },
                        market.name,
                        "pl-7",
                        <>
                          <StatusGlyph
                            status={market.kpis.status}
                            className={
                              current.level !== "product" && openMarketId === market.id
                                ? ""
                                : GLYPH_CLASS[market.kpis.status]
                            }
                          />
                          <span className="sr-only">{STATUS_LABEL[market.kpis.status]}:</span>
                        </>,
                      )}
                      {openMarketId === market.id && (
                        <ul className="flex flex-col gap-0.5">
                          {products.map((product) => (
                            <li key={product.id}>
                              {item(
                                {
                                  level: "product",
                                  marketId: market.id,
                                  productId: product.id,
                                },
                                product.name,
                                "pl-12",
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
              </ul>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
