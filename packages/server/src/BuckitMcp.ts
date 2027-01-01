import * as Domain from "@alchemy.run/domain";
import type { AccountId } from "@buckit/domain/Account/Account.id";
import { AccountDetails } from "@buckit/domain/Account/AccountDetails.query";
import { AccountList } from "@buckit/domain/Account/AccountList.query";
import { AccountNotFound } from "@buckit/domain/Account/AccountNotFound.rejection";
import { CloseAccount } from "@buckit/domain/Account/CloseAccount.command";
import { EarmarkMoney } from "@buckit/domain/Account/EarmarkMoney.command";
import { accountIdOf, type EntryId } from "@buckit/domain/Account/Entry.id";
import { EntryList, entryPageSize } from "@buckit/domain/Account/EntryList.query";
import { AccountEntry } from "@buckit/domain/Account/EntryStore";
import { MoveEarmark } from "@buckit/domain/Account/MoveEarmark.command";
import { OpenAccount } from "@buckit/domain/Account/OpenAccount.command";
import { ReconcileAccount } from "@buckit/domain/Account/ReconcileAccount.command";
import { RecordMoneyIn } from "@buckit/domain/Account/RecordMoneyIn.command";
import { RecordMoneyOut } from "@buckit/domain/Account/RecordMoneyOut.command";
import { ReleaseEarmark } from "@buckit/domain/Account/ReleaseEarmark.command";
import { RenameAccount } from "@buckit/domain/Account/RenameAccount.command";
import { ReverseEntry } from "@buckit/domain/Account/ReverseEntry.command";
import { ReverseTransfer } from "@buckit/domain/Account/ReverseTransfer.command";
import { ShownAccount } from "@buckit/domain/Account/shownAccount";
import { TransferMoney } from "@buckit/domain/Account/TransferMoney.command";
import type { BucketId } from "@buckit/domain/Bucket/Bucket.id";
import { BucketDetails } from "@buckit/domain/Bucket/BucketDetails.query";
import { BucketList } from "@buckit/domain/Bucket/BucketList.query";
import { BucketNotFound } from "@buckit/domain/Bucket/BucketNotFound.rejection";
import { CloseBucket } from "@buckit/domain/Bucket/CloseBucket.command";
import { CreateBucket } from "@buckit/domain/Bucket/CreateBucket.command";
import { RenameBucket } from "@buckit/domain/Bucket/RenameBucket.command";
import { ShownBucket } from "@buckit/domain/Bucket/shownBucket";
import { BuckitApi } from "@buckit/domain/BuckitApi.api";
import { Overview } from "@buckit/domain/Overview/Overview.query";
import { Session } from "@buckit/domain/Session.middleware";
import { SetHomeCurrency } from "@buckit/domain/Settings/SetHomeCurrency.command";
import { SetTimeZone } from "@buckit/domain/Settings/SetTimeZone.command";
import { ShownSettings } from "@buckit/domain/Settings/shownSettings";
import { McpProtocol, McpServer, Tool, Toolkit } from "effect/ai";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { RpcClientError } from "effect/rpc/RpcClientError";
import * as Schema from "effect/Schema";
import type { Scope } from "effect/Scope";
import { sessionOf, SignIn, AgentRequired } from "./SignIn.ts";

/** The input of a query. The framework types it as optional, even for a query that declares it. */
const inputOf = <Input extends Schema.Struct.Fields>({
  definition: { input },
}: {
  readonly definition: { readonly input?: Input };
}) => {
  if (input === undefined) throw new Error("The query declares no input");
  return input;
};

/** The rejections of a query, which the framework types as optional too. */
const rejectsOf = <const Rejects extends ReadonlyArray<Schema.Top>>({
  definition: { rejects },
}: {
  readonly definition: { readonly rejects?: Rejects };
}) => {
  if (rejects === undefined) throw new Error("The query declares no rejections");
  return rejects;
};

const requestId = Schema.NonEmptyString.annotate({
  description:
    "A new ID for this write, such as a UUID. To retry, send the same one with the same input: nothing is recorded twice.",
});

