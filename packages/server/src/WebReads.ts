import { sharedThingFields } from "@buckit/domain/Sharing/sharedThing";
import { RuntimeContext } from "alchemy";
import * as Effect from "effect/Effect";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { Auth } from "./Auth.ts";
import { signedInBuckit } from "./SignedInBuckit.ts";
import { SessionRequired } from "./SignIn.ts";

/** An answer is private, so neither the browser nor anything on the way keeps it. */
const answer = (body: unknown) =>
  HttpServerResponse.json(body, { headers: { "cache-control": "no-store" } });

/** What the web app reads, and how it answers an invitation, as the person signed in to it. */
export const WebReads = Layer.unwrap(
  Effect.gen(function* () {
    const auth = yield* Auth;
    const buckit = yield* signedInBuckit;

    const activity = Effect.gen(function* () {
      const page = yield* HttpServerRequest.schemaSearchParams(
        Schema.Struct({ after: Schema.optionalKey(Schema.String) }),
      );
      const client = yield* buckit;
      const { entries, cursor } = yield* client.ActivityLog({}, page);
      const agentNames = yield* auth
        .agentNamesOf([...new Set(entries.map(({ agentId }) => agentId))])
        .pipe(Effect.provide(RuntimeContext.phantom));
      return yield* answer({ entries, cursor, agentNames });
    }).pipe(
      Effect.catchTag(["InvalidCursor", "SchemaError"], () =>
        Effect.succeed(HttpServerResponse.empty({ status: 400 })),
      ),
      Effect.orDie,
      Effect.scoped,
    );

    const settings = Effect.gen(function* () {
      const client = yield* buckit;
      return yield* answer(yield* client.SettingsDetails({}));
    }).pipe(Effect.orDie, Effect.scoped);

    const invitations = Effect.gen(function* () {
      const client = yield* buckit;
      return yield* answer(yield* client.InvitationList({}));
    }).pipe(Effect.orDie, Effect.scoped);

    const answerInvitation = Effect.gen(function* () {
      const { headers } = yield* HttpServerRequest.HttpServerRequest;
      // A page of another site can send a request with the user's session, but not with this origin.
      if (headers.origin !== auth.address) return HttpServerResponse.empty({ status: 403 });
      const { requestId, ...input } = yield* HttpServerRequest.schemaBodyJson(
        Schema.Struct({
          requestId: Schema.NonEmptyString,
          ...sharedThingFields,
          accept: Schema.Boolean,
        }),
      );
      const client = yield* buckit;
      const receipt = yield* client.AnswerInvitation(input, { commandId: requestId });
      const atLeast = receipt.commits.map(({ stream, version }) => ({ stream, version }));
      return yield* answer(yield* client.InvitationList({}, { atLeast }));
    }).pipe(
      // Someone else can have cancelled it while the page was open.
      Effect.catchTag(["InvitationNotFound", "AlreadyMember"], () =>
        Effect.succeed(HttpServerResponse.empty({ status: 409 })),
      ),
      Effect.catchTag(["NotOneThing", "SchemaError"], () =>
        Effect.succeed(HttpServerResponse.empty({ status: 400 })),
      ),
      Effect.orDie,
      Effect.scoped,
    );

    return Layer.mergeAll(
      HttpRouter.add("GET", "/api/activity", activity),
      HttpRouter.add("GET", "/api/settings", settings),
      HttpRouter.add("GET", "/api/invitations", invitations),
      HttpRouter.add("POST", "/api/invitations/answer", answerInvitation),
    );
  }),
).pipe(Layer.provide(SessionRequired));
