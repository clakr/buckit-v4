import * as Domain from "@alchemy.run/domain";
import { expect, it } from "@effect/vitest";
import * as Arbitrary from "effect/Arbitrary";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { MinimumLogLevel } from "effect/References";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import { type EntryId } from "../src/Account/Entry.id.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { BuckitApi } from "../src/BuckitApi.api.ts";
import { CurrentAgent } from "../src/CurrentAgent.context.ts";
import { CurrentUser } from "../src/CurrentUser.context.ts";
import { PurposeAccessLive } from "../src/PurposeAccess.middleware.ts";
import { Session } from "../src/Session.middleware.ts";
import type { UserId } from "../src/User.id.ts";
import { UserEmailLive } from "../src/UserEmail.middleware.ts";
import { UserTimeZoneLive } from "../src/UserTimeZone.middleware.ts";
import { FakePeople } from "./FakePeople.ts";
import {
  agent,
  ana,
  ben,
  carla,
  cash,
  firstDebt,
  handlers,
  savings,
  tithes,
  trip,
} from "./fixtures.ts";
import { bensBucket, bensEmail } from "./sharing.ts";

// Ana and Ben do random things with the same two accounts. A few plain sums, written apart from the
// domain model, say what each account should then hold and whose part it is. Buckit has to agree
// after every step, and to refuse exactly what the sums say can't be done.

const accounts = [savings.id, cash.id] as const;
/** Who is on each bucket. Both are on both accounts, which Ana owns. */
const buckets = [
  { bucketId: tithes.id, on: [ana, ben] },
  { bucketId: trip.id, on: [ana] },
  { bucketId: bensBucket.id, on: [ben] },
] as const;

const Step = Schema.Struct({
  does: Schema.Literals([
    "moneyIn",
    "moneyOut",
    "moneyOutForBucket",
    "earmark",
    "release",
    "move",
    "transfer",
    "transferEarmark",
    "distribute",
    "distributeNewMoney",
    "reconcile",
    "reverse",
    "reverseLatest",
  ]),
  by: Schema.Literals(["ana", "ben"]),
  account: Schema.Literals([0, 1]),
  bucket: Schema.Literals([0, 1, 2]),
  otherBucket: Schema.Literals([0, 1, 2]),
  /** Small, so that they often meet exactly and often ask for too much. */
  amount: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 12 })),
  /** For a release or a move, whether it is of what the other person set aside. */
  ofTheOther: Schema.Boolean,
  /** Which earlier entry to reverse. */
  entry: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 30 })),
});
type Step = typeof Step.Type;
type Place = Step["account"];
type Person = Step["by"];

interface Holdings {
  readonly balances: readonly [number, number];
  /** What each person set aside, by account, bucket and person. */
  readonly parts: ReadonlyMap<string, number>;
}

interface PastEntry {
  readonly by: Person;
  /** What it changed, to take away again when it is reversed. */
  readonly changed: Holdings;
  readonly ids: ReadonlyArray<EntryId>;
  readonly kind: "entry" | "distribution" | "final";
  reversed: boolean;
}

const userOf = { ana, ben } as const;
const otherThan = { ana: "ben", ben: "ana" } as const;
const isOn = (bucket: number, by: Person) =>
  buckets[bucket]?.on.some((userId) => userId === userOf[by]) ?? false;

const keyOf = (account: number, bucket: number, by: Person) => `${account}/${bucket}/${by}`;
const nothing: Holdings = { balances: [0, 0], parts: new Map() };

const balanceBy = (account: Place, amount: number): Holdings["balances"] =>
  account === 0 ? [amount, 0] : [0, amount];

const sum = (one: Holdings, other: Holdings): Holdings => {
  const parts = new Map(one.parts);
  for (const [key, change] of other.parts) {
    const left = (parts.get(key) ?? 0) + change;
    if (left === 0) parts.delete(key);
    else parts.set(key, left);
  }
  return {
    balances: [one.balances[0] + other.balances[0], one.balances[1] + other.balances[1]],
    parts,
  };
};

