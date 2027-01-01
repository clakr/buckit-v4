import { BetterAuth } from "@alchemy.run/better-auth";
import { CloudflareD1 } from "@alchemy.run/better-auth/CloudflareD1";
import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Config from "effect/Config";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import { addressBinding } from "./Hosting.ts";

const AuthDatabase = Cloudflare.D1.Database("AuthDatabase");

const normalized = (email: string) => email.trim().toLowerCase();

const makeAuth = Effect.gen(function* () {
  const env: Record<string, unknown> = yield* Cloudflare.WorkerEnvironment;
  const address = env[addressBinding];
  const clientId = yield* Config.String("GOOGLE_CLIENT_ID");
  const clientSecret = yield* Config.Redacted("GOOGLE_CLIENT_SECRET");
  const invited = new Set(
    Redacted.value(yield* Config.Redacted("INVITED_EMAILS"))
      .split(",")
      .map(normalized),
  );

  return yield* BetterAuth({
    baseURL: typeof address === "string" ? address : undefined,
    socialProviders: { google: { clientId, clientSecret: Redacted.value(clientSecret) } },
    account: { encryptOAuthTokens: true },
    user: {
      validateUserInfo: ({ user: { email, emailVerified } }) => {
        if (emailVerified !== true) return { error: "email_not_verified" };
        return typeof email === "string" && invited.has(normalized(email))
          ? undefined
          : { error: "not_invited" };
      },
    },
    advanced: {
      database: { generateId: "uuid" },
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
  });
});

/** Who the users are and which sessions they have. Only an invited person can sign in. */
export class Auth extends Context.Service<Auth, Effect.Success<typeof makeAuth>>()("Buckit/Auth") {
  static readonly layer = Layer.effect(Auth, makeAuth).pipe(
    Layer.provide(CloudflareD1(AuthDatabase)),
  );
}