const { _tag, ownerId, ...openAccountInput } = OpenAccount.fields;
const { _tag: _, ...reverseEntryInput } = ReverseEntry.fields;
const { _tag: __, ownerId: ___, ...createBucketInput } = CreateBucket.fields;
const { _tag: ____, fromAccountId, toAccountId, bucketId, ...transferInput } = TransferMoney.fields;
const { account: accountInput } = inputOf(AccountDetails);
const { bucket: bucketInput } = inputOf(BucketDetails);

const retryById =
  "To retry, give its ID: its old name may find nothing, or something else that has the name now.";

const onlyById =
  "Closing is final and a name can be used again, so it takes only an ID. Look it up by name first if needed.";

const settingsNow =
  "Ask the user which one they want: never guess it. Answers with the settings as they now stand.";

const accountNow =
  "Answers with the account as it now stands. After a ConsistencyTimeout it is already recorded: send the same request again to see the account.";

const bucketNow =
  "Answers with the bucket as it now stands. After a ConsistencyTimeout it is already recorded: send the same request again to see it.";

/** A tool that only reads. */
const readTool = <
  const Name extends string,
  Success extends Schema.Top,
  Parameters extends Schema.Top = typeof Tool.EmptyParams,
  Failure extends Schema.Top = typeof Schema.Never,
>(
  name: Name,
  options: {
    readonly description: string | undefined;
    readonly parameters?: Parameters;
    readonly success: Success | undefined;
    readonly failure?: Failure;
  },
) =>
  Tool.make(name, { ...options, failureMode: "return", dependencies: [SignIn] })
    .annotate(Tool.Readonly, true)
    .annotate(Tool.OpenWorld, false);

/** A tool that records something and answers with the thing as it now stands. */
const writeTool = <
  const Name extends string,
  Input extends Schema.Struct.Fields,
  const Rejects extends ReadonlyArray<Schema.Top>,
  Success extends Schema.Top,
>(
  name: Name,
  description: string,
  input: Input,
  rejects: Rejects,
  success: Success,
) =>
  Tool.make(name, {
    description,
    parameters: Schema.Struct({ requestId, ...input }),
    success,
    failure: Schema.Union([...rejects, Domain.CommandIdReused, Domain.ConsistencyTimeout]),
    failureMode: "return",
    dependencies: [SignIn],
  })
    .annotate(Tool.Destructive, false)
    .annotate(Tool.Idempotent, true)
    .annotate(Tool.OpenWorld, false);

/** A tool that records an entry on an account given by its name or ID. */
const accountTool = <const Name extends string, Amounts extends Schema.Struct.Fields>(
  name: Name,
  command: typeof RecordMoneyIn | typeof ReconcileAccount,
  amounts: Amounts,
) =>
  writeTool(
    name,
    `${command.annotations.description} ${accountNow}`,
    {
      ...inputOf(AccountDetails),
      ...amounts,
      date: command.fields.date,
      note: command.fields.note,
    },
    [...command.rejects, ...rejectsOf(AccountDetails)],
    ShownAccount,
  );

/** A tool that changes what a bucket holds in an account, both given by their names or IDs. */
const earmarkTool = <const Name extends string>(
  name: Name,
  command: typeof EarmarkMoney | typeof ReleaseEarmark,
) =>
  writeTool(
    name,
    `${command.annotations.description} ${accountNow}`,
    {
      ...inputOf(AccountDetails),
      ...inputOf(BucketDetails),
      amount: command.fields.amount,
      date: command.fields.date,
      note: command.fields.note,
    },
    [...command.rejects, ...rejectsOf(AccountDetails), ...rejectsOf(BucketDetails)],
    ShownAccount,
  );

