import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf, noteRefusal } from "../Entry.ts";
import { noteOf, recorded } from "../recorded.ts";
import { Account, reversibleEntry, reversalOn } from "./Account.aggregate.ts";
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
    const { entryId: oneEntryId, otherEntryId } = cmd;
    const notItsOtherSide = new NotItsOtherSide({ entryId: oneEntryId, otherEntryId });
    if (one.id === other.id) return yield* notItsOtherSide;
    const first = reversibleEntry(one.state, one.id, oneEntryId, userId);
    if (first._tag !== "Found") return yield* first;
    const second = reversibleEntry(other.state, other.id, otherEntryId, userId);
    if (second._tag !== "Found") return yield* second;
    if (first.entry.otherEntryId !== otherEntryId || second.entry.otherEntryId !== oneEntryId) {
      return yield* notItsOtherSide;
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
    const oneReversed = reversalOn(first.account, first.entry, userId);
    if (oneReversed._tag !== "Reversed") return yield* oneReversed;
    const otherReversed = reversalOn(second.account, second.entry, userId);
    if (otherReversed._tag !== "Reversed") return yield* otherReversed;
    const entry = entryOf({ ...cmd, date: first.entry.date }, userId, agentId);
    return [
      one.record(
        new EntryReversed({
          reverses: cmd.entryId,
          ...oneReversed.does,
          otherSide: otherSideOn(other, otherReversed.does.change),
          ...entry,
        }),
      ),
      other.record(
        new EntryReversed({
          reverses: cmd.otherEntryId,
          ...otherReversed.does,
          otherSide: otherSideOn(one, oneReversed.does.change),
          ...entry,
        }),
      ),
    ];
  }),
  reply: (_, events) => {
    const one = recorded(events, "EntryReversed");
    const other = recorded(events, "EntryReversed", 1);
    return {
      command: "ReverseTransfer",
      input: { entryId: one.reverses, otherEntryId: other.reverses, ...noteOf(one) },
      notTakenBack: one.earmark?.notTakenBack ?? 0,
      otherNotTakenBack: other.earmark?.notTakenBack ?? 0,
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
