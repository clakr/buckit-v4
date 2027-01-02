import { Story } from "@alchemy.run/domain/Story";
import { it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountNotFound } from "../src/Account/AccountNotFound.rejection.ts";
import { DateBeforeOpening } from "../src/Account/DateBeforeOpening.rejection.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { EntryList } from "../src/Account/EntryList.query.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { AccountReconciled, ReconcileAccount } from "../src/Account/ReconcileAccount.command.ts";
import { BalanceExceeded, RecordMoneyOut } from "../src/Account/RecordMoneyOut.command.ts";
import { EntryReversed, ReverseEntry } from "../src/Account/ReverseEntry.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { DateInFuture } from "../src/DateInFuture.rejection.ts";
import { DatePassed } from "../src/DatePassed.rejection.ts";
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

const request = { accountId: savings.id, balance: 140_000, date: "2026-01-20" };
const entry = { date: "2026-01-20", userId: ana, agentId: agent };
const id = (place: number) => EntryId.make(`${savings.id}:${place}`);

for (const [kind, balance, difference] of [
  ["less than its balance", 140_000, -10_050],
  ["more than its balance", 160_000, 9_950],
  ["exactly its balance", 150_050, 0],
] as const) {
  it.effect(`an account that really holds ${kind} is reconciled by recording the difference`, () =>
    story(
      today,
      ...givenSavings,
      as(ana),
      throughAgent,
      noTimeZone,
      onPurpose,
      Story.when(new ReconcileAccount({ ...request, balance })),
      Story.then(savings, new AccountReconciled({ ...entry, difference, balanceAfter: balance })),
      Story.query(
        AccountDetails,
        { account: savings.id },
        { ...listed, balance, unallocated: balance },
      ),
      Story.query(EntryList, { account: savings.id }, [
        { entryId: id(2), kind: "reconciliation", amount: difference, date: "2026-01-20" },
        { entryId: id(1), kind: "openingBalance" },
      ]),
    ),
  );
}

it.effect("an account that really holds less than zero is reconciled, and shows as overdrawn", () =>
  story(
    today,
    ...givenSavings,
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(new ReconcileAccount({ ...request, balance: -500 })),
    Story.then(
      savings,
      new AccountReconciled({ ...entry, difference: -150_550, balanceAfter: -500 }),
    ),
    Story.query(
      AccountDetails,
      { account: savings.id },
      { ...listed, balance: -500, unallocated: -500, overdrawn: true },
    ),
    Story.when(new RecordMoneyOut({ accountId: savings.id, amount: 1, date: "2026-01-20" })),
    Story.rejected(new BalanceExceeded({ balance: -500, amount: 1 })),
    Story.then(savings),
  ),
);

it.effect("a reconciliation can be reversed", () =>
  story(
    today,
    ...givenSavings,
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(new ReconcileAccount(request)),
    Story.then(
      savings,
      new AccountReconciled({ ...entry, difference: -10_050, balanceAfter: 140_000 }),
    ),
    Story.when(new ReverseEntry({ entryId: id(2) })),
    Story.then(
      savings,
      new EntryReversed({ ...entry, reverses: id(2), change: 10_050, balanceAfter: 150_050 }),
    ),
  ),
);

it.effect("sending the same reconciliation again with its request ID records nothing new", () =>
  story(
    today,
    ...givenSavings,
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(new ReconcileAccount(request), { commandId: "request-1" }),
    Story.then(
      savings,
      new AccountReconciled({ ...entry, difference: -10_050, balanceAfter: 140_000 }),
    ),
    Story.when(new ReconcileAccount(request), { commandId: "request-1" }),
    Story.then(savings),
  ),
);

