import * as Domain from "@alchemy.run/domain";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { Account } from "./Account.aggregate.ts";
import { entryId } from "./Entry.id.ts";
import { EntryStore } from "./EntryStore.ts";
import { AccountOpened } from "./OpenAccount.command.ts";
import { AccountReconciled } from "./ReconcileAccount.command.ts";
import { MoneyInRecorded } from "./RecordMoneyIn.command.ts";
import { MoneyOutRecorded } from "./RecordMoneyOut.command.ts";
import { EntryReversed } from "./ReverseEntry.command.ts";

export class EntryIndex extends Domain.Projection("EntryIndex", {
  from: [Account],
  key: Account,
  on: [AccountOpened, MoneyInRecorded, MoneyOutRecorded, EntryReversed, AccountReconciled],
}) {}

const whatItRecords = (
  event: AccountOpened | MoneyInRecorded | MoneyOutRecorded | EntryReversed | AccountReconciled,
) => {
  switch (event._tag) {
    case "AccountOpened":
      return { kind: "openingBalance", amount: event.openingBalance } as const;
    case "MoneyInRecorded":
      return { kind: "moneyIn", amount: event.amount } as const;
    case "MoneyOutRecorded":
      return { kind: "moneyOut", amount: event.amount } as const;
    case "EntryReversed":
      return { kind: "reversal", amount: event.change, reverses: event.reverses } as const;
    case "AccountReconciled":
      return { kind: "reconciliation", amount: event.difference } as const;
  }
};

export const EntryIndexLive = EntryIndex.toLayer(
  Effect.gen(function* () {
    const { store } = yield* EntryStore;
    return (batch) =>
      store(
        batch.map(({ source, event, envelope }) => ({
          date: event.date,
          place: envelope.seq,
          entry: {
            entryId: entryId(source.id, envelope.seq),
            accountId: source.id,
            ...whatItRecords(event),
            date: event.date,
            recordedAt: DateTime.formatIso(envelope.at),
            userId: event.userId,
            agentId: event.agentId,
            ...(event.note === undefined ? {} : { note: event.note }),
          },
        })),
      );
  }),
);
