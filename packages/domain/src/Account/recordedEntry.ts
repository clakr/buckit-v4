import { MoneyDistributed } from "../Distribution/DistributeMoney.command.ts";
import { DistributionReversed } from "../Distribution/ReverseDistribution.command.ts";
import { purposeOf } from "../Purpose.ts";
import type { AccountId } from "./Account.id.ts";
import type { DebtSide } from "./debtSide.ts";
import { MoneyEarmarked } from "./EarmarkMoney.command.ts";
import { EarmarkReleased } from "./EarmarkReleased.event.ts";
import { changedParts, type EarmarkChange, type EntryOutcome } from "./earmarks.ts";
import { entryId } from "./Entry.id.ts";
import type { AccountEntry } from "./EntryStore.ts";
import { EarmarkMoved } from "./MoveEarmark.command.ts";
import { AccountOpened } from "./OpenAccount.command.ts";
import { AccountReconciled } from "./ReconcileAccount.command.ts";
import { MoneyInRecorded } from "./RecordMoneyIn.command.ts";
import { MoneyOutRecorded } from "./RecordMoneyOut.command.ts";
import { EntryReversed } from "./ReverseEntry.command.ts";
import { TransferReceived, TransferSent } from "./TransferMoney.command.ts";

/** Every event that is an entry of its account. */
export const entryEvents = [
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
  MoneyDistributed,
  DistributionReversed,
] as const;

type EntryEvent = InstanceType<(typeof entryEvents)[number]>;

const changeOf = (changed: typeof EarmarkChange.Type) => ({
  ...purposeOf(changed),
  change: changed.change,
  ...changedParts(changed),
});

const earmarkChanges = ({ earmark, otherEarmark }: Omit<EntryOutcome, "balanceAfter">) => ({
  ...(earmark === undefined ? {} : { earmark: changeOf(earmark) }),
  ...(otherEarmark === undefined ? {} : { otherEarmark: changeOf(otherEarmark) }),
});

const debtOf = ({ debt }: { readonly debt?: typeof DebtSide.Type }) =>
  debt === undefined ? {} : { debt };

const whatItRecords = (event: EntryEvent) => {
  switch (event._tag) {
    case "AccountOpened":
      return { kind: "openingBalance", amount: event.openingBalance } as const;
    case "MoneyInRecorded":
      return { kind: "moneyIn", amount: event.amount, ...debtOf(event) } as const;
    case "MoneyOutRecorded":
      return {
        kind: "moneyOut",
        amount: event.amount,
        ...debtOf(event),
        ...earmarkChanges(event),
      } as const;
    case "TransferSent":
      return {
        kind: "transferOut",
        amount: event.amount,
        otherSide: event.otherSide,
        ...earmarkChanges(event),
      } as const;
    case "TransferReceived":
      return {
        kind: "transferIn",
        amount: event.amount,
        otherSide: event.otherSide,
        ...earmarkChanges(event),
      } as const;
    case "EntryReversed":
      return {
        kind: "reversal",
        amount: event.change,
        reverses: event.reverses,
        ...(event.otherSide === undefined ? {} : { otherSide: event.otherSide }),
        ...debtOf(event),
        ...earmarkChanges(event),
      } as const;
    case "AccountReconciled":
      return { kind: "reconciliation", amount: event.difference } as const;
    case "MoneyEarmarked":
      return {
        kind: "earmark",
        amount: event.amount,
        earmark: { ...purposeOf(event), change: event.amount },
      } as const;
    case "EarmarkReleased":
      return {
        kind: "release",
        amount: event.amount,
        earmark: changeOf({ ...event, change: 0 - event.amount }),
      } as const;
    case "EarmarkMoved":
      return {
        kind: "earmarkMove",
        amount: event.amount,
        earmark: { ...purposeOf(event.to), change: event.amount },
        otherEarmark: changeOf({ ...event.from, change: 0 - event.amount }),
      } as const;
    case "MoneyDistributed":
      return {
        kind: "distribution",
        amount: event.amount,
        distribution: {
          ...(event.planId === undefined ? {} : { planId: event.planId }),
          earmarks: event.earmarks.map(({ amount, heldAfter: _, ...line }) => ({
            ...line,
            change: amount,
          })),
          debts: event.debts,
        },
      } as const;
    case "DistributionReversed":
      return {
        kind: "reversal",
        amount: event.change,
        reverses: event.reverses,
        distribution: { earmarks: event.earmarks.map(changeOf), debts: event.debts },
      } as const;
  }
};

/** An entry as it is read, from the event that recorded it. */
export const recordedEntry = (
  event: EntryEvent,
  {
    accountId,
    place,
    recordedAt,
  }: { readonly accountId: AccountId; readonly place: number; readonly recordedAt: string },
): typeof AccountEntry.Type => ({
  entryId: entryId(accountId, place),
  accountId,
  ...whatItRecords(event),
  date: event.date,
  recordedAt,
  userId: event.userId,
  agentId: event.agentId,
  ...(event.note === undefined ? {} : { note: event.note }),
});
