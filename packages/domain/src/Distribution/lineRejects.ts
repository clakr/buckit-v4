import { BucketIsClosed } from "../Bucket/BucketIsClosed.rejection.ts";
import { BucketNotFound } from "../Bucket/BucketNotFound.rejection.ts";
import { DebtNotFound } from "../Debt/DebtNotFound.rejection.ts";
import { GoalIsAbandoned } from "../Goal/GoalIsAbandoned.rejection.ts";
import { GoalIsAchieved } from "../Goal/GoalIsAchieved.rejection.ts";
import { GoalNotFound } from "../Goal/GoalNotFound.rejection.ts";
import { NotOnePurpose } from "../NotOnePurpose.rejection.ts";
import { DebtCurrencyDiffers } from "./DebtCurrencyDiffers.rejection.ts";
import { DebtIsOwedToUser } from "./DebtIsOwedToUser.rejection.ts";
import { LineAmountInvalid } from "./LineAmountInvalid.rejection.ts";
import { LineRepeated } from "./LineRepeated.rejection.ts";
import { NotAmountOrPercent } from "./NotAmountOrPercent.rejection.ts";
import { NothingToDistribute } from "./NothingToDistribute.rejection.ts";
import { PercentagesTooHigh } from "./PercentagesTooHigh.rejection.ts";
import { PercentInvalid } from "./PercentInvalid.rejection.ts";

/** What the lines of a distribution and of a plan are both refused for. */
export const lineRejects = [
  NothingToDistribute,
  NotOnePurpose,
  NotAmountOrPercent,
  LineAmountInvalid,
  PercentInvalid,
  LineRepeated,
  PercentagesTooHigh,
  BucketNotFound,
  BucketIsClosed,
  GoalNotFound,
  GoalIsAchieved,
  GoalIsAbandoned,
  DebtNotFound,
  DebtIsOwedToUser,
  DebtCurrencyDiffers,
] as const;
