import { useSuspenseInfiniteQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { activityQuery, detailsOf, kindNames, settingsQuery, shownDate } from "@/lib/activity";

export const Route = createFileRoute("/_signed-in/activity")({
  loader: ({ context: { queryClient } }) =>
    Promise.all([
      queryClient.fetchInfiniteQuery(activityQuery),
      queryClient.fetchQuery(settingsQuery),
    ]),
  component: Activity,
  errorComponent: () => (
    <main>
      <h1>Activity log</h1>
      <p role="alert">The activity log couldn't be loaded. Reload the page to try again.</p>
      <Link to="/">Back</Link>
    </main>
  ),
});

function Activity() {
  const { user } = Route.useRouteContext();
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const { data, hasNextPage, fetchNextPage, isFetchingNextPage, isFetchNextPageError } =
    useSuspenseInfiniteQuery(activityQuery);
  const entries = data.pages.flatMap((page) =>
    page.entries.map((entry) => ({
      ...entry,
      agentName: page.agentNames[entry.agentId] ?? entry.agentId,
    })),
  );
  const recordedFormat = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    ...(settings.timeZone === null ? {} : { timeZone: settings.timeZone }),
  });

  return (
    <main>
      <h1>Activity log</h1>
      <p>Times are in the time zone {recordedFormat.resolvedOptions().timeZone}.</p>
      {entries.length === 0 ? (
        <p>Nothing has been recorded yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Recorded</TableHead>
              <TableHead>What changed</TableHead>
              <TableHead>Details</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Made by</TableHead>
              <TableHead>Note</TableHead>
              <TableHead>Entry ID</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((entry, index) => (
              <TableRow key={index}>
                <TableCell>{recordedFormat.format(new Date(entry.recordedAt))}</TableCell>
                <TableCell>{kindNames[entry.kind]}</TableCell>
                <TableCell>
                  {detailsOf(entry).map((line, place) => (
                    <p key={place}>{line}</p>
                  ))}
                </TableCell>
                <TableCell>{entry.date !== undefined && shownDate(entry.date)}</TableCell>
                <TableCell>
                  {entry.userId === user.id ? "You" : (entry.madeBy?.name ?? entry.userId)}, with{" "}
                  {entry.agentName}
                </TableCell>
                <TableCell>{entry.note}</TableCell>
                <TableCell>{entry.entryId}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {hasNextPage && (
        <Button disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
          Show more
        </Button>
      )}
      {isFetchNextPageError && <p role="alert">The older entries couldn't be loaded. Try again.</p>}
      <p>
        <Link to="/">Back</Link>
      </p>
    </main>
  );
}
