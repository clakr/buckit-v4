import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf, noteRefusal } from "../Entry.ts";
import { noteOf } from "../recorded.ts";
import { Account, areExact, ownEntry } from "./Account.aggregate.ts";
import { BalanceTooLarge } from "./BalanceTooLarge.rejection.ts";
import { accountIdOf, entryId, placeOf } from "./Entry.id.ts";
import { otherSideOn } from "./otherSide.ts";
import { pastEntry } from "./pastEntries.ts";
import { EntryAlreadyReversed, EntryReversed } from "./ReverseEntry.command.ts";
import { NotItsOtherSide, ReverseTransfer } from "./ReverseTransfer.command.ts";

export class TransferReversal extends Domain.Decision(ReverseTransfer, {
  reads: { one: Account, other: Account },
  keyOf: (cmd) => ({ one: accountIdOf(cmd.entryId), other: accountIdOf(cmd.otherEntryId) }),
  decide: Effect.fn(function* ({ one, other }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    const first = ownEntry(one.state, one.id, cmd.entryId, userId);
    if (first._tag !== "Found") return yield* first;
    const second = ownEntry(other.state, other.id, cmd.otherEntryId, userId);
    if (second._tag !== "Found") return yield* second;
    if (
      one.id === other.id ||
      first.entry.otherEntryId !== cmd.otherEntryId ||
      second.entry.otherEntryId !== cmd.entryId
    ) {
      return yield* new NotItsOtherSide({
        entryId: cmd.entryId,
        otherEntryId: cmd.otherEntryId,
      });
    }
    // Both sides are always reversed together, so one tells for both.
    if (first.entry.reversedBy !== undefined) {
      return yield* new EntryAlreadyReversed({
        entryId: cmd.entryId,
        reversedBy: entryId(one.id, first.entry.reversedBy),
      });
    }
    const refusal = noteRefusal(cmd);
    if (refusal !== undefined) return yield* refusal;
    const oneChange = 0 - first.entry.change;
    const oneBalance = first.account.balance + oneChange;
    if (!areExact(oneBalance, first.account.earmarked)) {
      return yield* new BalanceTooLarge({ balance: first.account.balance, amount: oneChange });
    }
    const otherChange = 0 - second.entry.change;
    const otherBalance = second.account.balance + otherChange;
    if (!areExact(otherBalance, second.account.earmarked)) {
      return yield* new BalanceTooLarge({
        balance: second.account.balance,
        amount: otherChange,
      });
    }
    const entry = entryOf({ ...cmd, date: first.entry.date }, userId, agentId);
    return [
      one.record(
        new EntryReversed({
          reverses: cmd.entryId,
          change: oneChange,
          balanceAfter: oneBalance,
          otherSide: otherSideOn(other, otherChange),
          ...entry,
        }),
      ),
      other.record(
        new EntryReversed({
          reverses: cmd.otherEntryId,
          change: otherChange,
          balanceAfter: otherBalance,
          otherSide: otherSideOn(one, oneChange),
          ...entry,
        }),
      ),
    ];
  }),
  reply: (_, events) => {
    const [one, other] = events as readonly [EntryReversed, EntryReversed];
    return {
      command: "ReverseTransfer",
      input: { entryId: one.reverses, otherEntryId: other.reverses, ...noteOf(one) },
    };
  },
  transitions: {
    ATransferIsReversedOnBothAccounts: ({ before, after, command }) => {
      if (before.one._tag !== "Open" || before.other._tag !== "Open") return false;
      if (after.one._tag !== "Open" || after.other._tag !== "Open") return false;
      const oneEntry = pastEntry(before.one.entries, placeOf(command.entryId));
      const otherEntry = pastEntry(before.other.entries, placeOf(command.otherEntryId));
      return (
        oneEntry !== undefined &&
        otherEntry !== undefined &&
        oneEntry.otherEntryId === command.otherEntryId &&
        otherEntry.otherEntryId === command.entryId &&
        after.one.balance === before.one.balance - oneEntry.change &&
        after.other.balance === before.other.balance - otherEntry.change
      );
    },
  },
}) {}
