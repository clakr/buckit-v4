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

/** The accounts page's tabs, search, filters and table, before its accounts are there. */
export function AccountsLoading() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-8 w-20" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-8 flex-1 sm:max-w-64" />
        <Skeleton className="h-8 w-24" />
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            {Object.entries(accountColumns).map(([id, name]) => (
              <TableHead key={id}>{name}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {["a", "b", "c", "d", "e"].map((row) => (
            <TableRow key={row}>
              <TableCell>
                <Skeleton className="h-4 w-28" />
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2.5">
                  <Skeleton className="size-8 rounded-full" />
                  <div className="flex flex-col gap-1">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-4 w-32" />
                  </div>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
