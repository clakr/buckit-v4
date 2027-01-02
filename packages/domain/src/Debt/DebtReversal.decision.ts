import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { Account, reversibleEntry, reversalOn } from "../Account/Account.aggregate.ts";
import { accountIdOf, entryId, placeOf } from "../Account/Entry.id.ts";
import { otherSideOn } from "../Account/otherSide.ts";
import { pastEntry } from "../Account/pastEntries.ts";
import {
  EntryAlreadyReversed,
  EntryNotFound,
  EntryReversed,
} from "../Account/ReverseEntry.command.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf, noteRefusal } from "../Entry.ts";
import { noteOf, recorded } from "../recorded.ts";
import { Debt, ownDebt } from "./Debt.aggregate.ts";
import { debtIdOf } from "./debtIdOf.ts";
import {
  AccountEntryDiffers,
  DebtEntryReversed,
  LaterEntriesRemain,
  ReverseDebtEntry,
} from "./ReverseDebtEntry.command.ts";

export class DebtReversal extends Domain.Decision(ReverseDebtEntry, {
  reads: { debt: Debt, accounts: Account },
  keyOf: (cmd: ReverseDebtEntry) => ({
    debt: debtIdOf(cmd.entryId),
    accounts: cmd.accountEntryId === undefined ? [] : [accountIdOf(cmd.accountEntryId)],
  }),
  decide: Effect.fn(function* ({ debt, accounts: [account] }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    const own = ownDebt(debt.state, debt.id, userId);
    if (own._tag !== "Started") return yield* new EntryNotFound({ entryId: cmd.entryId });
    const entry = pastEntry(own.entries, placeOf(cmd.entryId));
    if (entry === undefined) return yield* new EntryNotFound({ entryId: cmd.entryId });
    const { accountEntryId } = entry;
    const differs = new AccountEntryDiffers({
      entryId: cmd.entryId,
      ...(accountEntryId === undefined ? {} : { accountEntryId }),
    });
    // First, so that a retry that doesn't know the account yet learns it.
    if (accountEntryId !== cmd.accountEntryId) return yield* differs;
    if (entry.reversedBy !== undefined) {
      return yield* new EntryAlreadyReversed({
        entryId: cmd.entryId,
        reversedBy: entryId(debt.id, entry.reversedBy),
      });
    }
    const refusal = noteRefusal(cmd);
    if (refusal !== undefined) return yield* refusal;
    const change = 0 - entry.change;
    const outstandingAfter = own.outstanding + change;
    if (outstandingAfter < 0) {
      return yield* new LaterEntriesRemain({ outstanding: own.outstanding, change });
    }
    const fields = entryOf({ ...cmd, date: entry.date }, userId, agentId);
    const reversed = {
      ownerId: own.ownerId,
      reverses: cmd.entryId,
      change,
      outstandingAfter,
      ...fields,
    };
    if (account === undefined || accountEntryId === undefined) {
      return [debt.record(new DebtEntryReversed(reversed))];
    }
    const found = reversibleEntry(account.state, account.id, accountEntryId, userId);
    if (found._tag !== "Found") return yield* found;
    if (found.entry.debtEntryId !== cmd.entryId) return yield* differs;
    const onAccount = reversalOn(found.account, found.entry, userId);
    if (onAccount._tag !== "Reversed") return yield* onAccount;
    return [
      debt.record(
        new DebtEntryReversed({
          ...reversed,
          otherSide: otherSideOn(account, onAccount.does.change),
        }),
      ),
      account.record(
        new EntryReversed({
          reverses: accountEntryId,
          ...onAccount.does,
          debt: { debtId: debt.id, entryId: entryId(debt.id, debt.version + 1), amount: change },
          ...fields,
        }),
      ),
    ];
  }),
  reply: (_, events) => {
    const reversal = recorded(events, "DebtEntryReversed");
    const onAccount = events.find((event) => event._tag === "EntryReversed");
    return {
      command: "ReverseDebtEntry",
      input: {
        entryId: reversal.reverses,
        ...(onAccount === undefined ? {} : { accountEntryId: onAccount.reverses }),
        ...noteOf(reversal),
      },
      notTakenBack: onAccount?.earmark?.notTakenBack ?? 0,
    };
  },
  transitions: {
    AReversalTakesBackADebtsEntryOnce: ({ before, after, command }) => {
      if (before.debt._tag !== "Started" || after.debt._tag !== "Started") return false;
      const entry = pastEntry(before.debt.entries, placeOf(command.entryId));
      return (
        entry !== undefined &&
        entry.reversedBy === undefined &&
        after.debt.outstanding === before.debt.outstanding - entry.change &&
        after.debt.outstanding >= 0
      );
    },
  },
}) {}
