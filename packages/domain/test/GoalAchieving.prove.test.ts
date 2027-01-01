import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { GoalAchieving } from "../src/Goal/GoalAchieving.decision.ts";

it.effect(
  "achieving a goal always keeps its rules",
  () =>
    Prove.decision(GoalAchieving, { source: "src/Goal/GoalAchieving.decision.ts" }).pipe(
      Effect.provide(NodeServices.layer),
    ),
  120_000,
);
