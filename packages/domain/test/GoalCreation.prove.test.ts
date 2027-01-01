import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { earliestToday, latestToday } from "../src/CalendarDate.ts";
import { decimalsOf, isCurrency } from "../src/Currency.ts";
import { GoalCreation } from "../src/Goal/GoalCreation.decision.ts";

it.effect(
  "creating a goal always keeps its rules",
  () =>
    Prove.decision(GoalCreation, {
      source: "src/Goal/GoalCreation.decision.ts",
      opaque: [earliestToday, latestToday, decimalsOf, isCurrency],
    }).pipe(Effect.provide(NodeServices.layer)),
  120_000,
);
