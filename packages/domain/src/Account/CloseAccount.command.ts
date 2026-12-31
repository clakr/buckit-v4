import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AgentId } from "../Agent.id.ts";
import { Amount } from "../Amount.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";
import { AccountId } from "./Account.id.ts";
import { AccountIsClosed } from "./AccountIsClosed.rejection.ts";
import { AccountNameFreed } from "./AccountNameFreed.event.ts";
import { AccountNotFound } from "./AccountNotFound.rejection.ts";
import { HeldEarmark } from "./earmarks.ts";

export class AccountClosed extends Domain.Event("AccountClosed", {
  userId: UserId,
  agentId: AgentId,
}) {}

export class AccountNotEmpty extends Domain.Rejection(
  "AccountNotEmpty",
  { balance: Amount, earmarks: Schema.Array(HeldEarmark) },
  {
    description:
      "An account closes only with a balance of zero and no earmarks. What is left is returned, in the currency's smallest unit.",
  },
) {}

export class CloseAccount extends Domain.Command(
  "CloseAccount",
  {
    middleware: [Session],
    input: { accountId: AccountId, ownerId: UserId, currentName: Schema.String },
    events: [AccountClosed, AccountNameFreed],
    rejects: [NotOwner, AccountNotFound, AccountIsClosed, NameChanged, AccountNotEmpty],
    reply: recordedReply,
  },
  {
    description:
      "Close an account that is no longer used. It must have a balance of zero and no earmarks. Closing is final: nothing can be recorded on the account afterwards, and none of its entries can be reversed. It leaves the list, its entries can still be read, and its name can be used again.",
  },
) {}
