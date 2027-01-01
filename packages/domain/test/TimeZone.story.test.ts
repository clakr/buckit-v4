import { type Step, Story } from "@alchemy.run/domain/Story";
import { it } from "@effect/vitest";
import { AccountId } from "../src/Account/Account.id.ts";
import { AccountNameClaimed } from "../src/Account/AccountNameClaimed.event.ts";
import { EarmarkMoney } from "../src/Account/EarmarkMoney.command.ts";
import { EarmarkReleased } from "../src/Account/EarmarkReleased.event.ts";
import { MoveEarmark } from "../src/Account/MoveEarmark.command.ts";
import { AccountOpened, OpenAccount } from "../src/Account/OpenAccount.command.ts";
import { AccountReconciled, ReconcileAccount } from "../src/Account/ReconcileAccount.command.ts";
import { MoneyInRecorded, RecordMoneyIn } from "../src/Account/RecordMoneyIn.command.ts";
import { RecordMoneyOut } from "../src/Account/RecordMoneyOut.command.ts";
import { ReleaseEarmark } from "../src/Account/ReleaseEarmark.command.ts";
import { TransferMoney } from "../src/Account/TransferMoney.command.ts";
import { BucketClosedInAccount } from "../src/Bucket/BucketClosedInAccount.event.ts";
import { BucketNameFreed } from "../src/Bucket/BucketNameFreed.event.ts";
import { BucketClosed, CloseBucket } from "../src/Bucket/CloseBucket.command.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { CurrentTimeZone } from "../src/CurrentTimeZone.context.ts";
import { DateInFuture } from "../src/DateInFuture.rejection.ts";
import { DatePassed } from "../src/DatePassed.rejection.ts";
import {
  agent,
  ana,
  as,
  bucketNameOf,
  cash,
  created,
  given,
  givenBucket,
  givenTithesInSavings,
  handlers,
  nameOf,
  opened,
  savings,
  throughAgent,
  tithes,
  trip,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const by = { userId: ana, agentId: agent };
const inManila = Story.provide(CurrentTimeZone, "Asia/Manila");
const inNewYork = Story.provide(CurrentTimeZone, "America/New_York");

// It is 21 January in Manila, and still 20 January in New York.
const now = Story.clock("2026-01-20T18:00:00Z");
const yesterday = "2026-01-20";
const today = "2026-01-21";
const tomorrow = "2026-01-22";

const account = { accountId: savings.id };
const bucket = { bucketId: tithes.id };

const dated = [
  new OpenAccount({
    accountId: AccountId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7a03"),
    ownerId: ana,
    name: "New",
    currency: opened.currency,
    openingBalance: 0,
    date: tomorrow,
  }),
  new RecordMoneyIn({ ...account, amount: 1, date: tomorrow }),
  new RecordMoneyOut({ ...account, amount: 1, date: tomorrow }),
  new TransferMoney({
    fromAccountId: savings.id,
    toAccountId: cash.id,
    amount: 1,
    date: tomorrow,
  }),
  new ReconcileAccount({ ...account, balance: 1, date: tomorrow }),
  new EarmarkMoney({ ...account, ...bucket, amount: 1, date: tomorrow }),
  new ReleaseEarmark({ ...account, ...bucket, amount: 1, date: tomorrow }),
  new MoveEarmark({
    ...account,
    fromBucketId: tithes.id,
    toBucketId: trip.id,
    amount: 1,
    date: tomorrow,
  }),
  new CloseBucket({
    ...bucket,
    ownerId: ana,
    currentName: "Tithes",
    accountIds: [savings.id],
    date: tomorrow,
  }),
];

// Story.rejected takes only what one known command declares.
const refusedAsFuture = (): Step =>
  Story.rejected(new DateInFuture({ date: tomorrow, latest: today }));

for (const command of dated) {
  it.effect(`${command._tag} refuses tomorrow's date in the user's time zone`, () =>
    story(
      ...given(savings, new AccountOpened(opened)),
      ...given(cash, new AccountOpened({ ...opened, name: "Cash" })),
      ...givenTithesInSavings,
      ...givenBucket(trip, new BucketCreated({ ...created, name: "Trip" })),
      now,
      as(ana),
      throughAgent,
      inManila,
      Story.when(command),
      refusedAsFuture(),
    ),
  );
}

it.effect("today's date depends on the user's time zone", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    now,
    as(ana),
    throughAgent,
    inManila,
    Story.when(new RecordMoneyIn({ ...account, amount: 1, date: today })),
    Story.then(
      savings,
      new MoneyInRecorded({ amount: 1, balanceAfter: 150_051, date: today, ...by }),
    ),
    inNewYork,
    Story.when(new RecordMoneyIn({ ...account, amount: 1, date: today })),
    Story.rejected(new DateInFuture({ date: today, latest: yesterday })),
  ),
);

it.effect("an account opens today in the user's time zone", () =>
  story(
    now,
    as(ana),
    throughAgent,
    inManila,
    Story.when(
      new OpenAccount({
        accountId: savings.id,
        ownerId: ana,
        name: opened.name,
        currency: opened.currency,
        openingBalance: opened.openingBalance,
        date: today,
      }),
    ),
    Story.then(savings, new AccountOpened({ ...opened, date: today })),
    Story.then(nameOf(ana, opened.name), new AccountNameClaimed(account)),
  ),
);

it.effect("an account is reconciled only today in the user's time zone", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    now,
    as(ana),
    throughAgent,
    inManila,
    Story.when(new ReconcileAccount({ ...account, balance: 150_000, date: yesterday })),
    Story.rejected(new DatePassed({ date: yesterday, earliest: today })),
    Story.when(new ReconcileAccount({ ...account, balance: 150_000, date: today })),
    Story.then(
      savings,
      new AccountReconciled({ difference: -50, balanceAfter: 150_000, date: today, ...by }),
    ),
  ),
);

const closing = {
  ...bucket,
  ownerId: ana,
  currentName: "Tithes",
  accountIds: [savings.id],
};

it.effect("a bucket that holds money closes only today in the user's time zone", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    ...givenTithesInSavings,
    now,
    as(ana),
    throughAgent,
    inManila,
    Story.when(new CloseBucket({ ...closing, date: yesterday })),
    Story.rejected(new DatePassed({ date: yesterday, earliest: today })),
    Story.when(new CloseBucket({ ...closing, date: today })),
    Story.then(
      savings,
      new EarmarkReleased({
        ...bucket,
        amount: 140_000,
        heldAfter: 0,
        earmarkedAfter: 0,
        date: today,
        ...by,
      }),
      new BucketClosedInAccount(bucket),
    ),
    Story.then(tithes, new BucketClosed({ ownerId: ana, ...by })),
    Story.then(bucketNameOf(ana, "Tithes"), new BucketNameFreed(bucket)),
  ),
);
