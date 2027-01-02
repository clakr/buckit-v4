import { Story } from "@alchemy.run/domain/Story";
import { it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountNotFound } from "../src/Account/AccountNotFound.rejection.ts";
import { BalanceTooLarge } from "../src/Account/BalanceTooLarge.rejection.ts";
import { DateBeforeOpening } from "../src/Account/DateBeforeOpening.rejection.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyInRecorded, RecordMoneyIn } from "../src/Account/RecordMoneyIn.command.ts";
import {
  BalanceExceeded,
  MoneyOutRecorded,
  RecordMoneyOut,
} from "../src/Account/RecordMoneyOut.command.ts";
import { AmountNotPositive } from "../src/AmountNotPositive.rejection.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { DateInFuture } from "../src/DateInFuture.rejection.ts";
import { InexactAmount } from "../src/InexactAmount.rejection.ts";
import { InvalidDate } from "../src/InvalidDate.rejection.ts";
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

const today = Story.clock("2026-01-20T08:00:00Z");
const givenSavings = given(savings, new AccountOpened(opened));

const request = { accountId: savings.id, amount: 50_000, date: "2026-01-15" };
const entry = { date: "2026-01-15", userId: ana, agentId: agent };

it.effect("money in raises the balance", () =>
  story(
    today,
    ...givenSavings,
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(new RecordMoneyIn(request)),
    Story.then(savings, new MoneyInRecorded({ ...entry, amount: 50_000, balanceAfter: 200_050 })),
    Story.query(
      AccountDetails,
      { account: "BPI Savings" },
      { ...listed, balance: 200_050, unallocated: 200_050 },
    ),
  ),
);

it.effect("money out lowers the balance", () =>
  story(
    today,
    ...givenSavings,
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(new RecordMoneyOut(request)),
    Story.then(savings, new MoneyOutRecorded({ ...entry, amount: 50_000, balanceAfter: 100_050 })),
    Story.query(
      AccountDetails,
      { account: "BPI Savings" },
      { ...listed, balance: 100_050, unallocated: 100_050 },
    ),
  ),
);

it.effect(
  "money out can take the whole balance but not more, and the refusal says the balance",
  () =>
    story(
      today,
      ...givenSavings,
      as(ana),
      throughAgent,
      noTimeZone,
      onPurpose,
      Story.when(new RecordMoneyOut({ ...request, amount: 150_051 })),
      Story.rejected(new BalanceExceeded({ balance: 150_050, amount: 150_051 })),
      Story.then(savings),
      Story.when(new RecordMoneyOut({ ...request, amount: 150_050 })),
      Story.then(savings, new MoneyOutRecorded({ ...entry, amount: 150_050, balanceAfter: 0 })),
      Story.when(new RecordMoneyOut({ ...request, amount: 1 })),
      Story.rejected(new BalanceExceeded({ balance: 0, amount: 1 })),
      Story.then(savings),
    ),
);

it.effect("money out is held against the balance as it is now, whatever its date", () =>
  story(
    today,
    ...givenSavings,
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(new RecordMoneyIn({ ...request, date: "2026-01-19" })),
    Story.then(
      savings,
      new MoneyInRecorded({ ...entry, date: "2026-01-19", amount: 50_000, balanceAfter: 200_050 }),
    ),
    Story.when(new RecordMoneyOut({ ...request, amount: 200_050, date: "2026-01-02" })),
    Story.then(
      savings,
      new MoneyOutRecorded({ ...entry, date: "2026-01-02", amount: 200_050, balanceAfter: 0 }),
    ),
  ),
);

it.effect("money in that would make the balance inexact is refused", () =>
  story(
    today,
    ...given(savings, new AccountOpened({ ...opened, openingBalance: Number.MAX_SAFE_INTEGER })),
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(new RecordMoneyIn({ ...request, amount: 1 })),
    Story.rejected(new BalanceTooLarge({ balance: Number.MAX_SAFE_INTEGER, amount: 1 })),
    Story.then(savings),
  ),
);

it.effect("two identical purchases with different request IDs are both recorded", () => {
  const coffee = { ...request, amount: 18_000, note: "Coffee" };
  return story(
    today,
    ...givenSavings,
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(new RecordMoneyOut(coffee), { commandId: "request-1" }),
    Story.when(new RecordMoneyOut(coffee), { commandId: "request-2" }),
    Story.then(
      savings,
      new MoneyOutRecorded({ ...entry, amount: 18_000, balanceAfter: 132_050, note: "Coffee" }),
      new MoneyOutRecorded({ ...entry, amount: 18_000, balanceAfter: 114_050, note: "Coffee" }),
    ),
  );
});

