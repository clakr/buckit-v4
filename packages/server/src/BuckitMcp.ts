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
import { HandOverAccount } from "@buckit/domain/Account/HandOverAccount.command";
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
import { ActivityLog, activityPageSize } from "@buckit/domain/Activity/ActivityLog.query";
import { ActivityLogEntry } from "@buckit/domain/Activity/ActivityLogEntry";
import type { BucketId } from "@buckit/domain/Bucket/Bucket.id";
import { BucketDetails } from "@buckit/domain/Bucket/BucketDetails.query";
import { BucketList } from "@buckit/domain/Bucket/BucketList.query";
import { BucketNotFound } from "@buckit/domain/Bucket/BucketNotFound.rejection";
import { CloseBucket } from "@buckit/domain/Bucket/CloseBucket.command";
import { CreateBucket } from "@buckit/domain/Bucket/CreateBucket.command";
import { HandOverBucket } from "@buckit/domain/Bucket/HandOverBucket.command";
import { RenameBucket } from "@buckit/domain/Bucket/RenameBucket.command";
import { ShownBucket } from "@buckit/domain/Bucket/shownBucket";
import { BuckitApi } from "@buckit/domain/BuckitApi.api";
import type { ContactId } from "@buckit/domain/Contact/Contact.id";
import { ContactList, ShownContact } from "@buckit/domain/Contact/ContactList.query";
import { ContactNotFound } from "@buckit/domain/Contact/ContactNotFound.rejection";
import { CreateContact } from "@buckit/domain/Contact/CreateContact.command";
import { RenameContact } from "@buckit/domain/Contact/RenameContact.command";
import type { DebtId } from "@buckit/domain/Debt/Debt.id";
import { DebtDetails } from "@buckit/domain/Debt/DebtDetails.query";
import { ThroughAccount } from "@buckit/domain/Debt/debtFields";
import { debtIdOf } from "@buckit/domain/Debt/debtIdOf";
import { DebtList } from "@buckit/domain/Debt/DebtList.query";
import { PayDebt } from "@buckit/domain/Debt/PayDebt.command";
import { ReverseDebtEntry } from "@buckit/domain/Debt/ReverseDebtEntry.command";
import { ShownDebt } from "@buckit/domain/Debt/shownDebt";
import { StartDebt } from "@buckit/domain/Debt/StartDebt.command";
import { WriteOffDebt } from "@buckit/domain/Debt/WriteOffDebt.command";
import { DistributeMoney } from "@buckit/domain/Distribution/DistributeMoney.command";
import { linesText } from "@buckit/domain/Distribution/lines";
import { ReverseDistribution } from "@buckit/domain/Distribution/ReverseDistribution.command";
import { ChangeDistributionPlan } from "@buckit/domain/DistributionPlan/ChangeDistributionPlan.command";
import { CloseDistributionPlan } from "@buckit/domain/DistributionPlan/CloseDistributionPlan.command";
import { CreateDistributionPlan } from "@buckit/domain/DistributionPlan/CreateDistributionPlan.command";
import type { DistributionPlanId } from "@buckit/domain/DistributionPlan/DistributionPlan.id";
import { DistributionPlanList } from "@buckit/domain/DistributionPlan/DistributionPlanList.query";
import { DistributionPlanNotFound } from "@buckit/domain/DistributionPlan/DistributionPlanNotFound.rejection";
import { RenameDistributionPlan } from "@buckit/domain/DistributionPlan/RenameDistributionPlan.command";
import { ShownDistributionPlan } from "@buckit/domain/DistributionPlan/shownDistributionPlan";
import { emailKey } from "@buckit/domain/Email";
import { AbandonGoal } from "@buckit/domain/Goal/AbandonGoal.command";
import { AchieveGoal } from "@buckit/domain/Goal/AchieveGoal.command";
import { ChangeGoal } from "@buckit/domain/Goal/ChangeGoal.command";
import { CreateGoal } from "@buckit/domain/Goal/CreateGoal.command";
import type { GoalId } from "@buckit/domain/Goal/Goal.id";
import { GoalDetails } from "@buckit/domain/Goal/GoalDetails.query";
import { GoalList } from "@buckit/domain/Goal/GoalList.query";
import { GoalNotFound } from "@buckit/domain/Goal/GoalNotFound.rejection";
import { HandOverGoal } from "@buckit/domain/Goal/HandOverGoal.command";
import { RenameGoal } from "@buckit/domain/Goal/RenameGoal.command";
import { ShownGoal } from "@buckit/domain/Goal/shownGoal";
import { Overview } from "@buckit/domain/Overview/Overview.query";
import { isNoPurpose, isSamePurpose, type Purpose, purposeOf } from "@buckit/domain/Purpose";
import { SetHomeCurrencies } from "@buckit/domain/Settings/SetHomeCurrencies.command";
import { SetTimeZone } from "@buckit/domain/Settings/SetTimeZone.command";
import { ShownSettings } from "@buckit/domain/Settings/shownSettings";
import { AnswerInvitation } from "@buckit/domain/Sharing/AnswerInvitation.command";
import { CancelInvitation } from "@buckit/domain/Sharing/CancelInvitation.command";
import { InvitationList } from "@buckit/domain/Sharing/InvitationList.query";
import { InviteMember } from "@buckit/domain/Sharing/InviteMember.command";
import { NotOneThing } from "@buckit/domain/Sharing/NotOneThing.rejection";
import { ShownInvitation } from "@buckit/domain/Sharing/pendingInvitations";
import { RemoveMember } from "@buckit/domain/Sharing/RemoveMember.command";
import { type SharedThing, sharedThingOf } from "@buckit/domain/Sharing/sharedThing";
import { UserId } from "@buckit/domain/User.id";
import { McpProtocol, McpServer, Tool, Toolkit } from "effect/ai";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { RpcClientError } from "effect/rpc/RpcClientError";
import * as Schema from "effect/Schema";
import { guide, type ToolName, withSayings } from "./Guide.ts";
import { signedInBuckit } from "./SignedInBuckit.ts";
import { SignIn, AgentRequired } from "./SignIn.ts";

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
const { _tag: ____, ownerId: _____, ...createGoalInput } = CreateGoal.fields;
const { _tag: ______, ownerId: _______, ...createContactInput } = CreateContact.fields;
const { _tag: ________, ownerId: _________, ...createPlanInput } = CreateDistributionPlan.fields;
const { amount, amountArrived, date, note } = TransferMoney.fields;

const accountIdInput = CloseAccount.fields.accountId.annotate({
  description: "The account's ID, never its name. read_overview and list_accounts show it.",
});
const bucketIdInput = CloseBucket.fields.bucketId.annotate({
  description: "The bucket's ID, never its name. list_buckets shows it.",
});

const goalIdInput = AbandonGoal.fields.goalId.annotate({
  description: "The goal's ID, never its name. read_overview and list_goals show it.",
});

/** What an earmark is for. The tool is refused when it gets both. */
const purposeInput = {
  bucketId: Schema.optionalKey(bucketIdInput),
  goalId: Schema.optionalKey(goalIdInput),
};

const contactIdInput = RenameContact.fields.contactId.annotate({
  description: "The contact's ID, never their name. list_contacts shows it.",
});

