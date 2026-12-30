import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { AccountOpening } from "../src/Account/AccountOpening.decision.ts";
import { decimalsOf, isCurrency } from "../src/Currency.ts";

it.effect(
  "opening an account always keeps its rules",
  () =>
    Prove.decision(AccountOpening, {
      source: "src/Account/AccountOpening.decision.ts",
      opaque: [decimalsOf, isCurrency],
    }).pipe(Effect.provide(NodeServices.layer)),
  120_000,
);
