import { Story } from "@alchemy.run/domain/Story";
import { it } from "@effect/vitest";
import { AccountClosed } from "../src/Account/CloseAccount.command.ts";
import { EarmarkMoney, MoneyEarmarked } from "../src/Account/EarmarkMoney.command.ts";
import { EarmarkReleased } from "../src/Account/EarmarkReleased.event.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { AccountReconciled } from "../src/Account/ReconcileAccount.command.ts";
import { BucketClosedInAccount } from "../src/Bucket/BucketClosedInAccount.event.ts";
import { BucketClosed } from "../src/Bucket/CloseBucket.command.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { Overview } from "../src/Overview/Overview.query.ts";
import {
  agent,
  ana,
  as,
  ben,
  cash,
  created,
  forTithes,
  given,
  givenBucket,
  givenTithesInSavings,
  handlers,
  listed,
  opened,
  openedDollars,
  savings,
  throughAgent,
  noTimeZone,
  tithes,
  trip,
  usedIn,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const by = { userId: ana, agentId: agent };
const entry = { date: "2026-01-15", ...by };
const pesos = { currency: opened.currency, decimals: 2 };
const dollars = { currency: openedDollars.currency, decimals: 2 };

it.effect("the overview shows every open account and bucket, with real totals per currency", () =>
  story(
    Story.clock("2026-01-20T08:00:00Z"),
    ...given(savings, new AccountOpened(opened)),
    ...given(cash, new AccountOpened(openedDollars)),
    ...givenTithesInSavings,
    ...givenBucket(trip, new BucketCreated({ ...created, name: "Trip" })),
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(
      new EarmarkMoney({
        accountId: cash.id,
        bucketId: tithes.id,
        amount: 2_000,
        date: "2026-01-15",
      }),
    ),
    Story.then(
      cash,
      new MoneyEarmarked({
        ...entry,
        bucketId: tithes.id,
        amount: 2_000,
        heldAfter: 2_000,
        earmarkedAfter: 2_000,
      }),
    ),
    Story.then(tithes, usedIn(cash)),
    Story.query(
      Overview,
      {},
      {
        totals: [
          { ...pesos, balance: 150_050, unallocated: 10_050 },
          { ...dollars, balance: 10_000, unallocated: 8_000 },
        ],
        accounts: [
          { ...listed, unallocated: 10_050, earmarks: [forTithes(140_000)] },
          {
            ...listed,
            ...dollars,
            accountId: cash.id,
            name: "Dollars",
            balance: 10_000,
            unallocated: 8_000,
            earmarks: [forTithes(2_000)],
          },
        ],
        buckets: [
          {
            bucketId: tithes.id,
            name: "Tithes",
            totals: [
              { ...pesos, amount: 140_000 },
              { ...dollars, amount: 2_000 },
            ],
          },
          { bucketId: trip.id, name: "Trip", totals: [] },
        ],
      },
    ),
  ),
);

it.effect("the overview says which accounts are overdrawn and which are over-earmarked", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    ...given(cash, new AccountOpened({ ...opened, name: "Cash", openingBalance: 30_000 })),
    ...givenTithesInSavings,
    Story.given(
      savings,
      new AccountReconciled({ ...entry, difference: -50_050, balanceAfter: 100_000 }),
    ),
    Story.given(cash, new AccountReconciled({ ...entry, difference: -30_500, balanceAfter: -500 })),
    as(ana),
    Story.query(
      Overview,
      {},
      {
        totals: [{ ...pesos, balance: 99_500, unallocated: -40_500 }],
        accounts: [
          {
            ...listed,
            balance: 100_000,
            unallocated: -40_000,
            overEarmarked: true,
            earmarks: [forTithes(140_000)],
          },
          {
            ...listed,
            accountId: cash.id,
            name: "Cash",
            balance: -500,
            overdrawn: true,
            unallocated: -500,
          },
        ],
        buckets: [{ bucketId: tithes.id, name: "Tithes", totals: [{ ...pesos, amount: 140_000 }] }],
      },
    ),
  ),
);

it.effect("the overview never adds up amounts whose currency had other decimals", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    ...given(
      cash,
      new AccountOpened({ ...opened, name: "Allowance", decimals: 0, openingBalance: 100 }),
    ),
    as(ana),
    Story.query(
      Overview,
      {},
      {
        totals: [
          { ...pesos, decimals: 0, balance: 100, unallocated: 100 },
          { ...pesos, balance: 150_050, unallocated: 150_050 },
        ],
        // Allowance was opened last and is listed first.
        accounts: [
          {
            ...listed,
            accountId: cash.id,
            name: "Allowance",
            decimals: 0,
            balance: 100,
            unallocated: 100,
          },
          listed,
        ],
        buckets: [],
      },
    ),
  ),
);

it.effect("the overview leaves out closed accounts and buckets", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    ...given(cash, new AccountOpened({ ...openedDollars, openingBalance: 0 })),
    Story.given(cash, new AccountClosed(by)),
    ...givenTithesInSavings,
    Story.given(
      savings,
      new EarmarkReleased({
        ...entry,
        bucketId: tithes.id,
        amount: 140_000,
        heldAfter: 0,
        earmarkedAfter: 0,
      }),
      new BucketClosedInAccount({ bucketId: tithes.id }),
    ),
    Story.given(tithes, new BucketClosed({ ownerId: ana, ...by })),
    as(ana),
    Story.query(
      Overview,
      {},
      {
        totals: [{ ...pesos, balance: 150_050, unallocated: 150_050 }],
        accounts: [listed],
        buckets: [],
      },
    ),
  ),
);

it.effect("the overview holds nothing of anyone else's", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    ...givenTithesInSavings,
    ...given(cash, new AccountOpened({ ...openedDollars, ownerId: ben, userId: ben })),
    as(ben),
    Story.query(
      Overview,
      {},
      {
        totals: [{ ...dollars, balance: 10_000, unallocated: 10_000 }],
        accounts: [
          {
            ...listed,
            ...dollars,
            accountId: cash.id,
            ownerId: ben,
            name: "Dollars",
            balance: 10_000,
            unallocated: 10_000,
          },
        ],
        buckets: [],
      },
    ),
  ),
);

it.effect("the overview of a user who has recorded nothing is empty", () =>
  story(as(ana), Story.query(Overview, {}, { totals: [], accounts: [], buckets: [] })),
);
