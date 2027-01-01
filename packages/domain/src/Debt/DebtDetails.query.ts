import * as Domain from "@alchemy.run/domain";
import { streamOf } from "@alchemy.run/domain/Aggregate";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { OwnedAccounts, sortedAccounts } from "../Account/OwnedAccounts.view.ts";
import { OwnedContacts, sortedContacts } from "../Contact/OwnedContacts.view.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { DebtHistory } from "../History/History.projection.ts";
import { HistoryStore } from "../History/HistoryStore.ts";
import { Session } from "../Session.middleware.ts";
import { Debt } from "./Debt.aggregate.ts";
import { DebtId } from "./Debt.id.ts";
import { DebtEntry, debtEventKinds, shownDebtEntry } from "./debtEntry.ts";
import { DebtNotFound } from "./DebtNotFound.rejection.ts";
import { debtsByDate, OwnedDebts } from "./OwnedDebts.view.ts";
import { ShownDebt, shownDebt } from "./shownDebt.ts";

export class DebtDetails extends Domain.Query(
  "DebtDetails",
  {
    middleware: [Session],
    input: { debtId: DebtId },
    success: Schema.Struct({
      ...ShownDebt.fields,
      entries: Schema.Array(DebtEntry).annotate({
        description: "Everything recorded on the debt, the entry recorded last first.",
      }),
    }),
    waitsFor: [OwnedDebts, OwnedContacts, OwnedAccounts, DebtHistory],
    rejects: [DebtNotFound],
  },
  {
    description:
      "One of the user's own debts, settled or not, with what is outstanding and all of its entries: how it started, its payments, its write-off and their reversals.",
  },
) {}

export const DebtDetailsLive = DebtDetails.toLayer(
  Effect.gen(function* () {
    const debts = yield* OwnedDebts;
    const contacts = yield* OwnedContacts;
    const ownedAccounts = yield* OwnedAccounts;
    const { ofKinds } = yield* HistoryStore;
    return Effect.fn(function* ({ debtId }) {
      const userId = yield* CurrentUser;
      const owned = debtsByDate(yield* debts.get(userId).pipe(Effect.orDie));
      const debt = owned.find((one) => one.debtId === debtId);
      if (debt === undefined) return yield* new DebtNotFound({ debtId });
      const accounts = sortedAccounts(yield* ownedAccounts.get(userId).pipe(Effect.orDie));
      const past = yield* ofKinds([streamOf(Debt.ref(debtId))], debtEventKinds);
      return {
        ...shownDebt(debt, sortedContacts(yield* contacts.get(userId).pipe(Effect.orDie))),
        entries: past.flatMap((one) => shownDebtEntry(one, debtId, accounts) ?? []).reverse(),
      };
    });
  }),
);
