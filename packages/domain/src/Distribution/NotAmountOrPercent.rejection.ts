import * as Domain from "@alchemy.run/domain";

export class NotAmountOrPercent extends Domain.Rejection(
  "NotAmountOrPercent",
  {},
  {
    description:
      "A line takes either a fixed amount or a percent of the full amount. One of these lines has both, or neither.",
  },
) {}
