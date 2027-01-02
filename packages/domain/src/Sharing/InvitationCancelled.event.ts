import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { sharingEventFields } from "./sharingEvent.ts";

export class InvitationCancelled extends Domain.Event("InvitationCancelled", {
  ...sharingEventFields,
  email: Schema.String,
}) {}
