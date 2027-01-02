import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { sharingEventFields } from "./sharingEvent.ts";

export class InvitationDeclined extends Domain.Event("InvitationDeclined", {
  ...sharingEventFields,
  email: Schema.String,
}) {}
