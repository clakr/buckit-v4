import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentEmail } from "../CurrentEmail.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recorded } from "../recorded.ts";
import { isOn } from "../Sharing/members.ts";
import { NewOwnerHasName } from "../Sharing/NewOwnerHasName.rejection.ts";
import { NotMember } from "../Sharing/NotMember.rejection.ts";
import { OwnershipHandedOver } from "../Sharing/OwnershipHandedOver.event.ts";
import { Account, ownAccount } from "./Account.aggregate.ts";
import { AccountNameClaim } from "./AccountNameClaim.aggregate.ts";
import { accountNameClaimId } from "./AccountNameClaim.id.ts";
import { AccountNameClaimed } from "./AccountNameClaimed.event.ts";
import { AccountNameFreed } from "./AccountNameFreed.event.ts";
import { HandOverAccount } from "./HandOverAccount.command.ts";

export class AccountHandingOver extends Domain.Decision(HandOverAccount, {
  reads: { account: Account, claim: AccountNameClaim, newClaim: AccountNameClaim },
  keyOf: (cmd) => ({
    account: cmd.accountId,
    claim: accountNameClaimId(cmd.ownerId, cmd.currentName),
    newClaim: accountNameClaimId(cmd.newOwnerId, cmd.currentName),
  }),
  decide: Effect.fn(function* ({ account, claim, newClaim }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    const own = ownAccount(account.state, account.id, userId);
    if (own._tag !== "Open") return yield* own;
    const { newOwnerId } = cmd;
    // The owner is never among the members, so they can't hand it over to themselves.
    if (newOwnerId === userId || !isOn(own, newOwnerId)) {
      return yield* new NotMember({ memberId: newOwnerId });
    }
    if (claim.state._tag !== "Claimed" || claim.state.accountId !== account.id) {
      return yield* new NameChanged({ name: own.name });
    }
    if (newClaim.state._tag === "Claimed") return yield* new NewOwnerHasName();
    return [
      account.record(
        new OwnershipHandedOver({
          accountId: account.id,
          ownerId: newOwnerId,
          formerOwner: { userId, email: yield* CurrentEmail },
          userId,
          agentId,
        }),
      ),
      claim.record(new AccountNameFreed({ accountId: account.id })),
      newClaim.record(new AccountNameClaimed({ accountId: account.id })),
    ];
  }),
  reply: (_, events) => {
    const { ownerId } = recorded(events, "OwnershipHandedOver");
    return { command: "HandOverAccount", input: { newOwnerId: ownerId } };
  },
  transitions: {
    OnlyTheOwnerHandsOver: Effect.fn(function* ({ before }) {
      return before.account._tag === "Open" && before.account.ownerId === (yield* CurrentUser);
    }),
    TheNewOwnerHasItsNameClaimed: ({ after, command }) =>
      after.account._tag === "Open" &&
      after.account.ownerId === command.newOwnerId &&
      after.claim._tag === "Free" &&
      after.newClaim._tag === "Claimed" &&
      after.newClaim.accountId === command.accountId,
  },
}) {}
