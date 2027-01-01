import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { ContactCreation } from "../src/Contact/ContactCreation.decision.ts";

it.effect(
  "creating a contact always keeps its rules",
  () =>
    Prove.decision(ContactCreation, { source: "src/Contact/ContactCreation.decision.ts" }).pipe(
      Effect.provide(NodeServices.layer),
    ),
  120_000,
);
