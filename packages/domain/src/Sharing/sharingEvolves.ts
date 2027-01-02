import {
  type Shared,
  withInvitationEnded,
  withInvited,
  withJoined,
  withLeft,
  withNewOwner,
} from "./members.ts";

/** How a view that shows an account, a bucket or a goal follows whom it is shared with. */
export const sharingEvolves = {
  MemberInvited: <Thing extends Shared>(
    thing: Thing | null,
    event: Parameters<typeof withInvited>[1],
  ) => thing && withInvited(thing, event),
  InvitationCancelled: <Thing extends Shared>(
    thing: Thing | null,
    event: Parameters<typeof withInvitationEnded>[1],
  ) => thing && withInvitationEnded(thing, event),
  InvitationDeclined: <Thing extends Shared>(
    thing: Thing | null,
    event: Parameters<typeof withInvitationEnded>[1],
  ) => thing && withInvitationEnded(thing, event),
  MemberJoined: <Thing extends Shared>(
    thing: Thing | null,
    event: Parameters<typeof withJoined>[1],
  ) => thing && withJoined(thing, event),
  MemberLeft: <Thing extends Shared>(thing: Thing | null, event: Parameters<typeof withLeft>[1]) =>
    thing && withLeft(thing, event),
};

export const ownershipEvolve = <Thing extends Shared>(
  thing: Thing | null,
  event: Parameters<typeof withNewOwner>[1],
) => thing && withNewOwner(thing, event);
