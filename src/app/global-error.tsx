"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/monitoring";

/** Last resort: the root layout itself failed, so this draws its own document. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => reportError(error, "root layout"), [error]);
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: 24, lineHeight: 1.5 }}>
        <title>Something went wrong</title>
        <h1>Market Ops could not start</h1>
        <p>The problem has been reported. Reloading usually fixes it.</p>
        <button
          type="button"
          onClick={() => retry()}
          style={{ padding: "10px 18px", fontSize: 16 }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
