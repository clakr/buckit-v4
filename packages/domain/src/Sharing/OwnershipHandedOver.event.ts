import * as Domain from "@alchemy.run/domain";
import { UserId } from "../User.id.ts";
import { Member } from "./members.ts";
import { sharingEventFields } from "./sharingEvent.ts";

export class OwnershipHandedOver extends Domain.Event("OwnershipHandedOver", {
  ...sharingEventFields,
  /** The new owner, who was a member. */
  ownerId: UserId,
  /** The owner until then, who stays as a member. */
  formerOwner: Member,
}) {}
