import * as Schema from "effect/Schema";
import { AgentId } from "./Agent.id.ts";
import { CalendarDate } from "./CalendarDate.ts";
import { UserId } from "./User.id.ts";

export const entryFields = {
  date: CalendarDate,
  userId: UserId,
  agentId: AgentId,
  note: Schema.optionalKey(Schema.String),
};
