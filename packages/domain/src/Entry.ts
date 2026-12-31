import type * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import { AgentId } from "./Agent.id.ts";
import { CalendarDate, isAfter, isCalendarDate, latestDateAt } from "./CalendarDate.ts";
import { DateInFuture } from "./DateInFuture.rejection.ts";
import { InvalidDate } from "./InvalidDate.rejection.ts";
import { NoteTooLong } from "./NoteTooLong.rejection.ts";
import { isLongerThan } from "./Text.ts";
import { UserId } from "./User.id.ts";

const longestNote = 500;

export const entryFields = {
  date: CalendarDate,
  userId: UserId,
  agentId: AgentId,
  note: Schema.optionalKey(Schema.String),
};

export const entryInput = {
  date: Schema.String.annotate({
    description: "The date it happened, as YYYY-MM-DD. It can be in the past.",
  }),
  note: Schema.optionalKey(Schema.String),
};

interface EntryRequest {
  readonly date: string;
  readonly note?: string;
}

/** What an entry carries from the command that asked for it. */
export const entryOf = ({ date, note }: EntryRequest, userId: UserId, agentId: AgentId) => ({
  date,
  userId,
  agentId,
  ...(note === undefined ? {} : { note }),
});

export const noteRefusal = ({ note }: { readonly note?: string }): NoteTooLong | undefined =>
  note !== undefined && isLongerThan(note, longestNote)
    ? new NoteTooLong({ longest: longestNote })
    : undefined;

export const dateRefusal = (
  date: string,
  now: DateTime.Utc,
): InvalidDate | DateInFuture | undefined => {
  if (!isCalendarDate(date)) return new InvalidDate({ date });
  const latest = latestDateAt(now);
  return isAfter(date, latest) ? new DateInFuture({ date, latest }) : undefined;
};

/** What every entry must satisfy, whatever it records. */
export const entryRefusal = (
  entry: EntryRequest,
  now: DateTime.Utc,
): InvalidDate | DateInFuture | NoteTooLong | undefined =>
  dateRefusal(entry.date, now) ?? noteRefusal(entry);
