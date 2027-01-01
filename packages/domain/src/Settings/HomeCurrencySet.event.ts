import * as Domain from "@alchemy.run/domain";
import { AgentId } from "../Agent.id.ts";
import { unitFields } from "../perCurrency.ts";
import { UserId } from "../User.id.ts";

/** Recorded while a user could have only one home currency. Nothing records it anymore. */
export class HomeCurrencySet extends Domain.Event("HomeCurrencySet", {
  ...unitFields,
  userId: UserId,
  agentId: AgentId,
}) {}
