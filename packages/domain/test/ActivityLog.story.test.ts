import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountNameClaimed } from "../src/Account/AccountNameClaimed.event.ts";
import { AccountNameFreed } from "../src/Account/AccountNameFreed.event.ts";
import { AccountClosed } from "../src/Account/CloseAccount.command.ts";
import { MoneyEarmarked } from "../src/Account/EarmarkMoney.command.ts";
import { EarmarkReleased } from "../src/Account/EarmarkReleased.event.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { EarmarkMoved } from "../src/Account/MoveEarmark.command.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyInRecorded, RecordMoneyIn } from "../src/Account/RecordMoneyIn.command.ts";
import { AccountRenamed } from "../src/Account/RenameAccount.command.ts";
import { EntryReversed } from "../src/Account/ReverseEntry.command.ts";
import { TransferReceived, TransferSent } from "../src/Account/TransferMoney.command.ts";
import { ActivityLog } from "../src/Activity/ActivityLog.query.ts";
import { BucketClosedInAccount } from "../src/Bucket/BucketClosedInAccount.event.ts";
import { BucketClosed } from "../src/Bucket/CloseBucket.command.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { BucketRenamed } from "../src/Bucket/RenameBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { Currency } from "../src/Currency.ts";
import { GoalAbandoned } from "../src/Goal/AbandonGoal.command.ts";
import { GoalAchieved } from "../src/Goal/AchieveGoal.command.ts";
import { GoalChanged } from "../src/Goal/ChangeGoal.command.ts";
import { GoalCreated } from "../src/Goal/CreateGoal.command.ts";
import { GoalAbandonedInAccount } from "../src/Goal/GoalAbandonedInAccount.event.ts";
import { GoalRenamed } from "../src/Goal/RenameGoal.command.ts";
import { InvalidCursor } from "../src/InvalidCursor.rejection.ts";
import { HomeCurrencySet } from "../src/Settings/HomeCurrencySet.event.ts";
import { HomeCurrenciesSet } from "../src/Settings/SetHomeCurrencies.command.ts";
import { TimeZoneSet } from "../src/Settings/SetTimeZone.command.ts";
import { Settings } from "../src/Settings/Settings.aggregate.ts";
import {
  agent,
  ana,
  as,
  ben,
  cash,
  created,
  createdGoal,
  given,
  givenBucket,
  givenGoal,
  goalUsedIn,
  handlers,
  house,
  laptop,
  nameOf,
  noTimeZone,
  opened,
  openedDollars,
  savings,
  throughAgent,
  tithes,
  trip,
  usedIn,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const by = { userId: ana, agentId: agent };
const inSavings = (place: number) => EntryId.make(`${savings.id}:${place}`);
const inCash = (place: number) => EntryId.make(`${cash.id}:${place}`);
const php = { currency: Currency.make("PHP"), decimals: 2 };
const usd = { currency: Currency.make("USD"), decimals: 2 };
const qar = { currency: Currency.make("QAR"), decimals: 2 };
const savingsNow = { accountId: savings.id, name: "BPI Savings", ...php };
const dollarsNow = { accountId: cash.id, name: "Dollars", ...usd };
const tithesNow = { bucketId: tithes.id, name: "Tithes" };
const tripNow = { bucketId: trip.id, name: "Trip" };
const day = (number: number) => Story.clock(`2026-01-0${number}T08:00:00Z`);
const recordedOn = (number: number) => `2026-01-0${number}T08:00:00.000Z`;

it.effect("the log holds every kind of change, the one recorded last first", () =>
  story(
    day(1),
    Story.given(Settings.ref(ana), new TimeZoneSet({ ...by, timeZone: "Asia/Qatar" })),
    day(2),
    ...given(savings, new AccountOpened(opened)),
    day(3),
    ...givenBucket(tithes, new BucketCreated(created)),
    day(4),
    Story.given(
      savings,
      new MoneyInRecorded({ ...by, amount: 50_000, balanceAfter: 200_050, date: "2025-12-31" }),
    ),
    day(5),
    Story.given(tithes, new BucketClosed({ ...by, ownerId: ana })),
    day(6),
    Story.given(savings, new AccountClosed(by)),
    as(ana),
    Story.query(ActivityLog, {}, ({ entries }) => {
      expect(entries).toEqual([
        { ...by, kind: "accountClosed", account: savingsNow, recordedAt: recordedOn(6) },
        { ...by, kind: "bucketClosed", bucket: tithesNow, recordedAt: recordedOn(5) },
        {
          ...by,
          kind: "moneyIn",
          entryId: inSavings(2),
          account: savingsNow,
          amount: 50_000,
          date: "2025-12-31",
          recordedAt: recordedOn(4),
        },
        { ...by, kind: "bucketCreated", bucket: tithesNow, recordedAt: recordedOn(3) },
        {
          ...by,
          kind: "openingBalance",
          entryId: inSavings(1),
          account: savingsNow,
          amount: 150_050,
          date: "2025-12-31",
          recordedAt: recordedOn(2),
        },
        {
          ...by,
          kind: "timeZoneSet",
          timeZone: { before: null, after: "Asia/Qatar" },
          recordedAt: recordedOn(1),
        },
      ]);
    }),
  ),
);

it.effect(
  "a rename shows the name before and after it, and everything else the name it has now",
  () =>
    story(
      day(1),
      ...givenBucket(tithes, new BucketCreated({ ...created, name: "Church" })),
      day(2),
      ...given(savings, new AccountOpened(opened)),
      day(3),
      Story.given(savings, new AccountRenamed({ ...by, name: "Main" })),
      day(4),
      Story.given(tithes, new BucketRenamed({ ...by, ownerId: ana, name: "Tithes" })),
      day(5),
      Story.given(savings, new AccountRenamed({ ...by, name: "BPI Savings" })),
      as(ana),
      Story.query(ActivityLog, {}, ({ entries }) => {
        expect(entries.map(({ kind, name }) => [kind, name])).toEqual([
          ["accountRenamed", { before: "Main", after: "BPI Savings" }],
          ["bucketRenamed", { before: "Church", after: "Tithes" }],
          ["accountRenamed", { before: "BPI Savings", after: "Main" }],
          ["openingBalance", undefined],
          ["bucketCreated", undefined],
        ]);
        expect(entries.map(({ account, bucket }) => account ?? bucket)).toEqual([
          savingsNow,
          tithesNow,
          savingsNow,
          savingsNow,
          tithesNow,
        ]);
      }),
    ),
);

it.effect(
  "a settings change shows what it replaced, also from when there was one home currency",
  () =>
    story(
      day(1),
      Story.given(Settings.ref(ana), new HomeCurrencySet({ ...by, ...qar })),
      day(2),
      Story.given(Settings.ref(ana), new TimeZoneSet({ ...by, timeZone: "Asia/Qatar" })),
      day(3),
      Story.given(Settings.ref(ana), new HomeCurrenciesSet({ ...by, homeCurrencies: [qar, php] })),
      day(4),
      Story.given(Settings.ref(ana), new TimeZoneSet({ ...by, timeZone: "Asia/Manila" })),
      day(5),
      Story.given(Settings.ref(ana), new HomeCurrenciesSet({ ...by, homeCurrencies: [] })),
      as(ana),
      Story.query(ActivityLog, {}, [
        {
          kind: "homeCurrenciesSet",
          homeCurrencies: { before: [qar.currency, php.currency], after: [] },
        },
        { kind: "timeZoneSet", timeZone: { before: "Asia/Qatar", after: "Asia/Manila" } },
        {
          kind: "homeCurrenciesSet",
          homeCurrencies: { before: [qar.currency], after: [qar.currency, php.currency] },
        },
        { kind: "timeZoneSet", timeZone: { before: null, after: "Asia/Qatar" } },
        { kind: "homeCurrenciesSet", homeCurrencies: { before: [], after: [qar.currency] } },
      ]),
    ),
);

it.effect("a transfer shows as two entries, each naming the account on its other side", () =>
  story(
    day(1),
    ...given(savings, new AccountOpened(opened)),
    ...given(cash, new AccountOpened(openedDollars)),
    day(2),
    Story.given(
      savings,
      new TransferSent({
        ...by,
        amount: 56_000,
        balanceAfter: 94_050,
        otherSide: { accountId: cash.id, entryId: inCash(2), amount: 1_000 },
        date: "2026-01-02",
      }),
    ),
    day(3),
    Story.given(
      cash,
      new TransferReceived({
        ...by,
        amount: 1_000,
        balanceAfter: 11_000,
        otherSide: { accountId: savings.id, entryId: inSavings(2), amount: 56_000 },
        date: "2026-01-02",
      }),
    ),
    as(ana),
    Story.query(
      ActivityLog,
      {},
      [
        {
          kind: "transferIn",
          entryId: inCash(2),
          account: dollarsNow,
          amount: 1_000,
          otherSide: { ...savingsNow, entryId: inSavings(2), amount: 56_000 },
        },
        {
          kind: "transferOut",
          entryId: inSavings(2),
          account: savingsNow,
          amount: 56_000,
          otherSide: { ...dollarsNow, entryId: inCash(2), amount: 1_000 },
        },
      ],
      { take: 2 },
    ),
  ),
);

it.effect("an entry that changed buckets names them, and a reversal the entry it cancels", () =>
  story(
    day(1),
    ...given(savings, new AccountOpened(opened)),
    ...givenBucket(tithes, new BucketCreated(created)),
    ...givenBucket(trip, new BucketCreated({ ...created, name: "Trip" })),
    day(2),
    Story.given(
      savings,
      new MoneyEarmarked({
        ...by,
        bucketId: tithes.id,
        amount: 500,
        heldAfter: 500,
        earmarkedAfter: 500,
        date: "2026-01-02",
      }),
    ),
    day(3),
    Story.given(
      savings,
      new EarmarkMoved({
        ...by,
        amount: 200,
        from: { bucketId: tithes.id, heldAfter: 300 },
        to: { bucketId: trip.id, heldAfter: 200 },
        date: "2026-01-03",
      }),
    ),
    day(4),
    Story.given(
      savings,
      new EntryReversed({
        ...by,
        reverses: inSavings(1),
        change: -150_050,
        balanceAfter: 0,
        date: "2026-01-04",
        note: "Wrong account",
      }),
    ),
    as(ana),
    Story.query(
      ActivityLog,
      {},
      [
        { kind: "reversal", reverses: inSavings(1), amount: -150_050, note: "Wrong account" },
        {
          kind: "earmarkMove",
          earmark: { ...tripNow, change: 200 },
          otherEarmark: { ...tithesNow, change: -200 },
        },
        { kind: "earmark", earmark: { ...tithesNow, change: 500 } },
      ],
      { take: 3 },
    ),
  ),
);

it.effect("what buckit records for itself isn't in the log", () =>
  story(
    day(1),
    ...givenBucket(tithes, new BucketCreated(created)),
    day(2),
    ...given(savings, new AccountOpened(opened)),
    day(3),
    Story.given(tithes, usedIn(savings)),
    Story.given(nameOf(ana, "BPI Savings"), new AccountNameFreed({ accountId: savings.id })),
    Story.given(nameOf(ana, "Main"), new AccountNameClaimed({ accountId: savings.id })),
    day(4),
    Story.given(
      savings,
      new EarmarkReleased({
        ...by,
        bucketId: tithes.id,
        amount: 500,
        heldAfter: 0,
        earmarkedAfter: 0,
        date: "2026-01-03",
      }),
      new BucketClosedInAccount({ bucketId: tithes.id }),
    ),
    as(ana),
    Story.query(ActivityLog, {}, ({ entries }) =>
      expect(entries.map(({ kind }) => kind)).toEqual([
        "release",
        "openingBalance",
        "bucketCreated",
      ]),
    ),
  ),
);

it.effect("a change made through an agent is in the log as soon as it is recorded", () =>
  story(
    day(1),
    ...given(savings, new AccountOpened(opened)),
    day(2),
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new RecordMoneyIn({ accountId: savings.id, amount: 700, date: "2025-12-31" })),
    Story.then(
      savings,
      new MoneyInRecorded({ ...by, amount: 700, balanceAfter: 150_750, date: "2025-12-31" }),
    ),
    Story.query(
      ActivityLog,
      {},
      [{ ...by, kind: "moneyIn", amount: 700, date: "2025-12-31", recordedAt: recordedOn(2) }],
      { take: 1 },
    ),
  ),
);

