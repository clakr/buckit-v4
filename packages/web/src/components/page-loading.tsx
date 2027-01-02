import { AccountsLoading } from "@/components/accounts-loading";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentPage } from "@/lib/pages";

/** What a page shows until its data is there. The name of an account, bucket, goal or debt is part of it. */
export function PageLoading() {
  const { page, isDetail } = useCurrentPage();
  return (
    <main aria-busy>
      {page && !isDetail ? <h1>{page.name}</h1> : <Skeleton className="h-6 w-48" />}
      <p role="status" className="sr-only">
        Loading
      </p>
      <div className="mt-4">
        {page?.name === "Accounts" && !isDetail ? (
          <AccountsLoading />
        ) : (
          <div className="flex flex-col gap-2">
            {["a", "b", "c", "d", "e"].map((row) => (
              <Skeleton key={row} className="h-8 w-full" />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
