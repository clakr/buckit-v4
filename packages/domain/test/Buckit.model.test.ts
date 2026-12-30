import * as Domain from "@alchemy.run/domain";
import { it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { Buckit } from "../src/Buckit.model.ts";

it.effect("the model has no definition problems", () =>
  Effect.scoped(Layer.build(Buckit.layer(Layer.empty).pipe(Layer.provide(Domain.InMemory)))),
);