const threeAtOnce = [
  day(1),
  ...given(savings, new AccountOpened(opened)),
  Story.given(
    savings,
    new MoneyInRecorded({ ...by, amount: 1, balanceAfter: 150_051, date: "2025-12-31" }),
    new MoneyInRecorded({ ...by, amount: 2, balanceAfter: 150_053, date: "2025-12-31" }),
  ),
  as(ana),
] as const;
const afterSecond = `${recordedOn(1)}|2|Account/${savings.id}`;

it.effect(
  "the log is read a page at a time, and a page can end between changes of one moment",
  () =>
    story(
      ...threeAtOnce,
      Story.query(
        ActivityLog,
        {},
        ({ entries, cursor }) => {
          expect(entries.map(({ entryId }) => entryId)).toEqual([inSavings(3), inSavings(2)]);
          expect(cursor).toBe(afterSecond);
        },
        { take: 2 },
      ),
      Story.query(
        ActivityLog,
        {},
        ({ entries, cursor }) => {
          expect(entries.map(({ entryId }) => entryId)).toEqual([inSavings(1)]);
          expect(cursor).toBeNull();
        },
        { take: 2, after: afterSecond },
      ),
    ),
);

for (const cursor of ["", "next", "2026-01-01:4", `${recordedOn(1)}|x|Account/1`]) {
  it.effect(`"${cursor}" is refused as a cursor of the log`, () =>
    story(
      ...threeAtOnce,
      Story.query(ActivityLog, {}, undefined, { after: cursor }),
      Story.rejected(new InvalidCursor({ cursor })),
    ),
  );
}

