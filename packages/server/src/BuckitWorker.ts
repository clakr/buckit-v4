import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Effect from "effect/Effect";
import { HttpServerRequest } from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";

export default class BuckitWorker extends Cloudflare.Worker<BuckitWorker>()(
  "BuckitWorker",
  { main: import.meta.url },
  Effect.succeed({
    fetch: Effect.gen(function* () {
      const request = yield* HttpServerRequest;
      const path = new URL(request.url, "http://localhost").pathname;
      if (path === "/api/health") return HttpServerResponse.text("ok");
      return HttpServerResponse.text("Not Found", { status: 404 });
    }),
  }),
) {}
