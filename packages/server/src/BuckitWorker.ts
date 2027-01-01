import * as Cloudflare from "@alchemy.run/cloudflare";
import * as DomainCloudflare from "@alchemy.run/domain/Cloudflare";
import { Buckit, BuckitHandlers } from "@buckit/domain/Buckit.model";
import { UserTimeZoneLive } from "@buckit/domain/UserTimeZone.middleware";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import { BuckitMcp } from "./BuckitMcp.ts";
import { D1EntryStore } from "./D1EntryStore.ts";
import { FrankfurterRateSource } from "./FrankfurterRateSource.ts";
import { KvRateStore } from "./KvRateStore.ts";
import { SessionLive } from "./Session.ts";
import { standInEnv, StandInLive } from "./StandIn.ts";

const Rates = FrankfurterRateSource.pipe(Layer.provide(FetchHttpClient.layer));

const BuckitLive = Layer.mergeAll(SessionLive, UserTimeZoneLive).pipe(
  Layer.provideMerge(StandInLive),
  Layer.provideMerge(Buckit.layer(BuckitHandlers)),
  Layer.provide(
    Layer.mergeAll(DomainCloudflare.layerDurableObjects(), D1EntryStore, KvRateStore, Rates),
  ),
);

const Routes = Layer.mergeAll(
  BuckitMcp,
  HttpRouter.add("GET", "/api/health", HttpServerResponse.text("ok")),
);

export default class BuckitWorker extends Cloudflare.Worker<BuckitWorker>()(
  "BuckitWorker",
  Effect.map(standInEnv, (env) => ({
    main: import.meta.url,
    dev: { port: 1337, strictPort: true },
    env,
  })),
  Effect.gen(function* () {
    return { fetch: yield* HttpRouter.toHttpEffect(Routes) };
  }).pipe(Effect.provide(BuckitLive), Effect.orDie),
) {}
