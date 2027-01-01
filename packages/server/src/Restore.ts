import * as Cloudflare from "@alchemy.run/cloudflare";
import {
  PastEventBatch,
  type RestoredThings,
  restoreHistory,
} from "@buckit/domain/History/restoreHistory";
import * as Effect from "effect/Effect";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";

const restoreBinding = "RESTORE_KEY";

/** Opens the restore route to whoever has the key. A deployment without a key closes it again. */
export const restoreEnv = (
  key: Option.Option<Redacted.Redacted<string>>,
): Readonly<Record<string, Redacted.Redacted<string>>> =>
  Option.isNone(key) || Redacted.value(key.value) === "" ? {} : { [restoreBinding]: key.value };

/** Takes the events of a backup, on a server that the restore command opened for it. */
export const Restore: Layer.Layer<
  never,
  never,
  HttpRouter.HttpRouter | Cloudflare.WorkerEnvironment | RestoredThings
> = Layer.unwrap(
  Effect.gen(function* () {
    const env: Record<string, unknown> = yield* Cloudflare.WorkerEnvironment;
    const key = env[restoreBinding];
    if (typeof key !== "string" || key === "") return Layer.empty;
    const allowed = `Bearer ${key}`;
    const things = yield* Effect.context<RestoredThings>();
    return HttpRouter.add(
      "POST",
      "/api/restore",
      Effect.gen(function* () {
        const { headers } = yield* HttpServerRequest.HttpServerRequest;
        if (headers.authorization !== allowed) return HttpServerResponse.empty({ status: 401 });
        const past = yield* HttpServerRequest.schemaBodyJson(PastEventBatch);
        const { version } = yield* Effect.provideContext(restoreHistory(past), things);
        return HttpServerResponse.text(String(version));
      }).pipe(
        Effect.catch((error) =>
          Effect.succeed(HttpServerResponse.text(String(error), { status: 409 })),
        ),
      ),
    );
  }),
);
