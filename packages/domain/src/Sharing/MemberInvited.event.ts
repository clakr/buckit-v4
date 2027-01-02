import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { sharingEventFields } from "./sharingEvent.ts";

export class MemberInvited extends Domain.Event("MemberInvited", {
  ...sharingEventFields,
  email: Schema.String,
}) {}
