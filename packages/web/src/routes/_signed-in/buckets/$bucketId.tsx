import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Amounts } from "@/components/amounts";
import { NotFound } from "@/components/not-found";
import { HeldInAccounts, PurposePeople } from "@/components/purpose-details";
import { accountsQuery, bucketQuery } from "@/lib/queries";

export const Route = createFileRoute("/_signed-in/buckets/$bucketId")({
  loader: ({ context: { queryClient }, params: { bucketId } }) =>
    Promise.all([
      queryClient.fetchQuery(bucketQuery(bucketId)),
      queryClient.fetchQuery(accountsQuery({})),
    ]),
  component: Bucket,
  notFoundComponent: NotFound,
});

function Bucket() {
  const { user } = Route.useRouteContext();
  const { bucketId } = Route.useParams();
  const { data: bucket } = useSuspenseQuery(bucketQuery(bucketId));
  const { data: accounts } = useSuspenseQuery(accountsQuery({}));

  return (
    <main>
      <h1>{bucket.name}</h1>
      <dl>
        <dt>Holds</dt>
        <dd>
          <Amounts amounts={bucket.totals} />
        </dd>
        <dt>State</dt>
        <dd>{bucket.closed ? "Closed" : "Open"}</dd>
        <dt>ID</dt>
        <dd>{bucket.bucketId}</dd>
      </dl>
      <h2>In each account</h2>
      <HeldInAccounts earmarks={bucket.earmarks} accounts={accounts} userId={user.id} />
      <PurposePeople {...bucket} />
    </main>
  );
}
