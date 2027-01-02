import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { UserId } from "../User.id.ts";
import { sharingEventFields } from "./sharingEvent.ts";

/** When someone else did it, they were removed. */
export class MemberLeft extends Domain.Event("MemberLeft", {
  ...sharingEventFields,
  memberId: UserId,
  email: Schema.String,
}) {}
