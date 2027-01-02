import { InvitationCancelled } from "./InvitationCancelled.event.ts";
import { InvitationDeclined } from "./InvitationDeclined.event.ts";
import { MemberInvited } from "./MemberInvited.event.ts";
import { MemberJoined } from "./MemberJoined.event.ts";
import { MemberLeft } from "./MemberLeft.event.ts";
import { OwnershipHandedOver } from "./OwnershipHandedOver.event.ts";

/** What an account, a bucket and a goal all record about whom they are shared with. */
export const sharingEvents = [
  MemberInvited,
  InvitationCancelled,
  InvitationDeclined,
  MemberJoined,
  MemberLeft,
  OwnershipHandedOver,
] as const;
