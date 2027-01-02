import type { UseSuspenseInfiniteQueryResult, InfiniteData } from "@tanstack/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { EntriesTable } from "@/components/entries-table";
import { Button } from "@/components/ui/button";
import type { ActivityPage } from "@/lib/activity";
import { settingsQuery } from "@/lib/settings";

/** Entries that are read a page at a time, with a button for older ones. */
export function PagedEntries({
  query: { data, hasNextPage, fetchNextPage, isFetchingNextPage, isFetchNextPageError },
  userId,
}: {
  readonly query: UseSuspenseInfiniteQueryResult<InfiniteData<ActivityPage>>;
  readonly userId: string;
}) {
  const { data: settings } = useSuspenseQuery(settingsQuery);
  return (
    <>
      <EntriesTable
        entries={data.pages.flatMap(({ entries }) => entries)}
        agentNames={Object.assign({}, ...data.pages.map(({ agentNames }) => agentNames))}
        userId={userId}
        timeZone={settings.timeZone}
      />
      {hasNextPage && (
        <Button disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
          Show more
        </Button>
      )}
      {isFetchNextPageError && <p role="alert">The older entries couldn't be loaded. Try again.</p>}
    </>
  );
}