const tools = Toolkit.make(
  readTool("read_overview", {
    description: `Call this first, before answering or recording anything. ${Overview.annotations.description}`,
    success: Overview.definition.success,
  }),
  writeTool(
    "set_home_currency",
    `${SetHomeCurrency.annotations.description} ${settingsNow}`,
    { homeCurrency: SetHomeCurrency.fields.homeCurrency },
    SetHomeCurrency.rejects,
    ShownSettings,
  ),
  writeTool(
    "set_time_zone",
    `${SetTimeZone.annotations.description} ${settingsNow}`,
    { timeZone: SetTimeZone.fields.timeZone },
    SetTimeZone.rejects,
    ShownSettings,
  ),
  accountTool("record_money_in", RecordMoneyIn, { amount: RecordMoneyIn.fields.amount }),
  writeTool(
    "record_money_out",
    `${RecordMoneyOut.annotations.description} ${accountNow}`,
    {
      ...inputOf(AccountDetails),
      amount: RecordMoneyOut.fields.amount,
      bucket: Schema.optionalKey(bucketInput),
      date: RecordMoneyOut.fields.date,
      note: RecordMoneyOut.fields.note,
    },
    [...RecordMoneyOut.rejects, ...rejectsOf(AccountDetails), ...rejectsOf(BucketDetails)],
    Schema.Struct({ ...ShownAccount.fields, ...RecordMoneyOut.reply.fields }),
  ),
  writeTool(
    "transfer_money",
    `${TransferMoney.annotations.description} Answers with both accounts as they now stand. After a ConsistencyTimeout the transfer is already recorded: send the same request again to see them.`,
    {
      fromAccount: accountInput,
      toAccount: accountInput,
      bucket: Schema.optionalKey(bucketInput),
      ...transferInput,
    },
    [...TransferMoney.rejects, ...rejectsOf(AccountDetails), ...rejectsOf(BucketDetails)],
    Schema.Struct({ fromAccount: ShownAccount, toAccount: ShownAccount }),
  ),
  accountTool("reconcile_account", ReconcileAccount, { balance: ReconcileAccount.fields.balance }),
  writeTool(
    "reverse_entry",
    `${ReverseEntry.annotations.description} A transfer is reversed on both accounts at once, from either of its entries. ${accountNow}`,
    reverseEntryInput,
    [...ReverseEntry.rejects, ...ReverseTransfer.rejects],
    Schema.Struct({
      ...ShownAccount.fields,
      ...ReverseEntry.reply.fields,
      otherAccount: Schema.optionalKey(
        Schema.Struct({ ...ShownAccount.fields, ...ReverseEntry.reply.fields }),
      ).annotate({
        description:
          "For a transfer, which is reversed on both accounts, the other one, with what its bucket no longer held.",
      }),
    }),
  ),
  writeTool(
    "create_bucket",
    `${CreateBucket.annotations.description} Answers with the bucket as it now stands. After a ConsistencyTimeout the bucket already exists: send the same request again to see it.`,
    createBucketInput,
    CreateBucket.rejects,
    ShownBucket,
  ),
  earmarkTool("earmark_money", EarmarkMoney),
  earmarkTool("release_earmark", ReleaseEarmark),
  writeTool(
    "move_earmark",
    `${MoveEarmark.annotations.description} ${accountNow}`,
    {
      ...inputOf(AccountDetails),
      fromBucket: bucketInput,
      toBucket: bucketInput,
      amount: MoveEarmark.fields.amount,
      date: MoveEarmark.fields.date,
      note: MoveEarmark.fields.note,
    },
    [...MoveEarmark.rejects, ...rejectsOf(AccountDetails), ...rejectsOf(BucketDetails)],
    ShownAccount,
  ),
  writeTool(
    "rename_bucket",
    `${RenameBucket.annotations.description} ${bucketNow} ${retryById}`,
    { bucket: bucketInput, name: RenameBucket.fields.name },
    [...RenameBucket.rejects, ...rejectsOf(BucketDetails)],
    ShownBucket,
  ),
  writeTool(
    "close_bucket",
    `${CloseBucket.annotations.description} ${bucketNow}`,
    {
      bucketId: CloseBucket.fields.bucketId.annotate({
        description: `The bucket's ID, never its name. ${onlyById}`,
      }),
      date: CloseBucket.fields.date,
    },
    CloseBucket.rejects,
    ShownBucket,
  ).annotate(Tool.Destructive, true),
  readTool("list_buckets", {
    description: BucketList.annotations.description,
    parameters: Schema.Struct(inputOf(BucketList)),
    success: Schema.Struct({ buckets: Schema.Array(ShownBucket) }),
    failure: Domain.ConsistencyTimeout,
  }),
  readTool("read_bucket", {
    description: BucketDetails.annotations.description,
    parameters: Schema.Struct(inputOf(BucketDetails)),
    success: ShownBucket,
    failure: Schema.Union([...rejectsOf(BucketDetails)]),
  }),
  readTool("list_entries", {
    description: EntryList.annotations.description,
    parameters: Schema.Struct({
      ...inputOf(EntryList),
      take: Schema.optionalKey(Schema.Int.check(Schema.isGreaterThan(0))).annotate({
        description: `How many entries to return: ${entryPageSize.default} when left out, ${entryPageSize.max} at most.`,
      }),
      cursor: Schema.optionalKey(Schema.String).annotate({
        description: "The cursor of the previous page, to read the entries after it.",
      }),
    }),
    success: Schema.Struct({
      entries: Schema.Array(AccountEntry),
      cursor: Schema.NullOr(Schema.String),
    }),
    failure: Schema.Union([...rejectsOf(EntryList), Domain.ConsistencyTimeout]),
  }),
  writeTool(
    "open_account",
    `${OpenAccount.annotations.description} Answers with the account as it now stands. After a ConsistencyTimeout the account is already open: send the same request again to see it.`,
    openAccountInput,
    OpenAccount.rejects,
    ShownAccount,
  ),
  writeTool(
    "rename_account",
    `${RenameAccount.annotations.description} ${accountNow} ${retryById}`,
    { account: accountInput, name: RenameAccount.fields.name },
    [...RenameAccount.rejects, ...rejectsOf(AccountDetails)],
    ShownAccount,
  ),
  writeTool(
    "close_account",
    `${CloseAccount.annotations.description} ${accountNow}`,
    {
      accountId: CloseAccount.fields.accountId.annotate({
        description: `The account's ID, never its name. ${onlyById}`,
      }),
    },
    CloseAccount.rejects,
    ShownAccount,
  ).annotate(Tool.Destructive, true),
  readTool("list_accounts", {
    description: AccountList.annotations.description,
    parameters: Schema.Struct(inputOf(AccountList)),
    success: Schema.Struct({ accounts: Schema.Array(ShownAccount) }),
    failure: Domain.ConsistencyTimeout,
  }),
  readTool("read_account", {
    description: AccountDetails.annotations.description,
    parameters: Schema.Struct(inputOf(AccountDetails)),
    success: ShownAccount,
    failure: Schema.Union([...rejectsOf(AccountDetails)]),
  }),
);

