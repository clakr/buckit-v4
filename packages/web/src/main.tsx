import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { NotFound } from "@/components/not-found";
import { PageLoading } from "@/components/page-loading";
import { parseSearch, stringifySearch } from "@/lib/search";
import { routeTree } from "./routeTree.gen.ts";
import "./styles.css";

// Long enough for a page to use what was read while the user pointed at its link.
// Anything older is read again, behind a skeleton.
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 10_000 } } });

const router = createRouter({
  routeTree,
  defaultPreload: "intent",
  // The query client alone decides what is still fresh.
  defaultPreloadStaleTime: 0,
  defaultStaleReloadMode: "blocking",
  // Just enough for data that is already there to show without a flash of the skeleton.
  defaultPendingMs: 50,
  defaultPendingMinMs: 0,
  defaultPendingComponent: PageLoading,
  parseSearch,
  stringifySearch,
  context: { queryClient },
  defaultErrorComponent: () => (
    <main>
      <p role="alert">This page couldn't be loaded. Reload it to try again.</p>
    </main>
  ),
  defaultNotFoundComponent: NotFound,
  Wrap: ({ children }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  ),
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root element");

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
