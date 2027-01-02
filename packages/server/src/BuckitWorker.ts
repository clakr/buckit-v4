import * as Cloudflare from "@alchemy.run/cloudflare";
import * as DomainCloudflare from "@alchemy.run/domain/Cloudflare";
import { Buckit, BuckitHandlers } from "@buckit/domain/Buckit.model";
import { PurposeAccessLive } from "@buckit/domain/PurposeAccess.middleware";
import { UserEmailLive } from "@buckit/domain/UserEmail.middleware";
import { UserTimeZoneLive } from "@buckit/domain/UserTimeZone.middleware";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import { Auth } from "./Auth.ts";
import { AuthPeople } from "./AuthPeople.ts";
import { BuckitMcp } from "./BuckitMcp.ts";
import { D1EntryStore } from "./D1EntryStore.ts";
import { D1HistoryStore } from "./D1HistoryStore.ts";
import { FrankfurterRateSource } from "./FrankfurterRateSource.ts";
import { hosting } from "./Hosting.ts";
import { KvRateStore } from "./KvRateStore.ts";
import { Restore } from "./Restore.ts";
import { WebReads } from "./WebReads.ts";

const Rates = FrankfurterRateSource.pipe(Layer.provide(FetchHttpClient.layer));

const BuckitLive = Layer.mergeAll(UserTimeZoneLive, PurposeAccessLive, UserEmailLive).pipe(
  Layer.provideMerge(Buckit.layer(BuckitHandlers)),
  Layer.provide(
    Layer.mergeAll(
      DomainCloudflare.layerDurableObjects(),
      D1EntryStore,
      D1HistoryStore,
      KvRateStore,
      Rates,
      AuthPeople,
    ),
  ),
  Layer.provideMerge(Auth.layer),
);

const AuthRoutes = Layer.unwrap(
  Effect.map(Auth, ({ fetch }) =>
    Layer.mergeAll(
      HttpRouter.add("*", "/api/auth/*", fetch),
      HttpRouter.add("*", "/.well-known/*", fetch),
    ),
  ),
);

const Routes = Layer.mergeAll(
  BuckitMcp,
  AuthRoutes,
  Restore,
  WebReads,
  HttpRouter.add("GET", "/api/health", HttpServerResponse.text("ok")),
);

export default class BuckitWorker extends Cloudflare.Worker<BuckitWorker>()(
  "BuckitWorker",
  Effect.map(hosting, (hosted) => ({
    main: import.meta.url,
    dev: { port: 1337, strictPort: true },
    assets: {
      directory: "./packages/web/dist",
      notFoundHandling: "single-page-application" as const,
      runWorkerFirst: ["/api/*", "/mcp", "/.well-known/*"],
    },
    ...hosted,
  })),
  Effect.gen(function* () {
    return { fetch: yield* HttpRouter.toHttpEffect(Routes) };
  }).pipe(Effect.provide(BuckitLive), Effect.orDie),
) {}