/** In process there is no connection to lose. */
const inProcess = <A, E, R>(effect: Effect.Effect<A, E | RpcClientError, R>) =>
  Effect.catchIf(
    effect,
    (error): error is RpcClientError => error instanceof RpcClientError,
    Effect.die,
  );

type BuckitClient = Effect.Success<typeof BuckitApi.clientInProcess>;

interface Receipt {
  readonly stream: string;
  readonly version: number;
}

const accountIn = (accounts: ReadonlyArray<typeof ShownAccount.Type>, accountId: AccountId) =>
  Effect.fromNullishOr(accounts.find((account) => account.accountId === accountId)).pipe(
    Effect.orDie,
  );

const accountAfter = Effect.fn(function* (
  client: BuckitClient,
  accountId: AccountId,
  { stream, version }: Receipt,
) {
  const accounts = yield* client.AccountList(
    { includeClosed: true },
    { atLeast: { stream, version } },
  );
  return yield* accountIn(accounts, accountId);
});

/** Both accounts of a transfer, once the write reached each of them. */
const accountsAfter = Effect.fn(function* (
  client: BuckitClient,
  one: AccountId,
  other: AccountId,
  { commits }: { readonly commits: ReadonlyArray<Receipt> },
) {
  const accounts = yield* client.AccountList(
    { includeClosed: true },
    { atLeast: commits.map(({ stream, version }) => ({ stream, version })) },
  );
  return [yield* accountIn(accounts, one), yield* accountIn(accounts, other)] as const;
});