for (const [kind, Record, Recorded, balanceAfter] of [
  ["money in", RecordMoneyIn, MoneyInRecorded, 200_050],
  ["money out", RecordMoneyOut, MoneyOutRecorded, 100_050],
] as const) {
  const recorded = { ...entry, amount: 50_000, balanceAfter };

  it.effect(`sending the same ${kind} again with its request ID records nothing new`, () =>
    story(
      today,
      ...givenSavings,
      as(ana),
      throughAgent,
      noTimeZone,
      onPurpose,
      Story.when(new Record(request), { commandId: "request-1" }),
      Story.then(savings, new Recorded(recorded)),
      Story.when(new Record(request), { commandId: "request-1" }),
      Story.then(savings),
    ),
  );

  it.effect(`a request ID reused for a different ${kind} on the same account is refused`, () =>
    story(
      today,
      ...givenSavings,
      as(ana),
      throughAgent,
      noTimeZone,
      onPurpose,
      Story.when(new Record(request), { commandId: "request-1" }),
      Story.then(savings, new Recorded(recorded)),
      Story.when(new Record({ ...request, amount: 1 }), { commandId: "request-1" }),
      refusedAsReused("request-1"),
      Story.then(savings),
    ),
  );

  for (const amount of [0, -1]) {
    it.effect(`${kind} of ${amount} is refused`, () =>
      story(
        today,
        ...givenSavings,
        as(ana),
        throughAgent,
        noTimeZone,
        onPurpose,
        Story.when(new Record({ ...request, amount })),
        Story.rejected(new AmountNotPositive({ amount })),
        Story.then(savings),
      ),
    );
  }

  for (const amount of [0.5, Number.MAX_SAFE_INTEGER + 1]) {
    it.effect(`${kind} of ${amount} is refused because it is not exact`, () =>
      story(
        today,
        ...givenSavings,
        as(ana),
        throughAgent,
        noTimeZone,
        onPurpose,
        Story.when(new Record({ ...request, amount })),
        Story.rejected(new InexactAmount({ amount })),
        Story.then(savings),
      ),
    );
  }

  it.effect(`${kind} needs a real date that is not in the future everywhere`, () =>
    story(
      today,
      ...givenSavings,
      as(ana),
      throughAgent,
      noTimeZone,
      onPurpose,
      Story.when(new Record({ ...request, date: "2026-02-30" })),
      Story.rejected(new InvalidDate({ date: "2026-02-30" })),
      Story.when(new Record({ ...request, date: "2026-01-21" })),
      Story.rejected(new DateInFuture({ date: "2026-01-21", latest: "2026-01-20" })),
      Story.then(savings),
    ),
  );

  it.effect(`${kind} can be on the opening date but not before it`, () =>
    story(
      today,
      ...givenSavings,
      as(ana),
      throughAgent,
      noTimeZone,
      onPurpose,
      Story.when(new Record({ ...request, date: "2025-12-30" })),
      Story.rejected(new DateBeforeOpening({ date: "2025-12-30", opened: "2025-12-31" })),
      Story.then(savings),
      Story.when(new Record({ ...request, date: "2025-12-31" })),
      Story.then(savings, new Recorded({ ...recorded, date: "2025-12-31" })),
    ),
  );

  it.effect(`a note on ${kind} can have 500 characters but not 501`, () => {
    const note = "\u{1f416}".repeat(500);
    return story(
      today,
      ...givenSavings,
      as(ana),
      throughAgent,
      noTimeZone,
      onPurpose,
      Story.when(new Record({ ...request, note: `${note}a` })),
      Story.rejected(new NoteTooLong({ longest: 500 })),
      Story.then(savings),
      Story.when(new Record({ ...request, note })),
      Story.then(savings, new Recorded({ ...recorded, note })),
    );
  });

  it.effect(`${kind} on someone else's account is refused as if the account did not exist`, () =>
    story(
      today,
      ...givenSavings,
      as(ben),
      throughAgent,
      noTimeZone,
      onPurpose,
      ...[savings.id, cash.id].flatMap((accountId) => [
        Story.when(new Record({ ...request, accountId })),
        Story.rejected(new AccountNotFound({ account: accountId, similar: [] })),
      ]),
      Story.then(savings),
    ),
  );
}