const debtIdInput = PayDebt.fields.debtId.annotate({
  description: "The debt's ID. read_overview and list_debts show it.",
});

/** The account that a debt's money goes through. */
const throughAccountInput = ({
  ast: { annotations },
}: typeof StartDebt.fields.account | typeof PayDebt.fields.account) =>
  Schema.optionalKey(
    Schema.Struct({
      accountId: accountIdInput,
      amount: ThroughAccount.fields.amount,
      ...purposeInput,
    }),
  ).annotate({ ...annotations });

const planIdInput = CloseDistributionPlan.fields.planId.annotate({
  description: "The plan's ID, never its name. read_overview and list_distribution_plans show it.",
});

const settingsNow =
  "Ask the user which one they want: never guess it. Answers with the settings as they now stand.";

const accountNow =
  "Answers with the account as it now stands. After a ConsistencyTimeout it is already recorded: send the same request again to see the account.";

const bucketNow =
  "Answers with the bucket as it now stands. After a ConsistencyTimeout it is already recorded: send the same request again to see it.";

const goalNow =
  "Answers with the goal as it now stands. After a ConsistencyTimeout it is already recorded: send the same request again to see it.";

const contactNow =
  "Answers with the contact as it now stands. After a ConsistencyTimeout it is already recorded: send the same request again to see it.";

const debtNow =
  "Answers with the debt as it now stands, and with the account when it went through one. After a ConsistencyTimeout it is already recorded: send the same request again to see them.";

const planNow =
  "Answers with the plan as it now stands. After a ConsistencyTimeout it is already recorded: send the same request again to see it.";

const debtAnswer = Schema.Struct({
  debt: ShownDebt,
  account: Schema.optionalKey(ShownAccount),
});
const debtMoneyAnswer = Schema.Struct({
  ...debtAnswer.fields,
  covered: StartDebt.reply.fields.covered,
});

const pageInput = ({
  default: usual,
  max,
}: {
  readonly default: number;
  readonly max: number;
}) => ({
  take: Schema.optionalKey(Schema.Int.check(Schema.isGreaterThan(0))).annotate({
    description: `How many entries to return: ${usual} when left out, ${max} at most.`,
  }),
  cursor: Schema.optionalKey(Schema.String).annotate({
    description: "The cursor of the previous page, to read the entries after it.",
  }),
});

const pageOf = ({ take, cursor }: { readonly take?: number; readonly cursor?: string }) => ({
  ...(take === undefined ? {} : { take }),
  ...(cursor === undefined ? {} : { after: cursor }),
});

const userIdInput = UserId.annotate({
  description: "The person's user ID. The people of a shared thing are listed wherever it is read.",
});

/** What is shared. The tool is refused unless it gets exactly one. */
const sharedThingInput = {
  accountId: Schema.optionalKey(accountIdInput),
  bucketId: Schema.optionalKey(bucketIdInput),
  goalId: Schema.optionalKey(goalIdInput),
};

const sharedThingNow =
  "Answers with the account, bucket or goal as it now stands. After a ConsistencyTimeout it is already recorded: send the same request again to see it.";

/** The one of the three that was asked about, unless the user can't see it. */
const sharedThingAnswer = Schema.Struct({
  account: Schema.optionalKey(ShownAccount),
  bucket: Schema.optionalKey(ShownBucket),
  goal: Schema.optionalKey(ShownGoal),
});

/** A tool that only reads. */
const readTool = <
  const Name extends ToolName,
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
  Tool.make(name, {
    ...options,
    description: withSayings(name, options.description),
    failureMode: "return",
    dependencies: [SignIn],
  })
    .annotate(Tool.Readonly, true)
    .annotate(Tool.OpenWorld, false);

/** A tool that records something and answers with the thing as it now stands. */
const writeTool = <
  const Name extends ToolName,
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
    description: withSayings(name, description),
    parameters: Schema.Struct({ requestId, ...input }),
    success,
    failure: Schema.Union([...rejects, Domain.CommandIdReused, Domain.ConsistencyTimeout]),
    failureMode: "return",
    dependencies: [SignIn],
  })
    .annotate(Tool.Destructive, false)
    .annotate(Tool.Idempotent, true)
    .annotate(Tool.OpenWorld, false);

/** A tool that records an entry on an account. */
const accountTool = <const Name extends ToolName, Amounts extends Schema.Struct.Fields>(
  name: Name,
  command: typeof RecordMoneyIn | typeof ReconcileAccount,
  amounts: Amounts,
) =>
  writeTool(
    name,
    `${command.annotations.description} ${accountNow}`,
    {
      accountId: accountIdInput,
      ...amounts,
      date: command.fields.date,
      note: command.fields.note,
    },
    [...command.rejects, AccountNotFound],
    ShownAccount,
  );

/** A tool that changes what a bucket or goal holds in an account. */
const earmarkTool = <const Name extends ToolName, Extra extends Schema.Struct.Fields>(
  name: Name,
  command: typeof EarmarkMoney | typeof ReleaseEarmark,
  extra: Extra,
) =>
  writeTool(
    name,
    `${command.annotations.description} ${accountNow}`,
    {
      accountId: accountIdInput,
      ...purposeInput,
      ...extra,
      amount: command.fields.amount,
      date: command.fields.date,
      note: command.fields.note,
    },
    [...command.rejects, AccountNotFound, BucketNotFound, GoalNotFound],
    ShownAccount,
  );

