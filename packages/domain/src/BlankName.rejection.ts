import * as Domain from "@alchemy.run/domain";

export class BlankName extends Domain.Rejection(
  "BlankName",
  {},
  { description: "A name is needed." },
) {}
