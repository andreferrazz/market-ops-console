import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { Suspense, type ReactElement } from "react";

/** Renders inside the same providers the app uses, with an empty query cache. */
export function renderApp(ui: ReactElement, { search = "" }: { search?: string } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <NuqsTestingAdapter searchParams={search}>
      <QueryClientProvider client={client}>
        <Suspense fallback={<p>Loading</p>}>{ui}</Suspense>
      </QueryClientProvider>
    </NuqsTestingAdapter>,
  );
}
