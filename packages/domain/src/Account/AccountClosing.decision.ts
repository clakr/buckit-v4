import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { Account, ownAccount } from "./Account.aggregate.ts";
import { AccountNameClaim } from "./AccountNameClaim.aggregate.ts";
import { accountNameClaimId } from "./AccountNameClaim.id.ts";
import { AccountNameFreed } from "./AccountNameFreed.event.ts";
import { AccountClosed, AccountNotEmpty, CloseAccount } from "./CloseAccount.command.ts";
import { heldEarmarks } from "./earmarks.ts";

export class AccountClosing extends Domain.Decision(CloseAccount, {
  reads: { account: Account, claim: AccountNameClaim },
  keyOf: (cmd) => ({
    account: cmd.accountId,
    claim: accountNameClaimId(cmd.ownerId, cmd.currentName),
  }),
  decide: Effect.fn(function* ({ account, claim }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    const own = ownAccount(account.state, account.id, userId);
    if (own._tag !== "Open") return yield* own;
    if (claim.state._tag !== "Claimed" || claim.state.accountId !== account.id) {
      return yield* new NameChanged({ name: own.name });
    }
    if (own.balance !== 0 || own.earmarked !== 0) {
      return yield* new AccountNotEmpty({
        balance: own.balance,
        earmarks: heldEarmarks(own.earmarks),
      });
    }
    return [
      account.record(new AccountClosed({ userId, agentId })),
      claim.record(new AccountNameFreed({ accountId: account.id })),
    ];
  }),
  reply: () => ({ command: "CloseAccount", input: {} }),
  transitions: {
    OnlyAnEmptyAccountCloses: ({ before, after }) =>
      before.account._tag === "Open" &&
      before.account.balance === 0 &&
      before.account.earmarked === 0 &&
      after.account._tag === "Closed",
    AClosedAccountFreesItsName: ({ after }) => after.claim._tag === "Free",
    AnAccountIsClosedOnlyByItsOwner: Effect.fn(function* ({ before }) {
      return before.account._tag === "Open" && before.account.ownerId === (yield* CurrentUser);
    }),
  },
}) {}
