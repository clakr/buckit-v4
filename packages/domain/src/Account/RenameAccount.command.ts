import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AgentId } from "../Agent.id.ts";
import { BlankName } from "../BlankName.rejection.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";
import { AccountId } from "./Account.id.ts";
import { AccountIsClosed } from "./AccountIsClosed.rejection.ts";
import { AccountNameClaimed } from "./AccountNameClaimed.event.ts";
import { AccountNameFreed } from "./AccountNameFreed.event.ts";
import { AccountNameTaken } from "./AccountNameTaken.rejection.ts";
import { AccountNotFound } from "./AccountNotFound.rejection.ts";

export class AccountRenamed extends Domain.Event("AccountRenamed", {
  name: Schema.String,
  userId: UserId,
  agentId: AgentId,
}) {}

export class RenameAccount extends Domain.Command(
  "RenameAccount",
  {
    middleware: [Session],
    input: {
      accountId: AccountId,
      ownerId: UserId,
      currentName: Schema.String,
      name: Schema.String.annotate({ description: "The account's new name." }),
    },
    events: [AccountRenamed, AccountNameFreed, AccountNameClaimed],
    rejects: [
      NotOwner,
      AccountNotFound,
      AccountIsClosed,
      BlankName,
      NameTooLong,
      NameChanged,
      AccountNameTaken,
    ],
    reply: recordedReply,
  },
  {
    description:
      "Give an account another name. Its old name can then be used for another account.",
  },
) {}
