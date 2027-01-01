import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { isExact } from "../Amount.ts";
import { BlankName } from "../BlankName.rejection.ts";
import { todayFor } from "../CalendarDate.ts";
import { decimalsOf, isCurrency } from "../Currency.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentTimeZone } from "../CurrentTimeZone.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf, entryRefusal } from "../Entry.ts";
import { InexactAmount } from "../InexactAmount.rejection.ts";
import { isBlank, isTooLong, longestName } from "../Name.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { noteOf, recorded } from "../recorded.ts";
import { UnknownCurrency } from "../UnknownCurrency.rejection.ts";
import { isUuid } from "../Uuid.ts";
import { Account } from "./Account.aggregate.ts";
import { AccountNameClaim } from "./AccountNameClaim.aggregate.ts";
import { accountNameClaimId } from "./AccountNameClaim.id.ts";
import { AccountNameClaimed } from "./AccountNameClaimed.event.ts";
import { AccountNameTaken } from "./AccountNameTaken.rejection.ts";
import {
  AccountAlreadyOpen,
  AccountOpened,
  InvalidAccountId,
  NegativeOpeningBalance,
  OpenAccount,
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
    const today = todayFor(yield* CurrentTimeZone, now);
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    if (!isUuid(cmd.accountId)) return yield* new InvalidAccountId({ accountId: cmd.accountId });
    if (account.state._tag !== "Unopened") {
      return yield* new AccountAlreadyOpen({ accountId: account.id });
    }
    if (isBlank(cmd.name)) return yield* new BlankName();
    if (isTooLong(cmd.name)) return yield* new NameTooLong({ longest: longestName });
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
    const refusal = entryRefusal(cmd, today);
    if (refusal !== undefined) return yield* refusal;
    return [
      account.record(
        new AccountOpened({
          ownerId: cmd.ownerId,
          name: cmd.name,
          currency: cmd.currency,
          decimals: decimalsOf(cmd.currency),
          openingBalance: cmd.openingBalance,
          ...entryOf(cmd, userId, agentId),
        }),
      ),
      claim.record(new AccountNameClaimed({ accountId: account.id })),
    ];
  }),
  reply: (_, events) => {
    const opened = recorded(events, "AccountOpened");
    const { accountId } = recorded(events, "AccountNameClaimed");
    const { ownerId, name, currency, openingBalance, date } = opened;
    return {
      command: "OpenAccount",
      input: { accountId, ownerId, name, currency, openingBalance, date, ...noteOf(opened) },
    };
  },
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
