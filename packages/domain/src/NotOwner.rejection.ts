import * as Domain from "@alchemy.run/domain";

export class NotOwner extends Domain.Rejection(
  "NotOwner",
  {},
  { description: "A user can only make things that will be their own." },
) {}
