import * as Domain from "@alchemy.run/domain";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { Account } from "./Account.aggregate.ts";
import { MoneyEarmarked } from "./EarmarkMoney.command.ts";
import type { EarmarkChange, EntryOutcome } from "./earmarks.ts";
import { entryId } from "./Entry.id.ts";
import { EntryStore } from "./EntryStore.ts";
import { EarmarkMoved } from "./MoveEarmark.command.ts";
import { AccountOpened } from "./OpenAccount.command.ts";
import { AccountReconciled } from "./ReconcileAccount.command.ts";
import { MoneyInRecorded } from "./RecordMoneyIn.command.ts";
import { MoneyOutRecorded } from "./RecordMoneyOut.command.ts";
import { EarmarkReleased } from "./ReleaseEarmark.command.ts";
import { EntryReversed } from "./ReverseEntry.command.ts";
import { TransferReceived, TransferSent } from "./TransferMoney.command.ts";

const indexed = [
  AccountOpened,
  MoneyInRecorded,
  MoneyOutRecorded,
  TransferSent,
  TransferReceived,
  EntryReversed,
  AccountReconciled,
  MoneyEarmarked,
  EarmarkReleased,
  EarmarkMoved,
] as const;

export class EntryIndex extends Domain.Projection("EntryIndex", {
  from: [Account],
  key: Account,
  on: indexed,
}) {}

const changeOf = ({ bucketId, change }: typeof EarmarkChange.Type) => ({ bucketId, change });

const bucketChanges = ({ earmark, otherEarmark }: Omit<EntryOutcome, "balanceAfter">) => ({
  ...(earmark === undefined ? {} : { earmark: changeOf(earmark) }),
  ...(otherEarmark === undefined ? {} : { otherEarmark: changeOf(otherEarmark) }),
});

const whatItRecords = (event: InstanceType<(typeof indexed)[number]>) => {
  switch (event._tag) {
    case "AccountOpened":
      return { kind: "openingBalance", amount: event.openingBalance } as const;
    case "MoneyInRecorded":
      return { kind: "moneyIn", amount: event.amount } as const;
    case "MoneyOutRecorded":
      return { kind: "moneyOut", amount: event.amount, ...bucketChanges(event) } as const;
    case "TransferSent":
      return {
        kind: "transferOut",
        amount: event.amount,
        otherSide: event.otherSide,
        ...bucketChanges(event),
      } as const;
    case "TransferReceived":
      return {
        kind: "transferIn",
        amount: event.amount,
        otherSide: event.otherSide,
        ...bucketChanges(event),
      } as const;
    case "EntryReversed":
      return {
        kind: "reversal",
        amount: event.change,
        reverses: event.reverses,
        ...(event.otherSide === undefined ? {} : { otherSide: event.otherSide }),
        ...bucketChanges(event),
      } as const;
    case "AccountReconciled":
      return { kind: "reconciliation", amount: event.difference } as const;
    case "MoneyEarmarked":
      return {
        kind: "earmark",
        amount: event.amount,
        earmark: { bucketId: event.bucketId, change: event.amount },
      } as const;
    case "EarmarkReleased":
      return {
        kind: "release",
        amount: event.amount,
        earmark: { bucketId: event.bucketId, change: 0 - event.amount },
      } as const;
    case "EarmarkMoved":
      return {
        kind: "earmarkMove",
        amount: event.amount,
        earmark: { bucketId: event.to.bucketId, change: event.amount },
        otherEarmark: { bucketId: event.from.bucketId, change: 0 - event.amount },
      } as const;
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