it.effect("an account is reconciled only as of today, wherever in the world today still is", () =>
  story(
    Story.clock("2026-01-20T11:59:59Z"),
    ...givenSavings,
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(new ReconcileAccount({ ...request, date: "2026-01-18" })),
    Story.rejected(new DatePassed({ date: "2026-01-18", earliest: "2026-01-19" })),
    Story.when(new ReconcileAccount({ ...request, date: "2026-01-22" })),
    Story.rejected(new DateInFuture({ date: "2026-01-22", latest: "2026-01-21" })),
    Story.when(new ReconcileAccount({ ...request, date: "2026-01-32" })),
    Story.rejected(new InvalidDate({ date: "2026-01-32" })),
    Story.then(savings),
    Story.when(new ReconcileAccount({ ...request, date: "2026-01-19" })),
    Story.then(
      savings,
      new AccountReconciled({
        ...entry,
        date: "2026-01-19",
        difference: -10_050,
        balanceAfter: 140_000,
      }),
    ),
    Story.clock("2026-01-20T12:00:00Z"),
    Story.when(new ReconcileAccount({ ...request, date: "2026-01-19" })),
    Story.rejected(new DatePassed({ date: "2026-01-19", earliest: "2026-01-20" })),
    Story.then(savings),
  ),
);

it.effect("an account can't be reconciled before its opening date", () =>
  story(
    today,
    ...given(savings, new AccountOpened({ ...opened, date: "2026-01-20" })),
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(new ReconcileAccount({ ...request, date: "2026-01-19" })),
    Story.rejected(new DateBeforeOpening({ date: "2026-01-19", opened: "2026-01-20" })),
    Story.then(savings),
  ),
);

for (const balance of [0.5, Number.MAX_SAFE_INTEGER + 1]) {
  it.effect(`a real balance of ${balance} is refused because it is not exact`, () =>
    story(
      today,
      ...givenSavings,
      as(ana),
      throughAgent,
      noTimeZone,
      onPurpose,
      Story.when(new ReconcileAccount({ ...request, balance })),
      Story.rejected(new InexactAmount({ amount: balance })),
      Story.then(savings),
    ),
  );
}

it.effect("a reconciliation whose difference is too large to be exact is refused", () =>
  story(
    today,
    ...given(savings, new AccountOpened({ ...opened, openingBalance: 2 })),
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(new ReconcileAccount({ ...request, balance: -Number.MAX_SAFE_INTEGER })),
    Story.rejected(new InexactAmount({ amount: -Number.MAX_SAFE_INTEGER - 2 })),
    Story.then(savings),
  ),
);

it.effect("a note on a reconciliation can have 500 characters but not 501", () => {
  const note = "a".repeat(500);
  return story(
    today,
    ...givenSavings,
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(new ReconcileAccount({ ...request, note: `${note}a` })),
    Story.rejected(new NoteTooLong({ longest: 500 })),
    Story.then(savings),
    Story.when(new ReconcileAccount({ ...request, note })),
    Story.then(
      savings,
      new AccountReconciled({ ...entry, difference: -10_050, balanceAfter: 140_000, note }),
    ),
  );
});

it.effect("reconciling someone else's account is refused as if the account did not exist", () =>
  story(
    today,
    ...givenSavings,
    as(ben),
    throughAgent,
    noTimeZone,
    onPurpose,
    ...[savings.id, cash.id].flatMap((accountId) => [
      Story.when(new ReconcileAccount({ ...request, accountId })),
      Story.rejected(new AccountNotFound({ account: accountId, similar: [] })),
    ]),
    Story.then(savings),
  ),
);

it.effect("a request ID reused for a different real balance of the same account is refused", () =>
  story(
    today,
    ...givenSavings,
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(new ReconcileAccount(request), { commandId: "request-1" }),
    Story.then(
      savings,
      new AccountReconciled({ ...entry, difference: -10_050, balanceAfter: 140_000 }),
    ),
    Story.when(new ReconcileAccount({ ...request, balance: 1 }), { commandId: "request-1" }),
    refusedAsReused("request-1"),
    Story.then(savings),
  ),
);
