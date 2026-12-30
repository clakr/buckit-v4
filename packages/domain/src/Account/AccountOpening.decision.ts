import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { isExact } from "../Amount.ts";
import { isAfter, isCalendarDate, latestDateAt } from "../CalendarDate.ts";
import { decimalsOf, isCurrency } from "../Currency.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { isBlank, isTooLong, longestName } from "../Name.ts";
import { isUuid } from "../Uuid.ts";
import { Account } from "./Account.aggregate.ts";
import { AccountNameClaim } from "./AccountNameClaim.aggregate.ts";
import { accountNameClaimId } from "./AccountNameClaim.id.ts";
import {
  AccountAlreadyOpen,
  AccountNameClaimed,
  AccountNameTaken,
  AccountNameTooLong,
  AccountOpened,
  BlankAccountName,
  DateInFuture,
  InexactAmount,
  InvalidAccountId,
  InvalidDate,
  NegativeOpeningBalance,
  NotOwner,
  OpenAccount,
  UnknownCurrency,
} from "./OpenAccount.command.ts";

export class AccountOpening extends Domain.Decision(OpenAccount, {
  reads: { account: Account, claim: AccountNameClaim },
  keyOf: (cmd) => ({
    account: cmd.accountId,
    claim: accountNameClaimId(cmd.ownerId, cmd.name),
  }),
  decide: Effect.fn(function* ({ account, claim }, cmd, { now }) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    if (!isUuid(cmd.accountId)) return yield* new InvalidAccountId({ accountId: cmd.accountId });
    if (account.state._tag === "Open") {
      return yield* new AccountAlreadyOpen({ accountId: account.id });
    }
    if (isBlank(cmd.name)) return yield* new BlankAccountName();
    if (isTooLong(cmd.name)) return yield* new AccountNameTooLong({ longest: longestName });
    if (claim.state._tag === "Claimed") {
      return yield* new AccountNameTaken({ accountId: claim.state.accountId });
    }
    if (!isCurrency(cmd.currency)) return yield* new UnknownCurrency({ currency: cmd.currency });
    if (!isExact(cmd.openingBalance)) {
      return yield* new InexactAmount({ amount: cmd.openingBalance });
    }
    if (cmd.openingBalance < 0) {
      return yield* new NegativeOpeningBalance({ openingBalance: cmd.openingBalance });
    }
    if (!isCalendarDate(cmd.date)) return yield* new InvalidDate({ date: cmd.date });
    const latest = latestDateAt(now);
    if (isAfter(cmd.date, latest)) return yield* new DateInFuture({ date: cmd.date, latest });
    return [
      account.record(
        new AccountOpened({
          ownerId: cmd.ownerId,
          name: cmd.name,
          currency: cmd.currency,
          decimals: decimalsOf(cmd.currency),
          openingBalance: cmd.openingBalance,
          date: cmd.date,
          userId,
          agentId,
          ...(cmd.note === undefined ? {} : { note: cmd.note }),
        }),
      ),
      claim.record(new AccountNameClaimed({ accountId: account.id })),
    ];
  }),
  transitions: {
    AnAccountOpensOnce: ({ before }) => before.account._tag === "Unopened",
    AnAccountOpensWithItsNameClaimed: ({ after, command }) =>
      after.claim._tag === "Claimed" && after.claim.accountId === command.accountId,
    AnAccountOpensForTheUserWhoAsked: Effect.fn(function* ({ after }) {
      return after.account._tag === "Open" && after.account.ownerId === (yield* CurrentUser);
    }),
    AnAccountOpensWithItsOpeningBalance: ({ after, command }) =>
      after.account._tag === "Open" &&
      after.account.balance === command.openingBalance &&
      after.account.balance >= 0,
  },
}) {}
