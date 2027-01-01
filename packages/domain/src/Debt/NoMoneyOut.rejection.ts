import * as Domain from "@alchemy.run/domain";

export class NoMoneyOut extends Domain.Rejection(
  "NoMoneyOut",
  {},
  {
    description:
      "A bucket or goal can be named only when money leaves the account: when the user lends, or pays back what they owe.",
  },
) {}
