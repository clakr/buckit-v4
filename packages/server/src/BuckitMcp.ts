import * as Domain from "@alchemy.run/domain";
import { AccountDetails } from "@buckit/domain/Account/AccountDetails.query";
import { AccountList } from "@buckit/domain/Account/AccountList.query";
import { AccountSummaryState } from "@buckit/domain/Account/AccountSummary.view";
import { OpenAccount } from "@buckit/domain/Account/OpenAccount.command";
import { BuckitApi } from "@buckit/domain/BuckitApi.api";
import { NotSignedIn } from "@buckit/domain/Session.middleware";
import { McpProtocol, McpServer, Tool, Toolkit } from "effect/ai";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { RpcClientError } from "effect/rpc/RpcClientError";
import * as Schema from "effect/Schema";
import { SignIn } from "./SignIn.ts";

const requestId = Schema.NonEmptyString.annotate({
  description:
    "A new ID for this write, such as a UUID. To retry, send the same one with the same input: nothing is recorded twice.",
});

const { _tag, ownerId, ...openAccountInput } = OpenAccount.fields;

const tools = Toolkit.make(
  Tool.make("open_account", {
    description: `${OpenAccount.annotations.description} Answers with the account as it now stands. After a ConsistencyTimeout the account is already open: send the same request again to see it.`,
    parameters: Schema.Struct({ requestId, ...openAccountInput }),
    success: AccountSummaryState,
    failure: Schema.Union([
      ...OpenAccount.rejects,
      Domain.CommandIdReused,
      Domain.ConsistencyTimeout,
      NotSignedIn,
    ]),
    failureMode: "return",
  })
    .annotate(Tool.Destructive, false)
    .annotate(Tool.Idempotent, true)
    .annotate(Tool.OpenWorld, false),
  Tool.make("list_accounts", {
    description: AccountList.annotations.description,
    success: Schema.Struct({ accounts: Schema.Array(AccountSummaryState) }),
    failure: Schema.Union([Domain.ConsistencyTimeout, NotSignedIn]),
    failureMode: "return",
  })
    .annotate(Tool.Readonly, true)
    .annotate(Tool.OpenWorld, false),
  Tool.make("read_account", {
    description: AccountDetails.annotations.description,
    parameters: Schema.Struct(AccountDetails.definition.input!),
    success: AccountSummaryState,
    failure: Schema.Union([...AccountDetails.definition.rejects!, NotSignedIn]),
    failureMode: "return",
  })
    .annotate(Tool.Readonly, true)
    .annotate(Tool.OpenWorld, false),
);

/** In process there is no connection to lose. */
const inProcess = <A, E, R>(effect: Effect.Effect<A, E | RpcClientError, R>) =>
  Effect.catchIf(effect, (error) => error instanceof RpcClientError, Effect.die) as Effect.Effect<
    A,
    Exclude<E, RpcClientError>,
    R
  >;

const ToolsLive = tools.toLayer(
  Effect.gen(function* () {
    const { current } = yield* SignIn;
    const services = yield* Effect.context<Effect.Services<typeof BuckitApi.clientInProcess>>();
    const buckit = BuckitApi.clientInProcess.pipe(Effect.provideContext(services));
    return tools.of({
      open_account: Effect.fn(function* ({ requestId, ...input }) {
        const { userId } = yield* current;
        const client = yield* buckit;
        const { stream, version } = yield* client.OpenAccount(
          { ...input, ownerId: userId },
          { commandId: requestId },
        );
        const accounts = yield* client.AccountList({}, { atLeast: { stream, version } });
        return yield* Effect.fromNullishOr(
          accounts.find(({ accountId }) => accountId === input.accountId),
        ).pipe(Effect.orDie);
      }, inProcess, Effect.scoped),
      list_accounts: Effect.fn(function* () {
        const client = yield* buckit;
        return { accounts: yield* client.AccountList({}) };
      }, inProcess, Effect.scoped),
      read_account: Effect.fn(function* (input) {
        const client = yield* buckit;
        return yield* client.AccountDetails(input);
      }, inProcess, Effect.scoped),
    });
  }),
);

export const BuckitMcp = McpServer.toolkit(tools).pipe(
  Layer.provide(ToolsLive),
  Layer.provide(
    McpServer.layerHttpRequestScoped({
      name: "buckit",
      version: "0.0.0",
      path: "/mcp",
      protocols: [McpProtocol.v2026_07_28],
    }),
  ),
);
