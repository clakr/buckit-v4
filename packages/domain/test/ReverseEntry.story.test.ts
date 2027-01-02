import { Story } from "@alchemy.run/domain/Story";
import { it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { BalanceTooLarge } from "../src/Account/BalanceTooLarge.rejection.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { EntryList } from "../src/Account/EntryList.query.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyInRecorded } from "../src/Account/RecordMoneyIn.command.ts";
import {
  BalanceExceeded,
  MoneyOutRecorded,
  RecordMoneyOut,
} from "../src/Account/RecordMoneyOut.command.ts";
import {
  EntryAlreadyReversed,
  EntryNotFound,
  EntryReversed,
  ReverseEntry,
} from "../src/Account/ReverseEntry.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { NoteTooLong } from "../src/NoteTooLong.rejection.ts";
import {
  agent,
  ana,
  as,
  ben,
  cash,
  given,
  handlers,
  listed,
  opened,
  refusedAsReused,
  savings,
  throughAgent,
  noTimeZone,
  onPurpose,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const by = { userId: ana, agentId: agent };
const id = (place: number | string) => EntryId.make(`${savings.id}:${place}`);
const reverse = (place: number) => new ReverseEntry({ entryId: id(place) });

const today = Story.clock("2026-01-20T08:00:00Z");
const givenSavings = given(savings, new AccountOpened(opened));
const coffee = new MoneyOutRecorded({
  ...by,
  amount: 18_000,
  balanceAfter: 132_050,
  date: "2026-01-05",
});
const coffeeReversed = new EntryReversed({
  ...by,
  reverses: id(2),
  change: 18_000,
  balanceAfter: 150_050,
  date: "2026-01-05",
});

it.effect("reversing money out gives the money back, on the date of the entry it reverses", () =>
  story(
    today,
    ...givenSavings,
    Story.given(savings, coffee),
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(reverse(2)),
    Story.then(savings, coffeeReversed),
    Story.query(AccountDetails, { account: savings.id }, listed),
  ),
);

it.effect(
  "a reversal is a new entry that points to the one it reverses, and both stay listed",
  () =>
    story(
      today,
      ...givenSavings,
      Story.given(savings, coffee),
      as(ana),
      throughAgent,
      noTimeZone,
      onPurpose,
      Story.when(new ReverseEntry({ entryId: id(2), note: "Wrong account" })),
      Story.then(savings, new EntryReversed({ ...coffeeReversed, note: "Wrong account" })),
      Story.query(EntryList, { account: savings.id }, [
        {
          entryId: id(3),
          kind: "reversal",
          amount: 18_000,
          reverses: id(2),
          date: "2026-01-05",
          recordedAt: "2026-01-20T08:00:00.000Z",
          note: "Wrong account",
        },
        { entryId: id(2), kind: "moneyOut", amount: 18_000, date: "2026-01-05" },
        { entryId: id(1), kind: "openingBalance" },
      ]),
    ),
);

it.effect("reversing money in is accepted below zero, and the account shows as overdrawn", () =>
  story(
    today,
    ...givenSavings,
    Story.given(
      savings,
      new MoneyInRecorded({ ...by, amount: 50_000, balanceAfter: 200_050, date: "2026-01-02" }),
      new MoneyOutRecorded({ ...by, amount: 200_000, balanceAfter: 50, date: "2026-01-03" }),
    ),
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(reverse(2)),
    Story.then(
      savings,
      new EntryReversed({
        ...by,
        reverses: id(2),
        change: -50_000,
        balanceAfter: -49_950,
        date: "2026-01-02",
      }),
    ),
    Story.query(
      AccountDetails,
      { account: savings.id },
      { ...listed, balance: -49_950, unallocated: -49_950, overdrawn: true },
    ),
    Story.when(new RecordMoneyOut({ accountId: savings.id, amount: 1, date: "2026-01-20" })),
    Story.rejected(new BalanceExceeded({ balance: -49_950, amount: 1 })),
    Story.then(savings),
  ),
);

it.effect("an opening balance can be reversed", () =>
  story(
    today,
    ...givenSavings,
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(reverse(1)),
    Story.then(
      savings,
      new EntryReversed({
        ...by,
        reverses: id(1),
        change: -150_050,
        balanceAfter: 0,
        date: "2025-12-31",
      }),
    ),
  ),
);

it.effect("an entry can be reversed once, and a second attempt is refused with its reversal", () =>
  story(
    today,
    ...givenSavings,
    Story.given(savings, coffee),
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(reverse(2), { commandId: "request-1" }),
    Story.then(savings, coffeeReversed),
    Story.when(reverse(2), { commandId: "request-1" }),
    Story.then(savings),
    Story.when(reverse(2), { commandId: "request-2" }),
    Story.rejected(new EntryAlreadyReversed({ entryId: id(2), reversedBy: id(3) })),
    Story.then(savings),
  ),
);

it.effect("reversing a reversal brings the entry back, which then stays reversed only once", () =>
  story(
    today,
    ...givenSavings,
    Story.given(savings, coffee, coffeeReversed),
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(reverse(3)),
    Story.then(
      savings,
      new EntryReversed({
        ...by,
        reverses: id(3),
        change: -18_000,
        balanceAfter: 132_050,
        date: "2026-01-05",
      }),
    ),
    Story.when(reverse(2)),
    Story.rejected(new EntryAlreadyReversed({ entryId: id(2), reversedBy: id(3) })),
    Story.then(savings),
  ),
);

it.effect("a reversal that would make the balance inexact is refused", () =>
  story(
    today,
    ...givenSavings,
    Story.given(
      savings,
      coffee,
      new MoneyInRecorded({
        ...by,
        amount: Number.MAX_SAFE_INTEGER - 132_050,
        balanceAfter: Number.MAX_SAFE_INTEGER,
        date: "2026-01-06",
      }),
    ),
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(reverse(2)),
    Story.rejected(new BalanceTooLarge({ balance: Number.MAX_SAFE_INTEGER, amount: 18_000 })),
    Story.then(savings),
  ),
);

it.effect("a note on a reversal can have 500 characters but not 501", () => {
  const note = "a".repeat(500);
  return story(
    today,
    ...givenSavings,
    Story.given(savings, coffee),
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(new ReverseEntry({ entryId: id(2), note: `${note}a` })),
    Story.rejected(new NoteTooLong({ longest: 500 })),
    Story.then(savings),
    Story.when(new ReverseEntry({ entryId: id(2), note })),
    Story.then(savings, new EntryReversed({ ...coffeeReversed, note })),
  );
});

for (const entryId of [
  id(3),
  id(0),
  id("02"),
  id("x"),
  id(""),
  EntryId.make("coffee"),
  EntryId.make(""),
  EntryId.make(`${cash.id}:1`),
]) {
  it.effect(`"${entryId}" is refused because the user has no such entry`, () =>
    story(
      today,
      ...givenSavings,
      Story.given(savings, coffee),
      as(ana),
      throughAgent,
      noTimeZone,
      onPurpose,
      Story.when(new ReverseEntry({ entryId })),
      Story.rejected(new EntryNotFound({ entryId })),
      Story.then(savings),
    ),
  );
}

it.effect("reversing an entry of someone else's account is refused as if it did not exist", () =>
  story(
    today,
    ...givenSavings,
    Story.given(savings, coffee),
    as(ben),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(reverse(2)),
    Story.rejected(new EntryNotFound({ entryId: id(2) })),
    Story.then(savings),
  ),
);

it.effect("a request ID reused for a different reversal on the same account is refused", () =>
  story(
    today,
    ...givenSavings,
    Story.given(savings, coffee),
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(reverse(2), { commandId: "request-1" }),
    Story.then(savings, coffeeReversed),
    Story.when(reverse(1), { commandId: "request-1" }),
    refusedAsReused("request-1"),
    Story.then(savings),
  ),
);
