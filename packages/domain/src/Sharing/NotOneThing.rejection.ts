import * as Domain from "@alchemy.run/domain";

export class NotOneThing extends Domain.Rejection(
  "NotOneThing",
  {},
  { description: "Sharing is about one account, one bucket or one goal. Give exactly one ID." },
) {}
