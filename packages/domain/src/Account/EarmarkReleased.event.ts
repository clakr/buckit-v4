import * as Domain from "@alchemy.run/domain";
import { Amount } from "../Amount.ts";
import { entryFields } from "../Entry.ts";
import { purposeFields } from "../Purpose.ts";
import { earmarkedFields } from "./earmarks.ts";
import { partsField } from "./parts.ts";

export class EarmarkReleased extends Domain.Event("EarmarkReleased", {
  ...purposeFields,
  amount: Amount,
  ...earmarkedFields,
  ...partsField,
  ...entryFields,
}) {}
