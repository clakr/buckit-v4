import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import {
  Account,
  areExact,
  canReverse,
  makerOf,
  usableAccount,
} from "../Account/Account.aggregate.ts";
import { BalanceTooLarge } from "../Account/BalanceTooLarge.rejection.ts";
import { pastDistribution } from "../Account/distributions.ts";
import { accountIdOf, entryId, placeOf } from "../Account/Entry.id.ts";
import { NotMakerOrOwner } from "../Account/NotMakerOrOwner.rejection.ts";
import { pastEntry } from "../Account/pastEntries.ts";
import { EntryAlreadyReversed, EntryNotFound } from "../Account/ReverseEntry.command.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { Debt, ownDebt } from "../Debt/Debt.aggregate.ts";
import { DebtEntryReversed } from "../Debt/ReverseDebtEntry.command.ts";
import { entryOf, noteRefusal } from "../Entry.ts";
import { noteOf, recorded } from "../recorded.ts";
import {
  balanceWithoutPayments,
  debtsPaidBy,
  earmarkedAfterReversal,
  isPaidOnExactly,
  outstandingWithoutPayment,
  paidBy,
  paymentOn,
  takenBackFrom,
} from "./reversal.ts";
import {
  DistributionDebtsDiffer,
  DistributionReversed,
  EntryNotDistribution,
  ReverseDistribution,
} from "./ReverseDistribution.command.ts";

export class DistributionReversal extends Domain.Decision(ReverseDistribution, {
  reads: { account: Account, debts: Debt },
  keyOf: (cmd: ReverseDistribution) => ({
    account: accountIdOf(cmd.entryId),
    debts: [...new Set(cmd.debtIds)],
  }),
  decide: Effect.fn(function* ({ account, debts }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    const state = usableAccount(account.state, account.id, userId);
    if (state._tag === "AccountIsClosed") return yield* state;
    const notFound = new EntryNotFound({ entryId: cmd.entryId });
    if (state._tag !== "Open") return yield* notFound;
    const past = pastDistribution(state.distributions, placeOf(cmd.entryId));
    if (past?._tag !== "Distribution") {
      const isOther =
        past !== undefined || pastEntry(state.entries, placeOf(cmd.entryId)) !== undefined;
      return yield* isOther ? new EntryNotDistribution({ entryId: cmd.entryId }) : notFound;
    }
    if (!canReverse(state, past, userId)) {
      return yield* new NotMakerOrOwner({ entryId: cmd.entryId });
    }
    if (past.reversedBy !== undefined) {
      return yield* new EntryAlreadyReversed({
        entryId: cmd.entryId,
        reversedBy: entryId(account.id, past.reversedBy),
      });
    }
    const refusal = noteRefusal(cmd);
    if (refusal !== undefined) return yield* refusal;
    const differs = new DistributionDebtsDiffer({ debtIds: debtsPaidBy(past) });
    if (!isPaidOnExactly(past, debts)) return yield* differs;
    for (const debt of debts) {
      if (ownDebt(debt.state, debt.id, userId)._tag !== "Started") {
        return yield* new NotMakerOrOwner({ entryId: cmd.entryId });
      }
      if (outstandingWithoutPayment(debt, past) < 0) return yield* differs;
    }

    const change = paidBy(past);
    const balanceAfter = balanceWithoutPayments(state.balance, past);
    const earmarks = takenBackFrom(state, past, {
      madeBy: makerOf(state, past),
      reversedBy: userId,
    });
    const earmarkedAfter = earmarkedAfterReversal(state.earmarked, earmarks);
    if (!areExact(balanceAfter, earmarkedAfter)) {
      return yield* new BalanceTooLarge({ balance: state.balance, amount: change });
    }
    const entry = entryOf({ ...cmd, date: past.date }, userId, agentId);
    return [
      account.record(
        new DistributionReversed({
          reverses: cmd.entryId,
          change,
          balanceAfter,
          earmarks,
          earmarkedAfter,
          debts: debts.map((debt) => ({
            debtId: debt.id,
            entryId: entryId(debt.id, debt.version + 1),
            amount: paymentOn(past, debt.id, "amount"),
          })),
          ...entry,
        }),
      ),
      ...debts.map((debt) =>
        debt.record(
          new DebtEntryReversed({
            ownerId: userId,
            reverses: paymentOn(past, debt.id, "entryId"),
            change: paymentOn(past, debt.id, "amount"),
            outstandingAfter: outstandingWithoutPayment(debt, past),
            otherSide: {
              accountId: account.id,
              entryId: entryId(account.id, account.version + 1),
              amount: paymentOn(past, debt.id, "amount"),
            },
            ...entry,
          }),
        ),
      ),
    ];
  }),
  reply: (_, events) => {
    const reversed = recorded(events, "DistributionReversed");
    return {
      command: "ReverseDistribution",
      input: { entryId: reversed.reverses, ...noteOf(reversed) },
      earmarks: reversed.earmarks,
    };
  },
  transitions: {
    OnlyADistributionIsReversedAndOnlyOnce: ({ before, command }) => {
      if (before.account._tag !== "Open") return false;
      const past = pastDistribution(before.account.distributions, placeOf(command.entryId));
      return past?._tag === "Distribution" && past.reversedBy === undefined;
    },
  },
}) {}