const bucketAfter = Effect.fn(function* (
  client: BuckitClient,
  bucketId: BucketId,
  { commits }: { readonly commits: ReadonlyArray<Receipt> },
) {
  const buckets = yield* client.BucketList(
    { includeClosed: true },
    { atLeast: commits.map(({ stream, version }) => ({ stream, version })) },
  );
  return yield* Effect.fromNullishOr(buckets.find((bucket) => bucket.bucketId === bucketId)).pipe(
    Effect.orDie,
  );
});

/** The ID of the bucket that a request names, when it names one. */
const namedBucket = Effect.fn(function* (client: BuckitClient, bucket: string | undefined) {
  if (bucket === undefined) return {};
  const { bucketId } = yield* client.BucketDetails({ bucket });
  return { bucketId };
});

/**
 * Refuses a request ID that was used before for something else. The framework does so only for a
 * command that one aggregate decides. For one that reads several, it answers as it first did, so
 * what was recorded is held against what was asked.
 */
const unlessReused = (
  commandId: string,
  command: string,
  asked: Readonly<Record<string, unknown>>,
  {
    reply,
  }: {
    readonly reply: { readonly command: string; readonly input: Readonly<Record<string, unknown>> };
  },
) =>
  reply.command === command &&
  Object.keys({ ...asked, ...reply.input }).every((field) => asked[field] === reply.input[field])
    ? Effect.void
    : Effect.fail(Domain.CommandIdReused.make({ commandId }));

