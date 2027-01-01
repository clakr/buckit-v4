import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";

/** Whether this names a time zone. An offset such as +08:00 doesn't: it ignores daylight saving. */
export const isTimeZone = (text: string): boolean =>
  /^[a-z]/i.test(text) && Option.isSome(DateTime.zoneMakeNamed(text));
