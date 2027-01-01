import * as Domain from "@alchemy.run/domain";

export class NotOnePurpose extends Domain.Rejection(
  "NotOnePurpose",
  {},
  {
    description:
      "An earmark is for one bucket or one goal. Give the ID of a bucket or of a goal, not both.",
  },
) {}
