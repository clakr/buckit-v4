import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { BucketCreation } from "../src/Bucket/BucketCreation.decision.ts";

it.effect(
  "creating a bucket always keeps its rules",
  () =>
    Prove.decision(BucketCreation, { source: "src/Bucket/BucketCreation.decision.ts" }).pipe(
      Effect.provide(NodeServices.layer),
    ),
  120_000,
);
