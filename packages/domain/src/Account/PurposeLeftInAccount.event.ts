import * as Domain from "@alchemy.run/domain";
import { purposeFields } from "../Purpose.ts";

/**
 * Someone left a bucket or goal, and now nobody on this account is on it. Until money is set aside
 * for it here again, a reversal gives nothing back to it.
 */
export class PurposeLeftInAccount extends Domain.Event("PurposeLeftInAccount", {
  ...purposeFields,
}) {}
