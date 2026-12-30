import * as Schema from "effect/Schema";

export const AgentId = Schema.NonEmptyString.pipe(Schema.brand("AgentId"));
export type AgentId = typeof AgentId.Type;
