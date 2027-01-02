import * as Domain from "@alchemy.run/domain";

export class InvitationNotFound extends Domain.Rejection(
  "InvitationNotFound",
  {},
  {
    description:
      "There is no such invitation. It may have been answered or cancelled, or what it was for has ended.",
  },
) {}
