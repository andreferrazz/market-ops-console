"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import type { ReactNode } from "react";
import { ChatProvider } from "@/features/assistant/chat-provider";
import { getQueryClient } from "@/lib/query-client";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <NuqsAdapter>
      <QueryClientProvider client={getQueryClient()}>
        <ChatProvider>{children}</ChatProvider>
      </QueryClientProvider>
    </NuqsAdapter>
  );
}
