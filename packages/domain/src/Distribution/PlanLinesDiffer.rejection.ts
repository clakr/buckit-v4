import * as Domain from "@alchemy.run/domain";
import { linesFields } from "./lines.ts";

export class PlanLinesDiffer extends Domain.Rejection("PlanLinesDiffer", linesFields, {
  description:
    "A distribution that uses a plan has exactly the plan's lines, which are returned. To split the money another way this once, leave the plan out and give the lines.",
}) {}
