import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { BlankName } from "../BlankName.rejection.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { isBlank, isTooLong, longestName } from "../Name.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recorded } from "../recorded.ts";
import { Account, ownAccount } from "./Account.aggregate.ts";
import { AccountNameClaim } from "./AccountNameClaim.aggregate.ts";
import { accountNameClaimId } from "./AccountNameClaim.id.ts";
import { AccountNameClaimed } from "./AccountNameClaimed.event.ts";
import { AccountNameFreed } from "./AccountNameFreed.event.ts";
import { AccountNameTaken } from "./AccountNameTaken.rejection.ts";
import { AccountRenamed, RenameAccount } from "./RenameAccount.command.ts";

export class AccountRenaming extends Domain.Decision(RenameAccount, {
  reads: { account: Account, currentClaim: AccountNameClaim, newClaim: AccountNameClaim },
  keyOf: (cmd) => ({
    account: cmd.accountId,
    currentClaim: accountNameClaimId(cmd.ownerId, cmd.currentName),
    newClaim: accountNameClaimId(cmd.ownerId, cmd.name),
  }),
  decide: Effect.fn(function* ({ account, currentClaim, newClaim }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    const own = ownAccount(account.state, account.id, userId);
    if (own._tag !== "Open") return yield* own;
    if (isBlank(cmd.name)) return yield* new BlankName();
    if (isTooLong(cmd.name)) return yield* new NameTooLong({ longest: longestName });
    if (currentClaim.state._tag !== "Claimed" || currentClaim.state.accountId !== account.id) {
      return yield* new NameChanged({ name: own.name });
    }
    const renamed = account.record(new AccountRenamed({ name: cmd.name, userId, agentId }));
    if (newClaim.id === currentClaim.id) return [renamed];
    if (newClaim.state._tag === "Claimed") {
      return yield* new AccountNameTaken({ accountId: newClaim.state.accountId });
    }
    return [
      renamed,
      currentClaim.record(new AccountNameFreed({ accountId: account.id })),
      newClaim.record(new AccountNameClaimed({ accountId: account.id })),
    ];
  }),
  reply: (_, events) => {
    const { name } = recorded(events, "AccountRenamed");
    return { command: "RenameAccount", input: { name } };
  },
  transitions: {
    ARenamedAccountHasItsNameClaimed: ({ after, command }) =>
      after.account._tag === "Open" &&
      after.account.name === command.name &&
      after.newClaim._tag === "Claimed" &&
      after.newClaim.accountId === command.accountId,
    ARenameLeavesTheMoneyAlone: ({ before, after }) =>
      before.account._tag === "Open" &&
      after.account._tag === "Open" &&
      after.account.balance === before.account.balance &&
      after.account.earmarked === before.account.earmarked,
  },
}) {}
