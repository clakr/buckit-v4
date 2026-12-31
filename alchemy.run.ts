import * as Cloudflare from "@alchemy.run/cloudflare";
import * as DomainCloudflare from "@alchemy.run/domain/Cloudflare";
import BuckitWorker from "@buckit/server/BuckitWorker";
import * as Alchemy from "alchemy";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export default Alchemy.Stack(
  "Buckit",
  {
    providers: Layer.mergeAll(Cloudflare.providers(), DomainCloudflare.providers()),
    state: Layer.unwrap(
      Alchemy.ALCHEMY_DEV.pipe(
        Effect.orDie,
        Effect.map((dev) => (dev ? Alchemy.localState() : Cloudflare.state())),
      ),
    ),
  },
  Effect.gen(function* () {
    const server = yield* BuckitWorker;
    return { url: server.url.as<string>() };
  }),
);