const partIn = (now: Holdings, account: number, bucket: number, by: Person) =>
  now.parts.get(keyOf(account, bucket, by)) ?? 0;

const unallocatedIn = (now: Holdings, account: Place) =>
  [...now.parts].reduce(
    (left, [key, amount]) => (key.startsWith(`${account}/`) ? left - amount : left),
    now.balances[account],
  );

/** What a step changes, or undefined when it has to be refused. */
const changeBy = (
  now: Holdings,
  { does, by, account, bucket, otherBucket, amount, ofTheOther }: Step,
): Holdings | undefined => {
  const own = partIn(now, account, bucket, by);
  const others = partIn(now, account, bucket, otherThan[by]);
  const unallocated = unallocatedIn(now, account);
  const hasBalance = amount <= now.balances[account];
  /** Takes the person's own part first, and only then the other's. */
  const taking = (taken: number): ReadonlyArray<readonly [string, number]> => [
    [keyOf(account, bucket, by), 0 - Math.min(own, taken)],
    [keyOf(account, bucket, otherThan[by]), 0 - Math.max(taken - own, 0)],
  ];
  const whose = ofTheOther ? otherThan[by] : by;
  const canTakeBack =
    (whose === by || by === "ana") && amount <= partIn(now, account, bucket, whose);
  switch (does) {
    case "moneyIn":
      return { ...nothing, balances: balanceBy(account, amount) };
    case "reconcile":
      return { ...nothing, balances: balanceBy(account, amount - now.balances[account]) };
    case "moneyOut":
      return hasBalance ? { ...nothing, balances: balanceBy(account, 0 - amount) } : undefined;
    case "moneyOutForBucket": {
      const usable = isOn(bucket, by) ? own + others : own;
      return hasBalance
        ? {
            balances: balanceBy(account, 0 - amount),
            parts: new Map(taking(Math.min(amount, usable))),
          }
        : undefined;
    }
    case "earmark":
      return isOn(bucket, by) && amount <= unallocated
        ? { ...nothing, parts: new Map([[keyOf(account, bucket, by), amount]]) }
        : undefined;
    case "release":
      return canTakeBack
        ? { ...nothing, parts: new Map([[keyOf(account, bucket, whose), 0 - amount]]) }
        : undefined;
    case "move":
      return canTakeBack && bucket !== otherBucket && isOn(otherBucket, by)
        ? {
            ...nothing,
            parts: new Map([
              [keyOf(account, bucket, whose), 0 - amount],
              [keyOf(account, otherBucket, by), amount],
            ]),
          }
        : undefined;
    case "transfer":
    case "transferEarmark": {
      if (!hasBalance) return undefined;
      const balances: Holdings["balances"] =
        account === 0 ? [0 - amount, amount] : [amount, 0 - amount];
      if (does === "transfer") return { ...nothing, balances };
      const movable = by === "ana" ? own + others : own;
      return isOn(bucket, by) && amount <= movable
        ? {
            balances,
            parts: new Map([...taking(amount), [keyOf(1 - account, bucket, by), amount]]),
          }
        : undefined;
    }
    case "distribute":
    case "distributeNewMoney": {
      const arrived = does === "distributeNewMoney" ? amount + distributedToo : 0;
      return bucket !== otherBucket &&
        isOn(bucket, by) &&
        isOn(otherBucket, by) &&
        amount + distributedToo <= unallocated + arrived
        ? {
            balances: balanceBy(account, arrived),
            parts: new Map([
              [keyOf(account, bucket, by), amount],
              [keyOf(account, otherBucket, by), distributedToo],
            ]),
          }
        : undefined;
    }
    case "reverse":
    case "reverseLatest":
      return undefined;
  }
};

/** What a distribution sets aside for its second bucket. */
const distributedToo = 2;

/** What reversing an entry changes: all of it, except that nobody's part goes below nothing. */
const reversalOf = (now: Holdings, { changed }: PastEntry): Holdings => ({
  balances: [0 - changed.balances[0], 0 - changed.balances[1]],
  parts: new Map(
    [...changed.parts].map(([key, change]) => [
      key,
      Math.max(0 - change, 0 - (now.parts.get(key) ?? 0)),
    ]),
  ),
});