it.effect("nobody sees another user's accounts, buckets or settings in their log", () =>
  story(
    day(1),
    ...given(savings, new AccountOpened(opened)),
    ...givenBucket(tithes, new BucketCreated(created)),
    Story.given(Settings.ref(ana), new TimeZoneSet({ ...by, timeZone: "Asia/Qatar" })),
    as(ben),
    Story.query(ActivityLog, {}, ({ entries, cursor }) => {
      expect(entries).toEqual([]);
      expect(cursor).toBeNull();
    }),
  ),
);

it.effect("a cursor from another user's log shows nothing of theirs", () =>
  story(
    ...threeAtOnce,
    as(ben),
    Story.query(ActivityLog, {}, ({ entries }) => expect(entries).toEqual([]), {
      after: afterSecond,
    }),
  ),
);

it.effect("the log holds every change to a goal, with the target and deadline it replaced", () => {
  const { target, deadline } = createdGoal;
  const higher = { ...target, amount: 300_000 };
  const goal = { goalId: house.id, name: "Home" };
  return story(
    day(1),
    ...givenGoal(house, new GoalCreated(createdGoal)),
    day(2),
    Story.given(house, new GoalChanged({ ...by, ownerId: ana, target: higher, deadline })),
    day(3),
    Story.given(
      house,
      new GoalChanged({ ...by, ownerId: ana, target: higher, deadline: "2026-12-31" }),
    ),
    day(4),
    Story.given(house, new GoalRenamed({ ...by, ownerId: ana, name: "Home" })),
    day(5),
    Story.given(house, new GoalAchieved({ ...by, ownerId: ana })),
    as(ana),
    Story.query(ActivityLog, {}, ({ entries }) =>
      expect(entries).toEqual([
        { ...by, kind: "goalAchieved", goal, recordedAt: recordedOn(5) },
        {
          ...by,
          kind: "goalRenamed",
          goal,
          name: { before: "House", after: "Home" },
          recordedAt: recordedOn(4),
        },
        {
          ...by,
          kind: "goalChanged",
          goal,
          deadline: { before: deadline, after: "2026-12-31" },
          recordedAt: recordedOn(3),
        },
        {
          ...by,
          kind: "goalChanged",
          goal,
          target: { before: target, after: higher },
          recordedAt: recordedOn(2),
        },
        {
          ...by,
          kind: "goalCreated",
          goal,
          target: { before: null, after: target },
          deadline: { before: null, after: deadline },
          recordedAt: recordedOn(1),
        },
      ]),
    ),
    as(ben),
    Story.query(ActivityLog, {}, ({ entries }) => expect(entries).toEqual([])),
  );
});

it.effect(
  "an entry that changed a goal names it, and what buckit records for itself stays out",
  () =>
    story(
      day(1),
      ...given(savings, new AccountOpened(opened)),
      day(2),
      ...givenGoal(laptop, new GoalCreated({ ...createdGoal, name: "Laptop" })),
      day(3),
      Story.given(
        savings,
        new MoneyEarmarked({
          ...by,
          goalId: laptop.id,
          amount: 500,
          heldAfter: 500,
          earmarkedAfter: 500,
          date: "2026-01-03",
        }),
      ),
      Story.given(laptop, goalUsedIn(savings)),
      day(4),
      Story.given(laptop, new GoalAbandoned({ ...by, ownerId: ana })),
      Story.given(savings, new GoalAbandonedInAccount({ goalId: laptop.id })),
      as(ana),
      Story.query(ActivityLog, {}, ({ entries }) => {
        expect(entries.map(({ kind }) => kind)).toEqual([
          "goalAbandoned",
          "earmark",
          "goalCreated",
          "openingBalance",
        ]);
        expect(entries[1]?.earmark).toEqual({ goalId: laptop.id, name: "Laptop", change: 500 });
      }),
    ),
);