const ToolsLive = tools.toLayer(
  Effect.gen(function* () {
    const services =
      yield* Effect.context<
        Exclude<Effect.Services<typeof BuckitApi.clientInProcess>, Session | Scope>
      >();
    const buckit = Effect.flatMap(SignIn, (signIn) =>
      BuckitApi.clientInProcess.pipe(
        Effect.provideService(Session, sessionOf(signIn)),
        Effect.provideContext(services),
      ),
    );
    const onAccount = <Args extends { readonly account: string }, E, R>(
      record: (
        client: BuckitClient,
        accountId: AccountId,
        args: Args,
      ) => Effect.Effect<Receipt, E, R>,
    ) =>
      Effect.fn(
        function* (args: Args) {
          const client = yield* buckit;
          const { accountId } = yield* client.AccountDetails({ account: args.account });
          return yield* accountAfter(client, accountId, yield* record(client, accountId, args));
        },
        inProcess,
        Effect.scoped,
      );
    return tools.of({
      read_overview: Effect.fn(
        function* () {
          const client = yield* buckit;
          return yield* client.Overview({});
        },
        inProcess,
        Effect.scoped,
      ),
      set_home_currency: Effect.fn(
        function* ({ requestId, homeCurrency }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          yield* client.SetHomeCurrency(
            { ownerId: userId, homeCurrency },
            { commandId: requestId },
          );
          return yield* client.SettingsDetails({});
        },
        inProcess,
        Effect.scoped,
      ),
      set_time_zone: Effect.fn(
        function* ({ requestId, timeZone }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          yield* client.SetTimeZone({ ownerId: userId, timeZone }, { commandId: requestId });
          return yield* client.SettingsDetails({});
        },
        inProcess,
        Effect.scoped,
      ),
      open_account: Effect.fn(
        function* ({ requestId, ...input }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const receipt = yield* client.OpenAccount(
            { ...input, ownerId: userId },
            { commandId: requestId },
          );
          return yield* accountAfter(client, input.accountId, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      record_money_in: onAccount((client, accountId, { requestId, account, ...input }) =>
        client.RecordMoneyIn({ ...input, accountId }, { commandId: requestId }),
      ),
      record_money_out: Effect.fn(
        function* ({ requestId, account, bucket, ...input }) {
          const client = yield* buckit;
          const { accountId } = yield* client.AccountDetails({ account });
          const named = yield* namedBucket(client, bucket);
          const receipt = yield* client.RecordMoneyOut(
            { ...input, ...named, accountId },
            { commandId: requestId },
          );
          return { ...(yield* accountAfter(client, accountId, receipt)), ...receipt.reply };
        },
        inProcess,
        Effect.scoped,
      ),
      transfer_money: Effect.fn(
        function* ({ requestId, fromAccount, toAccount, bucket, ...input }) {
          const client = yield* buckit;
          const from = yield* client.AccountDetails({ account: fromAccount });
          const to = yield* client.AccountDetails({ account: toAccount });
          const named = yield* namedBucket(client, bucket);
          const asked = {
            ...input,
            ...named,
            fromAccountId: from.accountId,
            toAccountId: to.accountId,
          };
          const receipt = yield* client.TransferMoney(asked, { commandId: requestId });
          yield* unlessReused(
            requestId,
            "TransferMoney",
            { ...asked, amountArrived: input.amountArrived ?? input.amount },
            receipt,
          );
          const [fromNow, toNow] = yield* accountsAfter(
            client,
            from.accountId,
            to.accountId,
            receipt,
          );
          return { fromAccount: fromNow, toAccount: toNow };
        },
        inProcess,
        Effect.scoped,
      ),
      reconcile_account: onAccount((client, accountId, { requestId, account, ...input }) =>
        client.ReconcileAccount({ ...input, accountId }, { commandId: requestId }),
      ),
      reverse_entry: Effect.fn(
        function* ({ requestId, ...input }) {
          const client = yield* buckit;
          const { entryId } = input;
          const reverseTransfer = Effect.fn(function* (otherEntryId: EntryId) {
            const asked = { ...input, otherEntryId };
            const receipt = yield* client.ReverseTransfer(asked, { commandId: requestId });
            yield* unlessReused(requestId, "ReverseTransfer", asked, receipt);
            const [account, otherAccount] = yield* accountsAfter(
              client,
              accountIdOf(entryId),
              accountIdOf(otherEntryId),
              receipt,
            );
            const { notTakenBack = 0, otherNotTakenBack = 0 } = receipt.reply;
            return {
              ...account,
              notTakenBack,
              otherAccount: { ...otherAccount, notTakenBack: otherNotTakenBack },
            };
          });
          return yield* client.ReverseEntry(input, { commandId: requestId }).pipe(
            Effect.flatMap((receipt) =>
              Effect.map(accountAfter(client, accountIdOf(entryId), receipt), (account) => ({
                ...account,
                ...receipt.reply,
              })),
            ),
            Effect.catchTag("EntryIsTransfer", ({ otherEntryId }) => reverseTransfer(otherEntryId)),
          );
        },
        inProcess,
        Effect.scoped,
      ),
      create_bucket: Effect.fn(
        function* ({ requestId, ...input }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const receipt = yield* client.CreateBucket(
            { ...input, ownerId: userId },
            { commandId: requestId },
          );
          yield* unlessReused(
            requestId,
            "CreateBucket",
            { ownerId: userId, name: input.name },
            receipt,
          );
          return yield* bucketAfter(client, input.bucketId, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      earmark_money: onAccount((client, accountId, { requestId, account, bucket, ...input }) =>
        Effect.gen(function* () {
          const { bucketId } = yield* client.BucketDetails({ bucket });
          const asked = { ...input, bucketId };
          const receipt = yield* client.EarmarkMoney(
            { ...asked, accountId },
            { commandId: requestId },
          );
          yield* unlessReused(requestId, "EarmarkMoney", asked, receipt);
          return receipt;
        }),
      ),
      release_earmark: onAccount((client, accountId, { requestId, account, bucket, ...input }) =>
        Effect.gen(function* () {
          const { bucketId } = yield* client.BucketDetails({ bucket });
          return yield* client.ReleaseEarmark(
            { ...input, accountId, bucketId },
            { commandId: requestId },
          );
        }),
      ),
      move_earmark: onAccount(
        (client, accountId, { requestId, account, fromBucket, toBucket, ...input }) =>
          Effect.gen(function* () {
            const from = yield* client.BucketDetails({ bucket: fromBucket });
            const to = yield* client.BucketDetails({ bucket: toBucket });
            const asked = { ...input, fromBucketId: from.bucketId, toBucketId: to.bucketId };
            const receipt = yield* client.MoveEarmark(
              { ...asked, accountId },
              { commandId: requestId },
            );
            yield* unlessReused(requestId, "MoveEarmark", asked, receipt);
            return receipt;
          }),
      ),
      rename_bucket: Effect.fn(
        function* ({ requestId, bucket, name }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const { bucketId, name: currentName } = yield* client.BucketDetails({ bucket });
          const receipt = yield* client.RenameBucket(
            { bucketId, ownerId: userId, currentName, name },
            { commandId: requestId },
          );
          yield* unlessReused(requestId, "RenameBucket", { name }, receipt);
          return yield* bucketAfter(client, bucketId, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      close_bucket: Effect.fn(
        function* ({ requestId, bucketId, ...input }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const buckets = yield* client.BucketList({ includeClosed: true });
          const bucket = buckets.find((one) => one.bucketId === bucketId);
          if (bucket === undefined) {
            return yield* new BucketNotFound({ bucket: bucketId, similar: [] });
          }
          const currentName = bucket.name;
          let accountIds: ReadonlyArray<AccountId> = [];
          // Only the bucket knows every account it was used in, and it answers with them.
          while (true) {
            const answer = yield* client
              .CloseBucket(
                { ...input, bucketId, ownerId: userId, currentName, accountIds },
                { commandId: requestId },
              )
              .pipe(Effect.catchTag("BucketAccountsDiffer", (used) => Effect.succeed(used)));
            if ("accountIds" in answer) {
              accountIds = answer.accountIds;
              continue;
            }
            // A date that wasn't needed isn't recorded, so there is nothing to hold it against.
            const asked = "date" in answer.reply.input ? input : {};
            yield* unlessReused(requestId, "CloseBucket", asked, answer);
            return yield* bucketAfter(client, bucketId, answer);
          }
        },
        inProcess,
        Effect.scoped,
      ),
      list_buckets: Effect.fn(
        function* (input) {
          const client = yield* buckit;
          return { buckets: yield* client.BucketList(input) };
        },
        inProcess,
        Effect.scoped,
      ),
      read_bucket: Effect.fn(
        function* (input) {
          const client = yield* buckit;
          return yield* client.BucketDetails(input);
        },
        inProcess,
        Effect.scoped,
      ),
      list_entries: Effect.fn(
        function* ({ account, take, cursor }) {
          const client = yield* buckit;
          return yield* client.EntryList(
            { account },
            {
              ...(take === undefined ? {} : { take }),
              ...(cursor === undefined ? {} : { after: cursor }),
            },
          );
        },
        inProcess,
        Effect.scoped,
      ),
      rename_account: Effect.fn(
        function* ({ requestId, account, name }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const { accountId, name: currentName } = yield* client.AccountDetails({ account });
          const receipt = yield* client.RenameAccount(
            { accountId, ownerId: userId, currentName, name },
            { commandId: requestId },
          );
          yield* unlessReused(requestId, "RenameAccount", { name }, receipt);
          return yield* accountAfter(client, accountId, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      close_account: Effect.fn(
        function* ({ requestId, accountId }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const accounts = yield* client.AccountList({ includeClosed: true });
          const account = accounts.find((one) => one.accountId === accountId);
          if (account === undefined) {
            return yield* new AccountNotFound({ account: accountId, similar: [] });
          }
          const receipt = yield* client.CloseAccount(
            { accountId, ownerId: userId, currentName: account.name },
            { commandId: requestId },
          );
          yield* unlessReused(requestId, "CloseAccount", {}, receipt);
          return yield* accountAfter(client, accountId, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      list_accounts: Effect.fn(
        function* (input) {
          const client = yield* buckit;
          return { accounts: yield* client.AccountList(input) };
        },
        inProcess,
        Effect.scoped,
      ),
      read_account: Effect.fn(
        function* (input) {
          const client = yield* buckit;
          return yield* client.AccountDetails(input);
        },
        inProcess,
        Effect.scoped,
      ),
    });
  }),
);

export const BuckitMcp = McpServer.layerHttpRequestScoped({
  name: "buckit",
  version: "0.0.0",
  path: "/mcp",
  protocols: [McpProtocol.v2026_07_28],
  registrations: McpServer.toolkit(tools).pipe(Layer.provide(ToolsLive)),
}).pipe(Layer.provide(AgentRequired));
