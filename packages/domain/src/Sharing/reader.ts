import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { Account } from "../Account/Account.aggregate.ts";
import type { AccountId } from "../Account/Account.id.ts";
import { AccountSummary, type AccountSummaryState } from "../Account/AccountSummary.view.ts";
import { OwnedAccounts } from "../Account/OwnedAccounts.view.ts";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
import { BucketSummary, type BucketSummaryState } from "../Bucket/BucketSummary.view.ts";
import { OwnedBuckets } from "../Bucket/OwnedBuckets.view.ts";
import { Goal } from "../Goal/Goal.aggregate.ts";
import { GoalSummary, type GoalSummaryState } from "../Goal/GoalSummary.view.ts";
import { OwnedGoals } from "../Goal/OwnedGoals.view.ts";
import { byName } from "../Name.ts";
import { People, type Person } from "../People.ts";
import type { UserId } from "../User.id.ts";
import { type HasMembers, isOn, isShared, usersOf } from "./members.ts";
import { Memberships, membershipsIn } from "./Memberships.view.ts";

/** The views that tell what a user can use, for a query that follows a write. */
export const usableViews = [
  Memberships,
  AccountSummary,
  OwnedAccounts,
  BucketSummary,
  OwnedBuckets,
  GoalSummary,
  OwnedGoals,
] as const;

type AnAccount = typeof AccountSummaryState.Type;
type ABucket = typeof BucketSummaryState.Type;
type AGoal = typeof GoalSummaryState.Type;
type Knowns = ReadonlyArray<typeof Person.Type>;

/** What a user can use, each in alphabetical order, whether it is closed or not. */
export interface Usable {
  readonly accounts: ReadonlyArray<AnAccount>;
  readonly buckets: ReadonlyArray<ABucket>;
  readonly goals: ReadonlyArray<AGoal>;
  /**
   * Accounts that the user isn't on, where a shared bucket or goal holds money. They count in its
   * totals, but nothing else about them may be shown.
   */
  readonly elsewhere: ReadonlyArray<AnAccount>;
  /** Who the people are that the user shares something with. */
  readonly people: Knowns;
}

const concurrency = { concurrency: 10 };

/** Reads what users can use: what they own, and what they are a member of. */
export const reader = Effect.gen(function* () {
  const memberships = yield* Memberships;
  const accountSummary = yield* AccountSummary;
  const ownedAccounts = yield* OwnedAccounts;
  const bucketSummary = yield* BucketSummary;
  const ownedBuckets = yield* OwnedBuckets;
  const goalSummary = yield* GoalSummary;
  const ownedGoals = yield* OwnedGoals;
  const { named } = yield* People;

  const accountWith = (accountId: AccountId) =>
    accountSummary
      .get(Account.ref(accountId))
      .pipe(Effect.orDie, Effect.map(Option.getOrElse((): AnAccount | null => null)));
  const bucketWith = (bucketId: ABucket["bucketId"]) =>
    bucketSummary
      .get(Bucket.ref(bucketId))
      .pipe(Effect.orDie, Effect.map(Option.getOrElse((): ABucket | null => null)));
  const goalWith = (goalId: AGoal["goalId"]) =>
    goalSummary
      .get(Goal.ref(goalId))
      .pipe(Effect.orDie, Effect.map(Option.getOrElse((): AGoal | null => null)));

  const membershipsOf = (userId: UserId) =>
    memberships.get(userId).pipe(
      Effect.orDie,
      Effect.map((known) => membershipsIn(Option.getOrElse(known, () => []))),
    );

  const listed = <Thing extends HasMembers & { readonly name: string }>(
    userId: UserId,
    own: ReadonlyArray<Thing>,
    shared: ReadonlyArray<Thing | null>,
  ) =>
    [
      ...own,
      ...shared.flatMap((thing) => (thing !== null && isOn(thing, userId) ? [thing] : [])),
    ].sort(byName);

  type Known = ReturnType<typeof membershipsIn>;

  const accountsIn = Effect.fn(function* (userId: UserId, { accountIds, isKnown }: Known) {
    const [owned, shared] = yield* Effect.all(
      [
        ownedAccounts.get(userId).pipe(Effect.orDie),
        Effect.forEach(accountIds, accountWith, concurrency),
      ],
      concurrency,
    );
    return listed(
      userId,
      Object.values(Option.getOrElse(owned, () => ({}))).filter(
        ({ accountId }) => !isKnown({ accountId }),
      ),
      shared,
    );
  });

  const purposesIn = Effect.fn(function* (userId: UserId, { bucketIds, goalIds, isKnown }: Known) {
    const [buckets, goals, sharedBuckets, sharedGoals] = yield* Effect.all(
      [
        ownedBuckets.get(userId).pipe(Effect.orDie),
        ownedGoals.get(userId).pipe(Effect.orDie),
        Effect.forEach(bucketIds, bucketWith, concurrency),
        Effect.forEach(goalIds, goalWith, concurrency),
      ],
      concurrency,
    );
    return {
      buckets: listed(
        userId,
        Object.values(Option.getOrElse(buckets, () => ({}))).filter(
          ({ bucketId }) => !isKnown({ bucketId }),
        ),
        sharedBuckets,
      ),
      goals: listed(
        userId,
        Object.values(Option.getOrElse(goals, () => ({}))).filter(
          ({ goalId }) => !isKnown({ goalId }),
        ),
        sharedGoals,
      ),
    };
  });

  const accountsOf = (userId: UserId) =>
    Effect.flatMap(membershipsOf(userId), (known) => accountsIn(userId, known));
  const purposesOf = (userId: UserId) =>
    Effect.flatMap(membershipsOf(userId), (known) => purposesIn(userId, known));

  const everythingOf = Effect.fn(function* (userId: UserId) {
    const known = yield* membershipsOf(userId);
    const [accounts, { buckets, goals }] = yield* Effect.all(
      [accountsIn(userId, known), purposesIn(userId, known)],
      concurrency,
    );
    const reached = new Set<AccountId>(accounts.map(({ accountId }) => accountId));
    const others = new Set<AccountId>(
      [...buckets, ...goals]
        .flatMap((purpose) => purpose.accounts)
        .filter((accountId) => !reached.has(accountId)),
    );
    const elsewhere = (yield* Effect.forEach([...others], accountWith, concurrency)).flatMap(
      (account) => account ?? [],
    );
    const shared = [...accounts, ...buckets, ...goals].filter(isShared);
    const userIds = new Set<UserId>([
      ...shared.flatMap(usersOf),
      ...(shared.length === 0
        ? []
        : [...accounts, ...elsewhere].flatMap(({ others = [] }) =>
            others.map((part) => part.userId),
          )),
    ]);
    const people = userIds.size === 0 ? [] : yield* named([...userIds]);
    return { accounts, buckets, goals, elsewhere, people } satisfies Usable;
  });

  return { accountsOf, purposesOf, everythingOf, accountWith, bucketWith, goalWith, named };
});
