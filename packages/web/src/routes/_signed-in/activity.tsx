import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PagedEntries } from "@/components/paged-entries";
import { activityQuery } from "@/lib/activity";
import { settingsQuery } from "@/lib/settings";

export const Route = createFileRoute("/_signed-in/activity")({
  loader: ({ context: { queryClient } }) =>
    Promise.all([
      queryClient.fetchInfiniteQuery(activityQuery),
      queryClient.fetchQuery(settingsQuery),
    ]),
  component: Activity,
});

function Activity() {
  const { user } = Route.useRouteContext();
  return (
    <main>
      <h1>Activity log</h1>
      <PagedEntries query={useSuspenseInfiniteQuery(activityQuery)} userId={user.id} />
    </main>
  );
}
