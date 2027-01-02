import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { type ActivityPage, detailsOf, type Entry, kindNames } from "@/lib/activity";
import { shownDate } from "@/lib/format";
import type { Settings } from "@/lib/settings";

/** Entries of the activity log, of an account or of a debt, in the order they are given. */
export function EntriesTable({
  entries,
  agentNames,
  userId,
  timeZone,
}: {
  readonly entries: ReadonlyArray<Entry>;
  readonly agentNames: ActivityPage["agentNames"];
  readonly userId: string;
  readonly timeZone: Settings["timeZone"];
}) {
  const recordedFormat = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    ...(timeZone === null ? {} : { timeZone }),
  });
  if (entries.length === 0) return <p>Nothing has been recorded yet.</p>;
  return (
    <>
      <p>Times are in the time zone {recordedFormat.resolvedOptions().timeZone}.</p>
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
                {entry.userId === userId ? "You" : (entry.madeBy?.name ?? entry.userId)}, with{" "}
                {agentNames[entry.agentId] ?? entry.agentId}
              </TableCell>
              <TableCell>{entry.note}</TableCell>
              <TableCell>{entry.entryId}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}
