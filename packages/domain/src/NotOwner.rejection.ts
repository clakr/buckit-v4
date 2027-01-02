import * as Domain from "@alchemy.run/domain";

export class NotOwner extends Domain.Rejection(
  "NotOwner",
  {},
  {
    description:
      "Only the owner can do this. A user can't make things for someone else, and a member can't share, rename, change, close or end what is shared with them.",
  },
) {}