const clientOf = (userId: UserId) =>
  BuckitApi.clientInProcess.pipe(
    Effect.provideService(Session, (effect) =>
      effect.pipe(
        Effect.provideService(CurrentUser, userId),
        Effect.provideService(CurrentAgent, agent),
      ),
    ),
    Effect.provideService(Domain.DefaultConsistency, "strong"),
  );
type Client = Effect.Success<ReturnType<typeof clientOf>>;
/** What a write answers, for a read to wait for. */
type Written = Pick<
  Effect.Success<ReturnType<Client["RecordMoneyIn"]>>,
  "stream" | "version" | "commits"
>;

const world = Layer.mergeAll(UserTimeZoneLive, UserEmailLive, PurposeAccessLive).pipe(
  Layer.provideMerge(Buckit.layer(handlers)),
  Layer.provideMerge(Layer.mergeAll(Domain.InMemory, FakePeople)),
);

/** Makes a read wait until it includes a write. */
const after = (written: Written | undefined) =>
  written === undefined
    ? {}
    : { atLeast: written.commits.map(({ stream, version }) => ({ stream, version })) };

const date = "2026-01-15";
const opening = 60;

const setUp = Effect.fn(function* (anas: Client, bens: Client) {
  for (const accountId of accounts) {
    yield* anas.OpenAccount({
      accountId,
      ownerId: ana,
      name: accountId,
      currency: "PHP",
      openingBalance: opening,
      date,
    });
    yield* anas.InviteMember({ accountId, email: bensEmail });
    yield* bens.AnswerInvitation({ accountId, accept: true });
  }
  for (const { bucketId, on } of buckets) {
    const [ownerId] = on;
    const owner = ownerId === ana ? anas : bens;
    yield* owner.CreateBucket({ bucketId, ownerId, name: bucketId });
  }
  yield* anas.InviteMember({ bucketId: tithes.id, email: bensEmail });
  yield* bens.AnswerInvitation({ bucketId: tithes.id, accept: true });
});

/** What an account shows a person, in the form of the sums. */
const shownTo = Effect.fn(function* (client: Client, written?: Written) {
  const shown = [];
  for (const account of accounts)
    shown.push(yield* client.AccountDetails({ account }, after(written)));
  return shown.map(({ balance, unallocated, earmarks }) => ({
    balance,
    unallocated,
    held: earmarks.map(({ amount }) => amount).toSorted((a, b) => a - b),
    parts: earmarks
      .flatMap(({ bucketId, setAsideBy = [] }) =>
        setAsideBy.map(({ userId, amount }) => `${bucketId} ${userId} ${amount}`),
      )
      .toSorted(),
  }));
});

const expectedOf = (now: Holdings) =>
  ([0, 1] as const).map((account) => {
    const people = ["ana", "ben"] as const;
    const each = buckets.map(({ bucketId }, bucket) =>
      people.map((by) => ({ bucketId, by, amount: partIn(now, account, bucket, by) })),
    );
    return {
      balance: now.balances[account],
      unallocated: unallocatedIn(now, account),
      held: each
        .map((parts) => parts.reduce((all, { amount }) => all + amount, 0))
        .filter((amount) => amount !== 0)
        .toSorted((a, b) => a - b),
      parts: each
        .flat()
        .filter(({ amount }) => amount !== 0)
        .map(({ bucketId, by, amount }) => `${bucketId} ${userOf[by]} ${amount}`)
        .toSorted(),
    };
  });

