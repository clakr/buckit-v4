import { AccountId } from "@buckit/domain/Account/Account.id";
import type { AgentId } from "@buckit/domain/Agent.id";
import { DebtId } from "@buckit/domain/Debt/Debt.id";
import { sharedThingFields } from "@buckit/domain/Sharing/sharedThing";
import { isUuid } from "@buckit/domain/Uuid";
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

const badRequest = HttpServerResponse.empty({ status: 400 });
const notFound = HttpServerResponse.empty({ status: 404 });

/** What the web app reads, and how it answers an invitation, as the person signed in to it. */
export const WebReads = Layer.unwrap(
  Effect.gen(function* () {
    const auth = yield* Auth;
    const buckit = yield* signedInBuckit;

    type Client = Effect.Success<typeof buckit>;

    /** An answer that holds what one query does. */
    const answering = <Answer, Failure, Needs>(
      read: (client: Client) => Effect.Effect<Answer, Failure, Needs>,
    ) => buckit.pipe(Effect.flatMap(read), Effect.flatMap(answer));

    /** The same for a list, which leaves some things out unless it is asked for all. */
    const listing = <Answer, Failure, Needs>(
      read: (client: Client, all: boolean) => Effect.Effect<Answer, Failure, Needs>,
    ) =>
      HttpServerRequest.schemaSearchParams(
        Schema.Struct({ all: Schema.optionalKey(Schema.Literal("true")) }),
      ).pipe(
        Effect.flatMap(({ all }) => answering((client) => read(client, all === "true"))),
        Effect.catchTag("SchemaError", () => Effect.succeed(badRequest)),
        Effect.orDie,
        Effect.scoped,
      );

    /** The ID in an address. The queries would take a name too, but an address never holds one. */
    const id = HttpRouter.schemaPathParams(Schema.Struct({ id: Schema.String })).pipe(
      Effect.orDie,
      Effect.flatMap((path) =>
        isUuid(path.id) ? Effect.succeed(path.id) : Effect.fail({ _tag: "NotAnId" as const }),
      ),
    );

    const page = HttpServerRequest.schemaSearchParams(
      Schema.Struct({ after: Schema.optionalKey(Schema.String) }),
    );

    /** By the agent's ID. One that never published a name isn't in it. */
    const agentNamesIn = (entries: ReadonlyArray<{ readonly agentId: AgentId }>) =>
      auth
        .agentNamesOf([...new Set(entries.map(({ agentId }) => agentId))])
        .pipe(Effect.provide(RuntimeContext.phantom));

    const activity = Effect.gen(function* () {
      const client = yield* buckit;
      const { entries, cursor } = yield* client.ActivityLog({}, yield* page);
      return yield* answer({ entries, cursor, agentNames: yield* agentNamesIn(entries) });
    }).pipe(
      Effect.catchTag(["InvalidCursor", "SchemaError"], () => Effect.succeed(badRequest)),
      Effect.orDie,
      Effect.scoped,
    );

    const accountEntries = Effect.gen(function* () {
      const accountId = AccountId.make(yield* id);
      const client = yield* buckit;
      const { entries, cursor } = yield* client.NamedEntryList({ accountId }, yield* page);
      return yield* answer({ entries, cursor, agentNames: yield* agentNamesIn(entries) });
    }).pipe(
      Effect.catchTag(["AccountNotFound", "NotAnId"], () => Effect.succeed(notFound)),
      Effect.catchTag(["InvalidCursor", "SchemaError"], () => Effect.succeed(badRequest)),
      Effect.orDie,
      Effect.scoped,
    );

    const account = id.pipe(
      Effect.flatMap((asked) => answering((client) => client.AccountDetails({ account: asked }))),
      Effect.catchTag(["AccountNotFound", "SeveralAccountsMatch", "NotAnId"], () =>
        Effect.succeed(notFound),
      ),
      Effect.orDie,
      Effect.scoped,
    );

    const bucket = id.pipe(
      Effect.flatMap((asked) => answering((client) => client.BucketDetails({ bucket: asked }))),
      Effect.catchTag(["BucketNotFound", "SeveralBucketsMatch", "NotAnId"], () =>
        Effect.succeed(notFound),
      ),
      Effect.orDie,
      Effect.scoped,
    );

    const goal = id.pipe(
      Effect.flatMap((asked) => answering((client) => client.GoalDetails({ goal: asked }))),
      Effect.catchTag(["GoalNotFound", "SeveralGoalsMatch", "NotAnId"], () =>
        Effect.succeed(notFound),
      ),
      Effect.orDie,
      Effect.scoped,
    );

    const debt = Effect.gen(function* () {
      const debtId = DebtId.make(yield* id);
      const client = yield* buckit;
      const details = yield* client.DebtDetails({ debtId });
      return yield* answer({ ...details, agentNames: yield* agentNamesIn(details.entries) });
    }).pipe(
      Effect.catchTag(["DebtNotFound", "NotAnId"], () => Effect.succeed(notFound)),
      Effect.orDie,
      Effect.scoped,
    );

    const overview = answering((client) => client.Overview({})).pipe(Effect.orDie, Effect.scoped);
    const settings = answering((client) => client.SettingsDetails({})).pipe(
      Effect.orDie,
      Effect.scoped,
    );
    const invitations = answering((client) => client.InvitationList({})).pipe(
      Effect.orDie,
      Effect.scoped,
    );
    const accounts = listing((client, all) => client.AccountList({ includeClosed: all }));
    const buckets = listing((client, all) => client.BucketList({ includeClosed: all }));
    const goals = listing((client, all) => client.GoalList({ includeEnded: all }));
    const debts = listing((client, all) => client.DebtList({ includeSettled: all }));
    const plans = listing((client, all) => client.DistributionPlanList({ includeClosed: all }));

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
      Effect.catchTag(["NotOneThing", "SchemaError"], () => Effect.succeed(badRequest)),
      Effect.orDie,
      Effect.scoped,
    );

    return Layer.mergeAll(
      HttpRouter.add("GET", "/api/overview", overview),
      HttpRouter.add("GET", "/api/accounts", accounts),
      HttpRouter.add("GET", "/api/accounts/:id", account),
      HttpRouter.add("GET", "/api/accounts/:id/entries", accountEntries),
      HttpRouter.add("GET", "/api/buckets", buckets),
      HttpRouter.add("GET", "/api/buckets/:id", bucket),
      HttpRouter.add("GET", "/api/goals", goals),
      HttpRouter.add("GET", "/api/goals/:id", goal),
      HttpRouter.add("GET", "/api/debts", debts),
      HttpRouter.add("GET", "/api/debts/:id", debt),
      HttpRouter.add("GET", "/api/distribution-plans", plans),
      HttpRouter.add("GET", "/api/activity", activity),
      HttpRouter.add("GET", "/api/settings", settings),
      HttpRouter.add("GET", "/api/invitations", invitations),
      HttpRouter.add("POST", "/api/invitations/answer", answerInvitation),
    );
  }),
).pipe(Layer.provide(SessionRequired));