const tools = Toolkit.make(
  readTool("read_overview", {
    description: `Call this first, before answering or recording anything. ${Overview.annotations.description}`,
    success: Overview.definition.success,
  }),
  writeTool(
    "set_home_currencies",
    `${SetHomeCurrencies.annotations.description} ${settingsNow}`,
    { homeCurrencies: SetHomeCurrencies.fields.homeCurrencies },
    SetHomeCurrencies.rejects,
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
      accountId: accountIdInput,
      amount: RecordMoneyOut.fields.amount,
      ...purposeInput,
      date: RecordMoneyOut.fields.date,
      note: RecordMoneyOut.fields.note,
    },
    [...RecordMoneyOut.rejects, AccountNotFound, BucketNotFound, GoalNotFound],
    Schema.Struct({ ...ShownAccount.fields, ...RecordMoneyOut.reply.fields }),
  ),
  writeTool(
    "transfer_money",
    `${TransferMoney.annotations.description} Answers with both accounts as they now stand. After a ConsistencyTimeout the transfer is already recorded: send the same request again to see them.`,
    {
      fromAccountId: accountIdInput,
      toAccountId: accountIdInput,
      ...purposeInput,
      amount,
      amountArrived,
      date,
      note,
    },
    [...TransferMoney.rejects, AccountNotFound],
    Schema.Struct({ fromAccount: ShownAccount, toAccount: ShownAccount }),
  ),
  accountTool("reconcile_account", ReconcileAccount, { balance: ReconcileAccount.fields.balance }),
  writeTool(
    "reverse_entry",
    `${ReverseEntry.annotations.description} A transfer is reversed on both accounts at once, from either of its entries. ${accountNow}`,
    reverseEntryInput,
    [...ReverseEntry.rejects, ...ReverseTransfer.rejects, AccountNotFound],
    Schema.Struct({
      ...ShownAccount.fields,
      ...ReverseEntry.reply.fields,
      otherAccount: Schema.optionalKey(
        Schema.Struct({ ...ShownAccount.fields, ...ReverseEntry.reply.fields }),
      ).annotate({
        description:
          "For a transfer, which is reversed on both accounts, the other one, with what its bucket or goal no longer held.",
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
  earmarkTool("earmark_money", EarmarkMoney, {}),
  earmarkTool("release_earmark", ReleaseEarmark, {
    setAsideBy: ReleaseEarmark.fields.setAsideBy,
  }),
  writeTool(
    "move_earmark",
    `${MoveEarmark.annotations.description} ${accountNow}`,
    {
      accountId: accountIdInput,
      fromBucketId: Schema.optionalKey(bucketIdInput),
      fromGoalId: Schema.optionalKey(goalIdInput),
      toBucketId: Schema.optionalKey(bucketIdInput),
      toGoalId: Schema.optionalKey(goalIdInput),
      setAsideBy: MoveEarmark.fields.setAsideBy,
      amount: MoveEarmark.fields.amount,
      date: MoveEarmark.fields.date,
      note: MoveEarmark.fields.note,
    },
    [...MoveEarmark.rejects, AccountNotFound, BucketNotFound, GoalNotFound],
    ShownAccount,
  ),
  writeTool(
    "rename_bucket",
    `${RenameBucket.annotations.description} ${bucketNow}`,
    { bucketId: bucketIdInput, name: RenameBucket.fields.name },
    [...RenameBucket.rejects, BucketNotFound],
    ShownBucket,
  ),
  writeTool(
    "close_bucket",
    `${CloseBucket.annotations.description} ${bucketNow}`,
    {
      bucketId: bucketIdInput,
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
  writeTool(
    "create_goal",
    `${CreateGoal.annotations.description} Ask the user for the target and the deadline: never guess them. ${goalNow}`,
    createGoalInput,
    CreateGoal.rejects,
    ShownGoal,
  ),
  writeTool(
    "rename_goal",
    `${RenameGoal.annotations.description} ${goalNow}`,
    { goalId: goalIdInput, name: RenameGoal.fields.name },
    RenameGoal.rejects,
    ShownGoal,
  ),
  writeTool(
    "change_goal",
    `${ChangeGoal.annotations.description} ${goalNow}`,
    {
      goalId: goalIdInput,
      target: ChangeGoal.fields.target,
      deadline: ChangeGoal.fields.deadline,
    },
    ChangeGoal.rejects,
    ShownGoal,
  ),
  writeTool(
    "achieve_goal",
    `${AchieveGoal.annotations.description} ${goalNow}`,
    { goalId: goalIdInput },
    AchieveGoal.rejects,
    ShownGoal,
  ).annotate(Tool.Destructive, true),
  writeTool(
    "abandon_goal",
    `${AbandonGoal.annotations.description} ${goalNow}`,
    { goalId: goalIdInput, date: AbandonGoal.fields.date },
    AbandonGoal.rejects,
    ShownGoal,
  ).annotate(Tool.Destructive, true),
  readTool("list_goals", {
    description: GoalList.annotations.description,
    parameters: Schema.Struct(inputOf(GoalList)),
    success: Schema.Struct({ goals: Schema.Array(ShownGoal) }),
    failure: Domain.ConsistencyTimeout,
  }),
  readTool("read_goal", {
    description: GoalDetails.annotations.description,
    parameters: Schema.Struct(inputOf(GoalDetails)),
    success: ShownGoal,
    failure: Schema.Union([...rejectsOf(GoalDetails)]),
  }),
  writeTool(
    "create_contact",
    `${CreateContact.annotations.description} ${contactNow}`,
    createContactInput,
    CreateContact.rejects,
    ShownContact,
  ),
  writeTool(
    "rename_contact",
    `${RenameContact.annotations.description} ${contactNow}`,
    { contactId: contactIdInput, name: RenameContact.fields.name },
    RenameContact.rejects,
    ShownContact,
  ),
  readTool("list_contacts", {
    description: ContactList.annotations.description,
    success: Schema.Struct({ contacts: Schema.Array(ShownContact) }),
    failure: Domain.ConsistencyTimeout,
  }),
  writeTool(
    "start_debt",
    `${StartDebt.annotations.description} ${debtNow}`,
    {
      debtId: StartDebt.fields.debtId,
      contactId: contactIdInput,
      direction: StartDebt.fields.direction,
      amount: StartDebt.fields.amount,
      currency: StartDebt.fields.currency,
      account: throughAccountInput(StartDebt.fields.account),
      date: StartDebt.fields.date,
      note: StartDebt.fields.note,
    },
    [...StartDebt.rejects, BucketNotFound, GoalNotFound],
    debtMoneyAnswer,
  ),
  writeTool(
    "pay_debt",
    `${PayDebt.annotations.description} ${debtNow}`,
    {
      debtId: debtIdInput,
      amount: PayDebt.fields.amount,
      account: throughAccountInput(PayDebt.fields.account),
      date: PayDebt.fields.date,
      note: PayDebt.fields.note,
    },
    [...PayDebt.rejects, BucketNotFound, GoalNotFound],
    debtMoneyAnswer,
  ),
  writeTool(
    "write_off_debt",
    `${WriteOffDebt.annotations.description} Answers with the debt as it now stands. After a ConsistencyTimeout it is already recorded: send the same request again to see it.`,
    { debtId: debtIdInput, date: WriteOffDebt.fields.date, note: WriteOffDebt.fields.note },
    WriteOffDebt.rejects,
    debtAnswer,
  ),
  writeTool(
    "reverse_debt_entry",
    `${ReverseDebtEntry.annotations.description} ${debtNow}`,
    { entryId: ReverseDebtEntry.fields.entryId, note: ReverseDebtEntry.fields.note },
    [...ReverseDebtEntry.rejects, AccountNotFound],
    Schema.Struct({ ...debtAnswer.fields, ...ReverseEntry.reply.fields }),
  ),
  readTool("list_debts", {
    description: DebtList.annotations.description,
    parameters: Schema.Struct(inputOf(DebtList)),
    success: Schema.Struct({ debts: Schema.Array(ShownDebt) }),
    failure: Schema.Union([...rejectsOf(DebtList), Domain.ConsistencyTimeout]),
  }),
  readTool("read_debt", {
    description: DebtDetails.annotations.description,
    parameters: Schema.Struct({ debtId: debtIdInput }),
    success: DebtDetails.definition.success,
    failure: Schema.Union([...rejectsOf(DebtDetails), Domain.ConsistencyTimeout]),
  }),
  writeTool(
    "distribute_money",
    `${DistributeMoney.annotations.description} ${accountNow}`,
    {
      accountId: accountIdInput,
      amount: DistributeMoney.fields.amount,
      recordMoneyIn: DistributeMoney.fields.recordMoneyIn,
      planId: Schema.optionalKey(planIdInput).annotate({
        description:
          "The ID of the saved plan to use, never its name. read_overview and list_distribution_plans show it. Its lines are used as they are, so leave earmarks and debts out.",
      }),
      earmarks: Schema.optionalKey(DistributeMoney.fields.earmarks).annotate({
        description:
          "Without a plan: what to set aside, a line for each bucket or goal, by its ID.",
      }),
      debts: Schema.optionalKey(DistributeMoney.fields.debts).annotate({
        description:
          "Without a plan: what to pay back, a line for each debt that the user owes, in the account's own currency. Each is a real payment.",
      }),
      date: DistributeMoney.fields.date,
      note: DistributeMoney.fields.note,
    },
    DistributeMoney.rejects,
    Schema.Struct({ account: ShownAccount, distributed: DistributeMoney.reply.fields.distributed }),
  ),
  writeTool(
    "reverse_distribution",
    `${ReverseDistribution.annotations.description} ${accountNow}`,
    { entryId: ReverseDistribution.fields.entryId, note: ReverseDistribution.fields.note },
    [...ReverseDistribution.rejects, AccountNotFound],
    Schema.Struct({ account: ShownAccount, earmarks: ReverseDistribution.reply.fields.earmarks }),
  ),
  writeTool(
    "create_distribution_plan",
    `${CreateDistributionPlan.annotations.description} ${planNow}`,
    createPlanInput,
    CreateDistributionPlan.rejects,
    ShownDistributionPlan,
  ),
  writeTool(
    "rename_distribution_plan",
    `${RenameDistributionPlan.annotations.description} ${planNow}`,
    { planId: planIdInput, name: RenameDistributionPlan.fields.name },
    RenameDistributionPlan.rejects,
    ShownDistributionPlan,
  ),
  writeTool(
    "change_distribution_plan",
    `${ChangeDistributionPlan.annotations.description} ${planNow}`,
    {
      planId: planIdInput,
      earmarks: ChangeDistributionPlan.fields.earmarks,
      debts: ChangeDistributionPlan.fields.debts,
    },
    ChangeDistributionPlan.rejects,
    ShownDistributionPlan,
  ),
  writeTool(
    "close_distribution_plan",
    `${CloseDistributionPlan.annotations.description} ${planNow}`,
    { planId: planIdInput },
    CloseDistributionPlan.rejects,
    ShownDistributionPlan,
  ).annotate(Tool.Destructive, true),
  readTool("list_distribution_plans", {
    description: DistributionPlanList.annotations.description,
    parameters: Schema.Struct(inputOf(DistributionPlanList)),
    success: Schema.Struct({ plans: Schema.Array(ShownDistributionPlan) }),
    failure: Domain.ConsistencyTimeout,
  }),
  writeTool(
    "invite_member",
    `${InviteMember.annotations.description} ${sharedThingNow}`,
    { ...sharedThingInput, email: InviteMember.fields.email },
    InviteMember.rejects,
    sharedThingAnswer,
  ),
  writeTool(
    "cancel_invitation",
    `${CancelInvitation.annotations.description} ${sharedThingNow}`,
    { ...sharedThingInput, email: CancelInvitation.fields.email },
    CancelInvitation.rejects,
    sharedThingAnswer,
  ),
  readTool("list_invitations", {
    description: InvitationList.annotations.description,
    success: Schema.Struct({ invitations: Schema.Array(ShownInvitation) }),
    failure: Domain.ConsistencyTimeout,
  }),
  writeTool(
    "answer_invitation",
    `${AnswerInvitation.annotations.description} ${sharedThingNow} After declining, it answers with nothing.`,
    { ...sharedThingInput, accept: AnswerInvitation.fields.accept },
    AnswerInvitation.rejects,
    sharedThingAnswer,
  ),
  writeTool(
    "remove_member",
    `${RemoveMember.annotations.description} This tool is for the owner. Ask the user before you remove someone. ${sharedThingNow}`,
    { ...sharedThingInput, memberId: userIdInput, date: RemoveMember.fields.date },
    RemoveMember.rejects,
    sharedThingAnswer,
  ).annotate(Tool.Destructive, true),
  writeTool(
    "leave_shared",
    `Leave an account, bucket or goal that someone else shares with the user. Ask the user first: to come back, they need a new invitation. What they set aside in an account they leave is released. When they leave a bucket or goal, the money in it stays only in accounts that someone still on it is on too, and is released in the others. They no longer see it or its history.`,
    { ...sharedThingInput, date: RemoveMember.fields.date },
    RemoveMember.rejects,
    Schema.Struct({ left: Schema.Literal(true) }),
  ).annotate(Tool.Destructive, true),
  writeTool(
    "hand_over",
    `Make a member the owner of one of the user's own, shared accounts, buckets or goals. It happens at once, and the user stays a member, who can then leave. Only the new owner can hand it back, so ask the user first. ${sharedThingNow}`,
    { ...sharedThingInput, newOwnerId: userIdInput },
    [NotOneThing, ...HandOverAccount.rejects, ...HandOverBucket.rejects, ...HandOverGoal.rejects],
    sharedThingAnswer,
  ).annotate(Tool.Destructive, true),
  readTool("list_entries", {
    description: EntryList.annotations.description,
    parameters: Schema.Struct({
      ...inputOf(EntryList),
      ...pageInput(entryPageSize),
    }),
    success: Schema.Struct({
      entries: Schema.Array(AccountEntry),
      cursor: Schema.NullOr(Schema.String),
    }),
    failure: Schema.Union([...rejectsOf(EntryList), Domain.ConsistencyTimeout]),
  }),
  readTool("read_activity_log", {
    description: ActivityLog.annotations.description,
    parameters: Schema.Struct(pageInput(activityPageSize)),
    success: Schema.Struct({
      entries: Schema.Array(ActivityLogEntry),
      cursor: Schema.NullOr(Schema.String),
    }),
    failure: Schema.Union([...rejectsOf(ActivityLog), Domain.ConsistencyTimeout]),
  }),
  writeTool(
    "open_account",
    `${OpenAccount.annotations.description} Answers with the account as it now stands. After a ConsistencyTimeout the account is already open: send the same request again to see it.`,
    openAccountInput,
    [...OpenAccount.rejects, AccountNotFound],
    ShownAccount,
  ),
  writeTool(
    "rename_account",
    `${RenameAccount.annotations.description} ${accountNow}`,
    { accountId: accountIdInput, name: RenameAccount.fields.name },
    [...RenameAccount.rejects, AccountNotFound],
    ShownAccount,
  ),
  writeTool(
    "close_account",
    `${CloseAccount.annotations.description} ${accountNow}`,
    {
      accountId: accountIdInput,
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

/** What a write committed, when it reached several things at once. */
interface Commits {
  readonly commits: ReadonlyArray<Receipt>;
}

/** How far each thing that a write reached has to be before the write shows everywhere. */
const reached = (receipt: Receipt | Commits) =>
  ("commits" in receipt ? receipt.commits : [receipt]).map(({ stream, version }) => ({
    stream,
    version,
  }));

/** The account after a write. A retry finds none when the user has left the account since. */
const accountIn = Effect.fn(function* (
  accounts: ReadonlyArray<typeof ShownAccount.Type>,
  accountId: AccountId,
) {
  const account = accounts.find((one) => one.accountId === accountId);
  return account ?? (yield* new AccountNotFound({ account: accountId, similar: [] }));
});

const accountAfter = Effect.fn(function* (
  client: BuckitClient,
  accountId: AccountId,
  receipt: Receipt | Commits,
) {
  const accounts = yield* client.AccountList(
    { includeClosed: true },
    { atLeast: reached(receipt) },
  );
  return yield* accountIn(accounts, accountId);
});

/** Both accounts of a transfer, once the write reached each of them. */
const accountsAfter = Effect.fn(function* (
  client: BuckitClient,
  one: AccountId,
  other: AccountId,
  receipt: Commits,
) {
  const accounts = yield* client.AccountList(
    { includeClosed: true },
    { atLeast: reached(receipt) },
  );
  return [yield* accountIn(accounts, one), yield* accountIn(accounts, other)] as const;
});

const bucketAfter = Effect.fn(function* (
  client: BuckitClient,
  bucketId: BucketId,
  receipt: Commits,
) {
  const buckets = yield* client.BucketList({ includeClosed: true }, { atLeast: reached(receipt) });
  return yield* Effect.fromNullishOr(buckets.find((bucket) => bucket.bucketId === bucketId)).pipe(
    Effect.orDie,
  );
});

/** The account with this ID that the user is on. A name finds nothing, because it can move to another account. */
const usableAccount = Effect.fn(function* (client: BuckitClient, accountId: AccountId) {
  const accounts = yield* client.AccountList({ includeClosed: true });
  const account = accounts.find((one) => one.accountId === accountId);
  return account ?? (yield* new AccountNotFound({ account: accountId, similar: [] }));
});

/** The bucket with this ID that the user is on, and never one with this name. */
const usableBucket = Effect.fn(function* (client: BuckitClient, bucketId: BucketId) {
  const buckets = yield* client.BucketList({ includeClosed: true });
  const bucket = buckets.find((one) => one.bucketId === bucketId);
  return bucket ?? (yield* new BucketNotFound({ bucket: bucketId, similar: [] }));
});

const goalAfter = Effect.fn(function* (
  client: BuckitClient,
  goalId: GoalId,
  receipt: Receipt | Commits,
) {
  const goals = yield* client.GoalList({ includeEnded: true }, { atLeast: reached(receipt) });
  return yield* Effect.fromNullishOr(goals.find((goal) => goal.goalId === goalId)).pipe(
    Effect.orDie,
  );
});

/** The goal with this ID that the user is on, and never one with this name. */
const usableGoal = Effect.fn(function* (client: BuckitClient, goalId: GoalId) {
  const goals = yield* client.GoalList({ includeEnded: true });
  const goal = goals.find((one) => one.goalId === goalId);
  return goal ?? (yield* new GoalNotFound({ goal: goalId, similar: [] }));
});

const contactAfter = Effect.fn(function* (
  client: BuckitClient,
  contactId: ContactId,
  receipt: Commits,
) {
  const contacts = yield* client.ContactList({}, { atLeast: reached(receipt) });
  return yield* Effect.fromNullishOr(
    contacts.find((contact) => contact.contactId === contactId),
  ).pipe(Effect.orDie);
});

const debtAlone = Effect.fn(function* (
  client: BuckitClient,
  debtId: DebtId,
  receipt: Receipt | Commits,
) {
  const debts = yield* client
    .DebtList({ includeSettled: true }, { atLeast: reached(receipt) })
    .pipe(Effect.catchTag(["ContactNotFound", "SeveralContactsMatch"], Effect.die));
  return yield* Effect.fromNullishOr(debts.find((one) => one.debtId === debtId)).pipe(Effect.orDie);
});

/** The debt after a write, with the account it went through, if any. */
const debtAfter = Effect.fn(function* (
  client: BuckitClient,
  debtId: DebtId,
  accountId: AccountId | undefined,
  receipt: Receipt | Commits,
) {
  const debt = yield* debtAlone(client, debtId, receipt);
  if (accountId === undefined) return { debt };
  return { debt, account: yield* accountAfter(client, accountId, receipt) };
});

const planAfter = Effect.fn(function* (
  client: BuckitClient,
  planId: DistributionPlanId,
  receipt: Commits,
) {
  const plans = yield* client.DistributionPlanList(
    { includeClosed: true },
    { atLeast: reached(receipt) },
  );
  return yield* Effect.fromNullishOr(plans.find((plan) => plan.planId === planId)).pipe(
    Effect.orDie,
  );
});

/** The user's plan with this ID, and never one with this name. */
const ownPlan = Effect.fn(function* (client: BuckitClient, planId: DistributionPlanId) {
  const plans = yield* client.DistributionPlanList({ includeClosed: true });
  const plan = plans.find((one) => one.planId === planId);
  return plan ?? (yield* new DistributionPlanNotFound({ planId }));
});

/** The shared thing after a write, as far as the user can still see it. */
const sharedThingAfter = Effect.fn(function* (
  client: BuckitClient,
  { accountId, bucketId, goalId }: SharedThing,
  receipt: Commits,
) {
  const atLeast = { atLeast: reached(receipt) };
  if (accountId !== undefined) {
    const accounts = yield* client.AccountList({ includeClosed: true }, atLeast);
    const account = accounts.find((one) => one.accountId === accountId);
    return account === undefined ? {} : { account };
  }
  if (bucketId !== undefined) {
    const buckets = yield* client.BucketList({ includeClosed: true }, atLeast);
    const bucket = buckets.find((one) => one.bucketId === bucketId);
    return bucket === undefined ? {} : { bucket };
  }
  const goals = yield* client.GoalList({ includeEnded: true }, atLeast);
  const goal = goals.find((one) => one.goalId === goalId);
  return goal === undefined ? {} : { goal };
});

/** What was asked of an account for a debt, as the reply tells it. */
const accountAsked = (
  amount: number,
  account: (Purpose & { readonly accountId: AccountId; readonly amount?: number }) | undefined,
) =>
  account === undefined
    ? {}
    : {
        accountId: account.accountId,
        accountAmount: account.amount ?? amount,
        ...purposeOf(account),
      };

/** Refuses a bucket or a goal that the user doesn't have. */
const checkPurpose = Effect.fn(function* (client: BuckitClient, { bucketId, goalId }: Purpose) {
  if (bucketId !== undefined) yield* usableBucket(client, bucketId);
  if (goalId !== undefined) yield* usableGoal(client, goalId);
});

/**
 * Refuses a bucket or a goal to take an earmark from that neither the user nor the account knows. An
 * account's people see that it holds money for a private one, and its owner can take that.
 */
const checkEarmarked = Effect.fn(function* (
  client: BuckitClient,
  accountId: AccountId,
  purpose: Purpose,
) {
  const { earmarks } = yield* usableAccount(client, accountId);
  if (!earmarks.some((earmark) => isSamePurpose(earmark, purpose))) {
    yield* checkPurpose(client, purpose);
  }
});

/**
 * Refuses a bucket or a goal to spend from, unless the user is on it or has set money aside for it in
 * the account themselves, as someone who left it can have.
 */
const checkSpendable = Effect.fn(function* (
  client: BuckitClient,
  accountId: AccountId,
  purpose: Purpose,
) {
  if (isNoPurpose(purpose)) return;
  const { userId } = yield* SignIn;
  const { earmarks } = yield* usableAccount(client, accountId);
  const held = earmarks.find((earmark) => isSamePurpose(earmark, purpose));
  const isOwn =
    held !== undefined && (held.setAsideBy ?? [{ userId }]).some((part) => part.userId === userId);
  if (!isOwn) yield* checkPurpose(client, purpose);
});

/** A part that is the user's own anyway isn't recorded as someone else's, so it isn't asked either. */
const unlessOwnPart = <Input extends { readonly setAsideBy?: UserId }>(
  { setAsideBy, ...input }: Input,
  userId: UserId,
) => ({
  ...input,
  ...(setAsideBy === undefined || setAsideBy === userId ? {} : { setAsideBy }),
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
    const buckit = yield* signedInBuckit;
    const onAccount = <Args extends { readonly accountId: AccountId }, E, R>(
      record: (client: BuckitClient, args: Args) => Effect.Effect<Receipt | Commits, E, R>,
    ) =>
      Effect.fn(
        function* (args: Args) {
          const client = yield* buckit;
          return yield* accountAfter(client, args.accountId, yield* record(client, args));
        },
        inProcess,
        Effect.scoped,
      );
    const removeMember = Effect.fn(function* (
      client: BuckitClient,
      requestId: string,
      input: Omit<Parameters<BuckitClient["RemoveMember"]>[0], "accountIds">,
    ) {
      let accountIds: ReadonlyArray<AccountId> = [];
      // Only the bucket or goal knows every account it was used in, and it answers with them.
      while (true) {
        const answer = yield* client
          .RemoveMember({ ...input, accountIds }, { commandId: requestId })
          .pipe(Effect.catchTag("LeavingAccountsDiffer", (used) => Effect.succeed(used)));
        if ("accountIds" in answer) {
          accountIds = answer.accountIds;
          continue;
        }
        // A date that wasn't needed isn't recorded, so there is nothing to hold it against.
        const { date, ...asked } = input;
        const dated = date === undefined || !("date" in answer.reply.input) ? {} : { date };
        yield* unlessReused(requestId, "RemoveMember", { ...asked, ...dated }, answer);
        return answer;
      }
    });
    return tools.of({
      read_overview: Effect.fn(
        function* () {
          const client = yield* buckit;
          return yield* client.Overview({});
        },
        inProcess,
        Effect.scoped,
      ),
      set_home_currencies: Effect.fn(
        function* ({ requestId, homeCurrencies }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const receipt = yield* client.SetHomeCurrencies(
            { ownerId: userId, homeCurrencies },
            { commandId: requestId },
          );
          return yield* client.SettingsDetails({}, { atLeast: reached(receipt) });
        },
        inProcess,
        Effect.scoped,
      ),
      set_time_zone: Effect.fn(
        function* ({ requestId, timeZone }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const receipt = yield* client.SetTimeZone(
            { ownerId: userId, timeZone },
            { commandId: requestId },
          );
          return yield* client.SettingsDetails({}, { atLeast: reached(receipt) });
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
      record_money_in: onAccount((client, { requestId, ...input }) =>
        client.RecordMoneyIn(input, { commandId: requestId }),
      ),
      record_money_out: Effect.fn(
        function* ({ requestId, ...input }) {
          const client = yield* buckit;
          yield* checkSpendable(client, input.accountId, purposeOf(input));
          const receipt = yield* client.RecordMoneyOut(input, { commandId: requestId });
          return { ...(yield* accountAfter(client, input.accountId, receipt)), ...receipt.reply };
        },
        inProcess,
        Effect.scoped,
      ),
      transfer_money: Effect.fn(
        function* ({ requestId, ...asked }) {
          const client = yield* buckit;
          const receipt = yield* client.TransferMoney(asked, { commandId: requestId });
          yield* unlessReused(
            requestId,
            "TransferMoney",
            { ...asked, amountArrived: asked.amountArrived ?? asked.amount },
            receipt,
          );
          const [fromNow, toNow] = yield* accountsAfter(
            client,
            asked.fromAccountId,
            asked.toAccountId,
            receipt,
          );
          return { fromAccount: fromNow, toAccount: toNow };
        },
        inProcess,
        Effect.scoped,
      ),
      reconcile_account: onAccount((client, { requestId, ...input }) =>
        client.ReconcileAccount(input, { commandId: requestId }),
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
      earmark_money: onAccount((client, { requestId, accountId, ...asked }) =>
        Effect.gen(function* () {
          const receipt = yield* client.EarmarkMoney(
            { ...asked, accountId },
            { commandId: requestId },
          );
          yield* unlessReused(requestId, "EarmarkMoney", asked, receipt);
          return receipt;
        }),
      ),
      release_earmark: onAccount((client, { requestId, ...input }) =>
        Effect.gen(function* () {
          yield* checkEarmarked(client, input.accountId, purposeOf(input));
          return yield* client.ReleaseEarmark(input, { commandId: requestId });
        }),
      ),
      move_earmark: onAccount((client, { requestId, accountId, ...input }) =>
        Effect.gen(function* () {
          const asked = unlessOwnPart(input, (yield* SignIn).userId);
          const { fromBucketId, fromGoalId } = asked;
          const from = purposeOf({ bucketId: fromBucketId, goalId: fromGoalId });
          yield* checkEarmarked(client, accountId, from);
          const receipt = yield* client.MoveEarmark(
            { ...asked, accountId },
            { commandId: requestId },
          );
          yield* unlessReused(requestId, "MoveEarmark", asked, receipt);
          return receipt;
        }),
      ),
      rename_bucket: Effect.fn(
        function* ({ requestId, bucketId, name }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const { name: currentName } = yield* usableBucket(client, bucketId);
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
          const { name: currentName } = yield* usableBucket(client, bucketId);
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
      create_goal: Effect.fn(
        function* ({ requestId, ...input }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const receipt = yield* client.CreateGoal(
            { ...input, ownerId: userId },
            { commandId: requestId },
          );
          const { name, target, deadline } = input;
          yield* unlessReused(
            requestId,
            "CreateGoal",
            { ownerId: userId, name, amount: target.amount, currency: target.currency, deadline },
            receipt,
          );
          return yield* goalAfter(client, input.goalId, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      rename_goal: Effect.fn(
        function* ({ requestId, goalId, name }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const { name: currentName } = yield* usableGoal(client, goalId);
          const receipt = yield* client.RenameGoal(
            { goalId, ownerId: userId, currentName, name },
            { commandId: requestId },
          );
          yield* unlessReused(requestId, "RenameGoal", { name }, receipt);
          return yield* goalAfter(client, goalId, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      change_goal: Effect.fn(
        function* ({ requestId, ...input }) {
          const client = yield* buckit;
          const receipt = yield* client.ChangeGoal(input, { commandId: requestId });
          return yield* goalAfter(client, input.goalId, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      achieve_goal: Effect.fn(
        function* ({ requestId, goalId }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const { name: currentName } = yield* usableGoal(client, goalId);
          const receipt = yield* client.AchieveGoal(
            { goalId, ownerId: userId, currentName },
            { commandId: requestId },
          );
          yield* unlessReused(requestId, "AchieveGoal", {}, receipt);
          return yield* goalAfter(client, goalId, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      abandon_goal: Effect.fn(
        function* ({ requestId, goalId, ...input }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const { name: currentName } = yield* usableGoal(client, goalId);
          let accountIds: ReadonlyArray<AccountId> = [];
          // Only the goal knows every account it was used in, and it answers with them.
          while (true) {
            const answer = yield* client
              .AbandonGoal(
                { ...input, goalId, ownerId: userId, currentName, accountIds },
                { commandId: requestId },
              )
              .pipe(Effect.catchTag("GoalAccountsDiffer", (used) => Effect.succeed(used)));
            if ("accountIds" in answer) {
              accountIds = answer.accountIds;
              continue;
            }
            // A date that wasn't needed isn't recorded, so there is nothing to hold it against.
            const asked = "date" in answer.reply.input ? input : {};
            yield* unlessReused(requestId, "AbandonGoal", { goalId, ...asked }, answer);
            return yield* goalAfter(client, goalId, answer);
          }
        },
        inProcess,
        Effect.scoped,
      ),
      list_goals: Effect.fn(
        function* (input) {
          const client = yield* buckit;
          return { goals: yield* client.GoalList(input) };
        },
        inProcess,
        Effect.scoped,
      ),
      read_goal: Effect.fn(
        function* (input) {
          const client = yield* buckit;
          return yield* client.GoalDetails(input);
        },
        inProcess,
        Effect.scoped,
      ),
      create_contact: Effect.fn(
        function* ({ requestId, ...input }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const receipt = yield* client.CreateContact(
            { ...input, ownerId: userId },
            { commandId: requestId },
          );
          const asked = { ownerId: userId, name: input.name };
          yield* unlessReused(requestId, "CreateContact", asked, receipt);
          return yield* contactAfter(client, input.contactId, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      rename_contact: Effect.fn(
        function* ({ requestId, contactId, name }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const contact = (yield* client.ContactList({})).find(
            (one) => one.contactId === contactId,
          );
          if (contact === undefined) {
            return yield* new ContactNotFound({ contact: contactId, similar: [] });
          }
          const receipt = yield* client.RenameContact(
            { contactId, ownerId: userId, currentName: contact.name, name },
            { commandId: requestId },
          );
          yield* unlessReused(requestId, "RenameContact", { name }, receipt);
          return yield* contactAfter(client, contactId, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      list_contacts: Effect.fn(
        function* () {
          const client = yield* buckit;
          return { contacts: yield* client.ContactList({}) };
        },
        inProcess,
        Effect.scoped,
      ),
      start_debt: Effect.fn(
        function* ({ requestId, ...input }) {
          const client = yield* buckit;
          const { account, ...asked } = input;
          if (account !== undefined) {
            yield* checkSpendable(client, account.accountId, purposeOf(account));
          }
          const receipt = yield* client.StartDebt(input, { commandId: requestId });
          yield* unlessReused(
            requestId,
            "StartDebt",
            { ...asked, ...accountAsked(asked.amount, account) },
            receipt,
          );
          const now = yield* debtAfter(client, asked.debtId, account?.accountId, receipt);
          const { covered } = receipt.reply;
          return { ...now, ...(covered === undefined ? {} : { covered }) };
        },
        inProcess,
        Effect.scoped,
      ),
      pay_debt: Effect.fn(
        function* ({ requestId, ...input }) {
          const client = yield* buckit;
          const { account, ...asked } = input;
          if (account !== undefined) {
            yield* checkSpendable(client, account.accountId, purposeOf(account));
          }
          const receipt = yield* client.PayDebt(input, { commandId: requestId });
          yield* unlessReused(
            requestId,
            "PayDebt",
            { ...asked, ...accountAsked(asked.amount, account) },
            receipt,
          );
          const now = yield* debtAfter(client, asked.debtId, account?.accountId, receipt);
          const { covered } = receipt.reply;
          return { ...now, ...(covered === undefined ? {} : { covered }) };
        },
        inProcess,
        Effect.scoped,
      ),
      write_off_debt: Effect.fn(
        function* ({ requestId, ...input }) {
          const client = yield* buckit;
          const receipt = yield* client.WriteOffDebt(input, { commandId: requestId });
          return { debt: yield* debtAlone(client, input.debtId, receipt) };
        },
        inProcess,
        Effect.scoped,
      ),
      reverse_debt_entry: Effect.fn(
        function* ({ requestId, ...input }) {
          const client = yield* buckit;
          const reverse = Effect.fn(function* (through: { readonly accountEntryId?: EntryId }) {
            const asked = { ...input, ...through };
            const receipt = yield* client.ReverseDebtEntry(asked, { commandId: requestId });
            yield* unlessReused(requestId, "ReverseDebtEntry", asked, receipt);
            const { accountEntryId } = through;
            const accountId =
              accountEntryId === undefined ? undefined : accountIdOf(accountEntryId);
            const now = yield* debtAfter(client, debtIdOf(input.entryId), accountId, receipt);
            return { ...now, notTakenBack: receipt.reply.notTakenBack ?? 0 };
          });
          // Only the debt knows the entry's other side, and it answers with it.
          return yield* reverse({}).pipe(
            Effect.catchTag("AccountEntryDiffers", ({ accountEntryId }) =>
              reverse(accountEntryId === undefined ? {} : { accountEntryId }),
            ),
          );
        },
        inProcess,
        Effect.scoped,
      ),
      list_debts: Effect.fn(
        function* (input) {
          const client = yield* buckit;
          return { debts: yield* client.DebtList(input) };
        },
        inProcess,
        Effect.scoped,
      ),
      read_debt: Effect.fn(
        function* (input) {
          const client = yield* buckit;
          return yield* client.DebtDetails(input);
        },
        inProcess,
        Effect.scoped,
      ),
      distribute_money: Effect.fn(
        function* ({ requestId, earmarks, debts, ...input }) {
          const client = yield* buckit;
          const given = { earmarks: earmarks ?? [], debts: debts ?? [] };
          const isByPlanAlone = input.planId !== undefined && linesText(given) === "";
          const distribute = (lines: typeof given) =>
            client.DistributeMoney({ ...input, ...lines }, { commandId: requestId });
          // Only the plan knows its lines, and it answers with them.
          const receipt = yield* distribute(given).pipe(
            Effect.catchTag("PlanLinesDiffer", (differ) =>
              isByPlanAlone ? distribute(differ) : Effect.fail(differ),
            ),
          );
          const { accountId, recordMoneyIn, ...asked } = input;
          yield* unlessReused(
            requestId,
            "DistributeMoney",
            {
              ...asked,
              recordMoneyIn: String(recordMoneyIn),
              ...(input.planId === undefined ? { lines: linesText(given) } : {}),
            },
            receipt,
          );
          const { distributed } = receipt.reply;
          return {
            account: yield* accountAfter(client, accountId, receipt),
            ...(distributed === undefined ? {} : { distributed }),
          };
        },
        inProcess,
        Effect.scoped,
      ),
      reverse_distribution: Effect.fn(
        function* ({ requestId, ...asked }) {
          const client = yield* buckit;
          const reverse = (debtIds: ReadonlyArray<DebtId>) =>
            client.ReverseDistribution({ ...asked, debtIds }, { commandId: requestId });
          // Only the account knows which debts it paid on, and it answers with them.
          const receipt = yield* reverse([]).pipe(
            Effect.catchTag("DistributionDebtsDiffer", ({ debtIds }) => reverse(debtIds)),
          );
          yield* unlessReused(requestId, "ReverseDistribution", asked, receipt);
          const { earmarks } = receipt.reply;
          return {
            account: yield* accountAfter(client, accountIdOf(asked.entryId), receipt),
            ...(earmarks === undefined ? {} : { earmarks }),
          };
        },
        inProcess,
        Effect.scoped,
      ),
      create_distribution_plan: Effect.fn(
        function* ({ requestId, ...input }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const receipt = yield* client.CreateDistributionPlan(
            { ...input, ownerId: userId },
            { commandId: requestId },
          );
          const { planId, name, currency } = input;
          yield* unlessReused(
            requestId,
            "CreateDistributionPlan",
            { planId, ownerId: userId, name, currency, lines: linesText(input) },
            receipt,
          );
          return yield* planAfter(client, input.planId, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      rename_distribution_plan: Effect.fn(
        function* ({ requestId, planId, name }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const { name: currentName } = yield* ownPlan(client, planId);
          const receipt = yield* client.RenameDistributionPlan(
            { planId, ownerId: userId, currentName, name },
            { commandId: requestId },
          );
          yield* unlessReused(requestId, "RenameDistributionPlan", { name }, receipt);
          return yield* planAfter(client, planId, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      change_distribution_plan: Effect.fn(
        function* ({ requestId, ...input }) {
          const client = yield* buckit;
          const receipt = yield* client.ChangeDistributionPlan(input, { commandId: requestId });
          const asked = { planId: input.planId, lines: linesText(input) };
          yield* unlessReused(requestId, "ChangeDistributionPlan", asked, receipt);
          return yield* planAfter(client, input.planId, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      close_distribution_plan: Effect.fn(
        function* ({ requestId, planId }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const { name: currentName } = yield* ownPlan(client, planId);
          const receipt = yield* client.CloseDistributionPlan(
            { planId, ownerId: userId, currentName },
            { commandId: requestId },
          );
          yield* unlessReused(requestId, "CloseDistributionPlan", {}, receipt);
          return yield* planAfter(client, planId, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      list_distribution_plans: Effect.fn(
        function* (input) {
          const client = yield* buckit;
          return { plans: yield* client.DistributionPlanList(input) };
        },
        inProcess,
        Effect.scoped,
      ),
      invite_member: Effect.fn(
        function* ({ requestId, ...input }) {
          const client = yield* buckit;
          const receipt = yield* client.InviteMember(input, { commandId: requestId });
          const asked = { ...input, email: emailKey(input.email) };
          yield* unlessReused(requestId, "InviteMember", asked, receipt);
          return yield* sharedThingAfter(client, input, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      cancel_invitation: Effect.fn(
        function* ({ requestId, ...input }) {
          const client = yield* buckit;
          const receipt = yield* client.CancelInvitation(input, { commandId: requestId });
          const asked = { ...input, email: emailKey(input.email) };
          yield* unlessReused(requestId, "CancelInvitation", asked, receipt);
          return yield* sharedThingAfter(client, input, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      list_invitations: Effect.fn(
        function* () {
          const client = yield* buckit;
          return { invitations: yield* client.InvitationList({}) };
        },
        inProcess,
        Effect.scoped,
      ),
      answer_invitation: Effect.fn(
        function* ({ requestId, ...input }) {
          const client = yield* buckit;
          const receipt = yield* client.AnswerInvitation(input, { commandId: requestId });
          const asked = { ...input, accept: String(input.accept) };
          yield* unlessReused(requestId, "AnswerInvitation", asked, receipt);
          return yield* sharedThingAfter(client, input, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      remove_member: Effect.fn(
        function* ({ requestId, ...input }) {
          const client = yield* buckit;
          const receipt = yield* removeMember(client, requestId, input);
          return yield* sharedThingAfter(client, input, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      leave_shared: Effect.fn(
        function* ({ requestId, ...input }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const receipt = yield* removeMember(client, requestId, { ...input, memberId: userId });
          // Nothing is left to show, but a list waits until it can't be found any more.
          yield* client.AccountList({}, { atLeast: reached(receipt) });
          return { left: true as const };
        },
        inProcess,
        Effect.scoped,
      ),
      hand_over: Effect.fn(
        function* ({ requestId, newOwnerId, ...thing }) {
          const { userId: ownerId } = yield* SignIn;
          const client = yield* buckit;
          const { accountId, bucketId, goalId } = thing;
          if (Object.keys(sharedThingOf(thing)).length !== 1) return yield* new NotOneThing();
          const to = { ownerId, newOwnerId };
          const options = { commandId: requestId };
          if (accountId !== undefined) {
            const { name: currentName } = yield* usableAccount(client, accountId);
            const asked = { ...to, accountId, currentName };
            const receipt = yield* client.HandOverAccount(asked, options);
            yield* unlessReused(requestId, "HandOverAccount", { newOwnerId }, receipt);
            return yield* sharedThingAfter(client, thing, receipt);
          }
          if (bucketId !== undefined) {
            const { name: currentName } = yield* usableBucket(client, bucketId);
            const asked = { ...to, bucketId, currentName };
            const receipt = yield* client.HandOverBucket(asked, options);
            yield* unlessReused(requestId, "HandOverBucket", { newOwnerId }, receipt);
            return yield* sharedThingAfter(client, thing, receipt);
          }
          if (goalId === undefined) return yield* new NotOneThing();
          const { name: currentName } = yield* usableGoal(client, goalId);
          const asked = { ...to, goalId, currentName };
          const receipt = yield* client.HandOverGoal(asked, options);
          yield* unlessReused(requestId, "HandOverGoal", { newOwnerId }, receipt);
          return yield* sharedThingAfter(client, thing, receipt);
        },
        inProcess,
        Effect.scoped,
      ),
      list_entries: Effect.fn(
        function* ({ account, ...page }) {
          const client = yield* buckit;
          return yield* client.EntryList({ account }, pageOf(page));
        },
        inProcess,
        Effect.scoped,
      ),
      read_activity_log: Effect.fn(
        function* (page) {
          const client = yield* buckit;
          return yield* client.ActivityLog({}, pageOf(page));
        },
        inProcess,
        Effect.scoped,
      ),
      rename_account: Effect.fn(
        function* ({ requestId, accountId, name }) {
          const { userId } = yield* SignIn;
          const client = yield* buckit;
          const { name: currentName } = yield* usableAccount(client, accountId);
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
          const { name: currentName } = yield* usableAccount(client, accountId);
          const receipt = yield* client.CloseAccount(
            { accountId, ownerId: userId, currentName },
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
  instructions: guide,
  path: "/mcp",
  protocols: [McpProtocol.v2026_07_28],
  registrations: McpServer.toolkit(
    tools satisfies { readonly tools: Readonly<Record<ToolName, unknown>> },
  ).pipe(Layer.provide(ToolsLive)),
}).pipe(Layer.provide(AgentRequired));
