import { Link } from "@tanstack/react-router";
import { Amounts } from "@/components/amounts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { peopleNames } from "@/lib/people";
import type { Bucket } from "@/lib/queries";

/** The overview has only open buckets, and doesn't say so of each. */
type Listed = Pick<Bucket, "bucketId" | "name" | "people" | "totals"> &
  Partial<Pick<Bucket, "closed">>;

export function BucketsTable({
  buckets,
  userId,
}: {
  readonly buckets: ReadonlyArray<Listed>;
  readonly userId: string;
}) {
  if (buckets.length === 0) return <p>There are no buckets.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Bucket</TableHead>
          <TableHead>Holds</TableHead>
          <TableHead>Shared with</TableHead>
          <TableHead>State</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {buckets.map(({ bucketId, name, totals, people, closed = false }) => (
          <TableRow key={bucketId}>
            <TableCell>
              <Link to="/buckets/$bucketId" params={{ bucketId }}>
                {name}
              </Link>
            </TableCell>
            <TableCell>
              <Amounts amounts={totals} />
            </TableCell>
            <TableCell>{peopleNames(people, userId)}</TableCell>
            <TableCell>{closed ? "Closed" : "Open"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
