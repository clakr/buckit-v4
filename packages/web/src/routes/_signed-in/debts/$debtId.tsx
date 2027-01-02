import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { whoOwes } from "@/components/debts-table";
import { EntriesTable } from "@/components/entries-table";
import { NotFound } from "@/components/not-found";
import { money, shownDate } from "@/lib/format";
import { debtEntriesOf, debtQuery } from "@/lib/queries";
import { settingsQuery } from "@/lib/settings";

export const Route = createFileRoute("/_signed-in/debts/$debtId")({
  loader: async ({ context: { queryClient }, params: { debtId } }) => {
    const [debt] = await Promise.all([
      queryClient.fetchQuery(debtQuery(debtId)),
      queryClient.fetchQuery(settingsQuery),
    ]);
    return { crumb: `Debt with ${debt.contact.name}` };
  },
  component: Debt,
  notFoundComponent: NotFound,
});

function Debt() {
  const { user } = Route.useRouteContext();
  const { debtId } = Route.useParams();
  const { data: debt } = useSuspenseQuery(debtQuery(debtId));
  const { data: settings } = useSuspenseQuery(settingsQuery);

  return (
    <main>
      <h1>Debt with {debt.contact.name}</h1>
      <dl>
        <dt>Who owes</dt>
        <dd>{whoOwes(debt)}</dd>
        <dt>Outstanding</dt>
        <dd>{money(debt.outstanding, debt)}</dd>
        <dt>Started with</dt>
        <dd>{money(debt.amount, debt)}</dd>
        <dt>Started on</dt>
        <dd>{shownDate(debt.date)}</dd>
        {debt.note !== undefined && (
          <>
            <dt>Note</dt>
            <dd>{debt.note}</dd>
          </>
        )}
        <dt>State</dt>
        <dd>{debt.settled ? "Settled" : "Outstanding"}</dd>
        <dt>ID</dt>
        <dd>{debt.debtId}</dd>
      </dl>
      <h2>Entries</h2>
      <EntriesTable
        entries={debtEntriesOf(debt)}
        agentNames={debt.agentNames}
        userId={user.id}
        timeZone={settings.timeZone}
      />
    </main>
  );
}
