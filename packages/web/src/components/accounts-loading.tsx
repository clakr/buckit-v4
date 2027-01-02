import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { accountColumns } from "@/lib/accounts";

/** The accounts page's search, filters and table, before its accounts are there. */
export function AccountsLoading() {
  const columns = Object.entries(accountColumns);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-8 w-full sm:w-64" />
        {["currency", "state", "sharing"].map((filter) => (
          <Skeleton key={filter} className="h-8 w-24" />
        ))}
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map(([id, name]) => (
              <TableHead key={id}>{name}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {["a", "b", "c", "d", "e"].map((row) => (
            <TableRow key={row}>
              {columns.map(([id]) => (
                <TableCell key={id}>
                  <Skeleton className="h-4 w-24" />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
