import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AgentId } from "../Agent.id.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";

export class TimeZoneSet extends Domain.Event("TimeZoneSet", {
  timeZone: Schema.String,
  userId: UserId,
  agentId: AgentId,
}) {}

export class UnknownTimeZone extends Domain.Rejection(
  "UnknownTimeZone",
  { timeZone: Schema.String },
  { description: "The time zone must be an IANA name, such as Asia/Manila." },
) {}

export class SetTimeZone extends Domain.Command(
  "SetTimeZone",
  {
    middleware: [Session],
    input: {
      ownerId: UserId.annotate({ description: "The ID of the user whose settings these are." }),
      timeZone: Schema.String.annotate({
        description: "The IANA name of the time zone, such as Asia/Manila.",
      }),
    },
    events: [TimeZoneSet],
    rejects: [NotOwner, UnknownTimeZone],
  },
  {
    description:
      "Set or change the user's time zone, which decides what date it is for them. No recorded date changes.",
  },
) {}
