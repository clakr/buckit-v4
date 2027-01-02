import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AccountId } from "../Account/Account.id.ts";
import { DateBeforeOpening } from "../Account/DateBeforeOpening.rejection.ts";
import { EarmarkReleased } from "../Account/EarmarkReleased.event.ts";
import { PurposeLeftInAccount } from "../Account/PurposeLeftInAccount.event.ts";
import { DateInFuture } from "../DateInFuture.rejection.ts";
import { DatePassed } from "../DatePassed.rejection.ts";
import { InvalidDate } from "../InvalidDate.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";
import { UserTimeZone } from "../UserTimeZone.middleware.ts";
import { ownThingRejects } from "./InviteMember.command.ts";
import { MemberLeft } from "./MemberLeft.event.ts";
import { NotMember } from "./NotMember.rejection.ts";
import { sharedThingFields } from "./sharedThing.ts";

export class OwnerCannotLeave extends Domain.Rejection(
  "OwnerCannotLeave",
  {},
  {
    description:
      "The owner can't leave. They first hand it over to a member, or close it or abandon the goal instead.",
  },
) {}

export class LeavingAccountsDiffer extends Domain.Rejection(
  "LeavingAccountsDiffer",
  { accountIds: Schema.Array(AccountId) },
  {
    description:
      "Leaving a bucket or goal can release money in every account it was ever used in, and those given are not exactly them. They are returned: send the request again with these.",
  },
) {}

export class LeavingReleases extends Domain.Rejection(
  "LeavingReleases",
  { accountIds: Schema.Array(AccountId) },
  {
    description:
      "Leaving releases money that is set aside in these accounts, and needs today's date for it. Tell the user before you go on.",
  },
) {}

export class RemoveMember extends Domain.Command(
  "RemoveMember",
  {
    middleware: [Session, UserTimeZone],
    input: {
      ...sharedThingFields,
      memberId: UserId,
      accountIds: Schema.Array(AccountId),
      date: Schema.optionalKey(Schema.String).annotate({
        description:
          "Today's date for the user, as YYYY-MM-DD. Needed only when money is released by it.",
      }),
    },
    events: [EarmarkReleased, PurposeLeftInAccount, MemberLeft],
    rejects: [
      ...ownThingRejects,
      NotMember,
      OwnerCannotLeave,
      LeavingAccountsDiffer,
      LeavingReleases,
      InvalidDate,
      DateInFuture,
      DatePassed,
      DateBeforeOpening,
    ],
    reply: recordedReply,
  },
  {
    description:
      "End someone's membership of a shared account, bucket or goal. The owner can remove any member, and a member can only leave. When it ends for an account, what that person set aside there is released. When it ends for a bucket or goal, the money in it stays only in accounts that someone still on it is on too, and is released in the others. They no longer see it or its history, and everything they recorded stays for the others.",
  },
) {}
