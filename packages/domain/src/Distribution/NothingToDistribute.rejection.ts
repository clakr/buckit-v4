import * as Domain from "@alchemy.run/domain";

export class NothingToDistribute extends Domain.Rejection(
  "NothingToDistribute",
  {},
  {
    description:
      "No line sets anything aside or pays anything. A distribution and a plan both need one that does. If money arrived, record it as money in.",
  },
) {}