const send = (
  client: Client,
  step: Step,
  past: PastEntry | undefined,
): Effect.Effect<Written, { readonly _tag: string }> => {
  const accountId = accounts[step.account];
  const toAccountId = accounts[step.account === 0 ? 1 : 0];
  const { bucketId } = buckets[step.bucket];
  const other = buckets[step.otherBucket].bucketId;
  const { amount } = step;
  const entry = { accountId, amount, date };
  const setAsideBy = userOf[step.ofTheOther ? otherThan[step.by] : step.by];
  switch (step.does) {
    case "moneyIn":
      return client.RecordMoneyIn(entry);
    case "moneyOut":
      return client.RecordMoneyOut(entry);
    case "moneyOutForBucket":
      return client.RecordMoneyOut({ ...entry, bucketId });
    case "earmark":
      return client.EarmarkMoney({ ...entry, bucketId });
    case "release":
      return client.ReleaseEarmark({ ...entry, bucketId, setAsideBy });
    case "move":
      return client.MoveEarmark({
        ...entry,
        fromBucketId: bucketId,
        toBucketId: other,
        setAsideBy,
      });
    case "transfer":
      return client.TransferMoney({ fromAccountId: accountId, toAccountId, amount, date });
    case "transferEarmark":
      return client.TransferMoney({
        fromAccountId: accountId,
        toAccountId,
        amount,
        date,
        bucketId,
      });
    case "distribute":
    case "distributeNewMoney":
      return client.DistributeMoney({
        ...entry,
        amount: amount + distributedToo,
        recordMoneyIn: step.does === "distributeNewMoney",
        earmarks: [
          { bucketId, amount },
          { bucketId: other, amount: distributedToo },
        ],
        debts: [],
      });
    case "reconcile":
      return client.ReconcileAccount({
        accountId,
        balance: amount,
        date: new Date().toISOString().slice(0, 10),
      });
    case "reverse":
    case "reverseLatest": {
      const [entryId, otherEntryId] = past?.ids ?? [];
      if (past === undefined || entryId === undefined) return Effect.die("Nothing to reverse");
      if (otherEntryId !== undefined) return client.ReverseTransfer({ entryId, otherEntryId });
      return past.kind === "distribution"
        ? client.ReverseDistribution({ entryId, debtIds: [] })
        : client.ReverseEntry({ entryId });
    }
  }
};

/** Whether buckit refused it, and not that the request itself failed. */
const isRefusal = ({ _tag }: { readonly _tag: string }) =>
  _tag !== "RpcClientError" && _tag !== "ConsistencyTimeout" && _tag !== "CommandIdReused";

const isReversal = ({ does }: Step) => does === "reverse" || does === "reverseLatest";

/** A step as a line of a failure. */
const described = (
  { does, by, account, bucket, otherBucket, amount, ofTheOther }: Step,
  past?: number,
) =>
  past === undefined
    ? `${by}: ${does} ${amount} in account ${account}, bucket ${bucket}, other bucket ${otherBucket}${ofTheOther ? ", of the other's" : ""}`
    : `${by}: reverse entry ${past}`;

const setAside = { does: "earmark", otherBucket: 0, ofTheOther: false, entry: 0 } as const;

/** Every sequence starts with money set aside, so that there is something to release and move. */
const beginning: ReadonlyArray<Step> = [
  { ...setAside, by: "ana", account: 0, bucket: 0, amount: 12 },
  { ...setAside, by: "ben", account: 0, bucket: 0, amount: 9 },
  { ...setAside, by: "ana", account: 0, bucket: 1, amount: 7 },
  { ...setAside, by: "ben", account: 1, bucket: 2, amount: 8 },
  { ...setAside, by: "ben", account: 1, bucket: 0, amount: 5 },
];

