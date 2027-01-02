import * as Domain from "@alchemy.run/domain";

export class NewOwnerHasName extends Domain.Rejection(
  "NewOwnerHasName",
  {},
  {
    description:
      "The member has something of their own with the same name. One of the two needs another name first.",
  },
) {}
