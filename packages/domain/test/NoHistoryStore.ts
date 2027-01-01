import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { HistoryStore } from "../src/History/HistoryStore.ts";

/** Stories state what is recorded themselves, so nothing reads this copy of it. */
export const NoHistoryStore = Layer.succeed(HistoryStore, { store: () => Effect.void });
