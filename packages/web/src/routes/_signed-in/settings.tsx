import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { shownDate } from "@/lib/format";
import { settingsQuery } from "@/lib/settings";

export const Route = createFileRoute("/_signed-in/settings")({
  loader: ({ context: { queryClient } }) => queryClient.fetchQuery(settingsQuery),
  component: Settings,
});

function Settings() {
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const { homeCurrencies, timeZone, today } = settings;

  return (
    <main>
      <h1>Settings</h1>
      <dl>
        <dt>Home currencies</dt>
        <dd>{homeCurrencies.length === 0 ? "Not set" : homeCurrencies.join(", ")}</dd>
        <dt>Time zone</dt>
        <dd>{timeZone ?? "Not set"}</dd>
        {today !== null && (
          <>
            <dt>Today there</dt>
            <dd>{shownDate(today)}</dd>
          </>
        )}
      </dl>
      <p>To change them, ask your agent.</p>
    </main>
  );
}
