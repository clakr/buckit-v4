import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { sharingEventFields } from "./sharingEvent.ts";

/** The user who did it is the new member. */
export class MemberJoined extends Domain.Event("MemberJoined", {
  ...sharingEventFields,
  email: Schema.String,
}) {}