const agrees = Effect.fn(function* (steps: ReadonlyArray<Step>) {
  const anas = yield* clientOf(ana);
  const bens = yield* clientOf(ben);
  const clients = { ana: anas, ben: bens };
  yield* setUp(anas, bens);

  const seen = new Set<string>();
  /** The entries that a write added, which the lists have to be up to date with. */
  const newEntries = Effect.fn(function* (written?: Written) {
    const found = [];
    for (const account of accounts) {
      const { entries } = yield* anas.EntryList({ account }, { take: 200, ...after(written) });
      found.push(...entries.filter(({ entryId }) => !seen.has(entryId)).toReversed());
    }
    for (const { entryId } of found) seen.add(entryId);
    return found;
  });
  yield* newEntries();

  let now: Holdings = { balances: [opening, opening], parts: new Map() };
  const entries: Array<PastEntry> = [];
  const history: Array<string> = [];
  for (const step of steps) {
    const past = isReversal(step)
      ? entries.at(step.does === "reverse" ? step.entry % Math.max(entries.length, 1) : -1)
      : undefined;
    if (isReversal(step) && past === undefined) continue;
    history.push(described(step, past === undefined ? undefined : entries.indexOf(past)));
    const soFar = `After:\n${history.join("\n")}\n`;
    const canReverse =
      past !== undefined &&
      !past.reversed &&
      past.kind !== "final" &&
      (step.by === "ana" || step.by === past.by);
    const reversal = canReverse ? reversalOf(now, past) : undefined;
    const changed = isReversal(step) ? reversal : changeBy(now, step);

    const sent = yield* Effect.result(send(clients[step.by], step, past));
    if (Result.isFailure(sent) && !isRefusal(sent.failure)) return yield* Effect.die(sent.failure);
    expect(Result.isSuccess(sent) ? "done" : "refused", soFar).toBe(
      changed === undefined ? "refused" : "done",
    );

    const written = Result.getOrUndefined(sent);
    const recorded = yield* newEntries(written);
    if (changed === undefined) {
      expect(recorded, soFar).toEqual([]);
    } else {
      now = sum(now, changed);
      if (past !== undefined) past.reversed = true;
      const common = { by: step.by, reversed: false };
      const ids = recorded.map(({ entryId }) => entryId);
      if (step.does === "distributeNewMoney") {
        // The money that arrived is an entry of its own, which stays when the distribution is reversed.
        const parted = [
          { kind: "entry", changed: { ...changed, parts: new Map() }, ids: ids.slice(0, 1) },
          { kind: "distribution", changed: { ...changed, balances: [0, 0] }, ids: ids.slice(1) },
        ] as const;
        entries.push(...parted.map((one) => ({ ...common, ...one })));
      } else {
        const isDistribution = step.does === "distribute";
        const kind =
          past?.kind === "distribution" ? "final" : isDistribution ? "distribution" : "entry";
        entries.push({ ...common, kind, changed, ids });
      }
    }
    const expected = expectedOf(now);
    expect(yield* shownTo(anas, written), `${soFar}Ana sees:`).toEqual(expected);
    expect(yield* shownTo(bens, written), `${soFar}Ben sees:`).toEqual(expected);
  }
});

it.live.prop(
  "whatever two people do with shared accounts, the sums are right",
  { steps: Arbitrary.array(Arbitrary.schema(Step), { minLength: 12, maxLength: 40 }) },
  ({ steps }) =>
    agrees([...beginning, ...steps]).pipe(
      Effect.scoped,
      Effect.provide(world),
      Effect.provideService(MinimumLogLevel, "Warn"),
    ),
  { timeout: 120_000, arbitrary: { runs: 100, concurrency: 10, size: 100, maxShrinks: 200 } },
);

it.live("nobody spends what others set aside for a bucket they aren't on", () =>
  Effect.gen(function* () {
    const anas = yield* clientOf(ana);
    const bens = yield* clientOf(ben);
    yield* setUp(anas, bens);
    const [accountId] = accounts;
    const entry = { accountId, bucketId: trip.id, date };
    yield* anas.EarmarkMoney({ ...entry, amount: 20 });
    yield* bens.CreateContact({ contactId: carla.id, ownerId: ben, name: "Carla" });

    const { reply } = yield* bens.RecordMoneyOut({ ...entry, amount: 5 });
    expect(reply).toEqual({ fromBucket: 0, fromUnallocated: 5 });
    const lent = yield* bens.StartDebt({
      debtId: firstDebt.id,
      contactId: carla.id,
      direction: "owedToUser",
      amount: 5,
      currency: "PHP",
      account: { accountId, bucketId: trip.id },
      date,
    });
    expect(lent.reply.covered).toEqual({ fromBucket: 0, fromUnallocated: 5 });
  }).pipe(Effect.scoped, Effect.provide(world), Effect.provideService(MinimumLogLevel, "Warn")),
);
