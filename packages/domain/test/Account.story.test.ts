import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import * as DateTime from "effect/DateTime";
import { Account } from "../src/Account/Account.aggregate.ts";
import { AccountId } from "../src/Account/Account.id.ts";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountList } from "../src/Account/AccountList.query.ts";
import { AccountNameClaimed } from "../src/Account/AccountNameClaimed.event.ts";
import { AccountNameTaken } from "../src/Account/AccountNameTaken.rejection.ts";
import { AccountNotFound } from "../src/Account/AccountNotFound.rejection.ts";
import { AccountSummary } from "../src/Account/AccountSummary.view.ts";
import {
  AccountAlreadyOpen,
  AccountOpened,
  InvalidAccountId,
  NegativeOpeningBalance,
  OpenAccount,
} from "../src/Account/OpenAccount.command.ts";
import { SeveralAccountsMatch } from "../src/Account/SeveralAccountsMatch.rejection.ts";
import { BlankName } from "../src/BlankName.rejection.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { Currency } from "../src/Currency.ts";
import { DateInFuture } from "../src/DateInFuture.rejection.ts";
import { InexactAmount } from "../src/InexactAmount.rejection.ts";
import { InvalidDate } from "../src/InvalidDate.rejection.ts";
import { NameTooLong } from "../src/NameTooLong.rejection.ts";
import { NoteTooLong } from "../src/NoteTooLong.rejection.ts";
import { NotOwner } from "../src/NotOwner.rejection.ts";
import { UnknownCurrency } from "../src/UnknownCurrency.rejection.ts";
import { UserId } from "../src/User.id.ts";
import {
  ana,
  as,
  ben,
  cash,
  given,
  handlers,
  listed,
  nameOf,
  opened,
  savings,
  throughAgent,
  noTimeZone,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const request = {
  accountId: savings.id,
  ownerId: ana,
  name: "BPI Savings",
  currency: "PHP",
  openingBalance: 150_050,
  date: "2025-12-31",
};

it.effect("a user opens an account and sees it listed with its balance", () =>
  story(
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new OpenAccount(request)),
    Story.then(savings, new AccountOpened(opened)),
    Story.then(nameOf(ana, "BPI Savings"), new AccountNameClaimed({ accountId: savings.id })),
    Story.query(AccountList, {}, [listed]),
  ),
);

it.effect("the list shows each account in its own currency", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    ...given(
      cash,
      new AccountOpened({
        ...opened,
        name: "Cash",
        currency: Currency.make("JPY"),
        decimals: 0,
        openingBalance: 0,
      }),
    ),
    as(ana),
    Story.query(AccountList, {}, [
      listed,
      {
        ...listed,
        accountId: cash.id,
        name: "Cash",
        currency: Currency.make("JPY"),
        decimals: 0,
        balance: 0,
        unallocated: 0,
      },
    ]),
  ),
);

it.effect("a user reads their own account", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    as(ana),
    Story.query(AccountDetails, { account: savings.id }, listed),
  ),
);

it.effect("a user reads an account by its name, ignoring case and spacing", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    as(ana),
    Story.query(AccountDetails, { account: "BPI Savings" }, listed),
    Story.query(AccountDetails, { account: " bpi  SAVINGS " }, listed),
  ),
);

it.effect("part of a name is never enough, but the refusal lists the accounts it is part of", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    ...given(cash, new AccountOpened({ ...opened, name: "Cash" })),
    as(ana),
    Story.query(AccountDetails, { account: "bpi" }),
    Story.rejected(
      new AccountNotFound({
        account: "bpi",
        similar: [{ accountId: savings.id, name: "BPI Savings" }],
      }),
    ),
    Story.query(AccountDetails, { account: "Wise" }),
    Story.rejected(new AccountNotFound({ account: "Wise", similar: [] })),
  ),
);

it.effect("a request that matches several accounts is refused with the matches listed", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    ...given(cash, new AccountOpened({ ...opened, name: savings.id })),
    as(ana),
    Story.query(AccountDetails, { account: savings.id }),
    Story.rejected(
      new SeveralAccountsMatch({
        account: savings.id,
        matches: [
          { accountId: cash.id, name: savings.id },
          { accountId: savings.id, name: "BPI Savings" },
        ],
      }),
    ),
    Story.query(AccountDetails, { account: "BPI Savings" }, listed),
  ),
);

it.effect("reading someone else's account is refused as if it did not exist", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    as(ben),
    ...[savings.id, cash.id, "BPI Savings", "BPI"].flatMap((account) => [
      Story.query(AccountDetails, { account }),
      Story.rejected(new AccountNotFound({ account, similar: [] })),
    ]),
  ),
);

it.effect("the list holds only the user's own accounts", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    ...given(cash, new AccountOpened({ ...opened, ownerId: ben, userId: ben, name: "Cash" })),
    as(ana),
    Story.query(AccountList, {}, [listed]),
    as(UserId.make("user-new")),
    Story.query(AccountList, {}, []),
  ),
);

it.effect("a second open account with the same name is refused, ignoring case and spacing", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new OpenAccount({ ...request, accountId: cash.id })),
    Story.rejected(new AccountNameTaken({ accountId: savings.id })),
    Story.when(new OpenAccount({ ...request, accountId: cash.id, name: " bpi \t SAVINGS " })),
    Story.rejected(new AccountNameTaken({ accountId: savings.id })),
    Story.then(cash),
    Story.then(nameOf(ana, "BPI Savings")),
    Story.query(AccountList, {}, [listed]),
  ),
);

it.effect("two users can each have an account with the same name", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    as(ben),
    throughAgent,
    noTimeZone,
    Story.when(new OpenAccount({ ...request, accountId: cash.id, ownerId: ben })),
    Story.then(cash, new AccountOpened({ ...opened, ownerId: ben, userId: ben })),
    Story.then(nameOf(ben, "BPI Savings"), new AccountNameClaimed({ accountId: cash.id })),
  ),
);

it.effect("an account name is shown as typed", () =>
  story(
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new OpenAccount({ ...request, name: "bpi  Savings " })),
    Story.then(savings, new AccountOpened({ ...opened, name: "bpi  Savings " })),
    Story.then(nameOf(ana, "BPI Savings"), new AccountNameClaimed({ accountId: savings.id })),
    Story.query(AccountDetails, { account: savings.id }, { ...listed, name: "bpi  Savings " }),
  ),
);

it.effect("a blank account name is refused", () =>
  story(
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new OpenAccount({ ...request, name: "" })),
    Story.rejected(new BlankName()),
    Story.when(new OpenAccount({ ...request, name: " \t " })),
    Story.rejected(new BlankName()),
    Story.then(savings),
  ),
);

it.effect("an account name that only looks blank is refused", () =>
  story(
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new OpenAccount({ ...request, name: "\u200b" })),
    Story.rejected(new BlankName()),
    Story.then(savings),
  ),
);

it.effect("names that look the same are the same, however their accents are stored", () =>
  story(
    ...given(savings, new AccountOpened({ ...opened, name: "Caf\u00e9" })),
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new OpenAccount({ ...request, accountId: cash.id, name: "Cafe\u0301" })),
    Story.rejected(new AccountNameTaken({ accountId: savings.id })),
    Story.when(new OpenAccount({ ...request, accountId: cash.id, name: "Cafe" })),
    Story.then(cash, new AccountOpened({ ...opened, name: "Cafe" })),
    Story.then(nameOf(ana, "Cafe"), new AccountNameClaimed({ accountId: cash.id })),
  ),
);

for (const [kind, character] of [
  ["letters", "a"],
  ["emoji", "\u{1f416}"],
  ["accented letters stored in two parts", "e\u0301"],
] as const) {
  it.effect(`an account name can have 100 ${kind} but not 101`, () => {
    const name = character.repeat(100);
    return story(
      as(ana),
      throughAgent,
      noTimeZone,
      Story.when(new OpenAccount({ ...request, name: character.repeat(101) })),
      Story.rejected(new NameTooLong({ longest: 100 })),
      Story.then(savings),
      Story.when(new OpenAccount({ ...request, name })),
      Story.then(savings, new AccountOpened({ ...opened, name })),
      Story.then(nameOf(ana, name), new AccountNameClaimed({ accountId: savings.id })),
    );
  });
}

it.effect("accounts are listed alphabetically by name, ignoring case", () => {
  const third = Account.ref(AccountId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7a03"));
  return story(
    ...given(savings, new AccountOpened({ ...opened, name: "Wise" })),
    ...given(cash, new AccountOpened({ ...opened, name: "cash" })),
    ...given(third, new AccountOpened({ ...opened, name: "\u00c9cole" })),
    as(ana),
    Story.query(AccountList, {}, [
      { ...listed, accountId: cash.id, name: "cash" },
      { ...listed, accountId: third.id, name: "\u00c9cole" },
      { ...listed, name: "Wise" },
    ]),
  );
});

it.effect("a user cannot open an account for another owner", () =>
  story(
    as(ben),
    throughAgent,
    noTimeZone,
    Story.when(new OpenAccount(request)),
    Story.rejected(new NotOwner()),
    Story.then(savings),
    Story.then(nameOf(ana, "BPI Savings")),
  ),
);

it.effect("an account ID already in use is refused", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new OpenAccount(request)),
    Story.rejected(new AccountAlreadyOpen({ accountId: savings.id })),
    Story.when(new OpenAccount({ ...request, name: "Cash" })),
    Story.rejected(new AccountAlreadyOpen({ accountId: savings.id })),
    Story.then(savings),
    Story.then(nameOf(ana, "Cash")),
  ),
);

it.effect("sending the same write again with its request ID records nothing new", () =>
  story(
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new OpenAccount(request), { commandId: "request-1" }),
    Story.then(savings, new AccountOpened(opened)),
    Story.then(nameOf(ana, "BPI Savings"), new AccountNameClaimed({ accountId: savings.id })),
    Story.when(new OpenAccount(request), { commandId: "request-1" }),
    Story.then(savings),
    Story.then(nameOf(ana, "BPI Savings")),
    Story.query(AccountList, {}, [listed]),
  ),
);

it.effect(
  "repeating a request ID for the same account records nothing new, even with another balance",
  () =>
    story(
      as(ana),
      throughAgent,
      noTimeZone,
      Story.when(new OpenAccount(request), { commandId: "request-1" }),
      Story.then(savings, new AccountOpened(opened)),
      Story.then(nameOf(ana, "BPI Savings"), new AccountNameClaimed({ accountId: savings.id })),
      Story.when(new OpenAccount({ ...request, openingBalance: 1 }), { commandId: "request-1" }),
      Story.then(savings),
      Story.then(nameOf(ana, "BPI Savings")),
      Story.query(AccountList, {}, [listed]),
    ),
);

for (const [code, decimals] of [
  ["PHP", 2],
  ["JPY", 0],
  ["KWD", 3],
  ["ISK", 0],
  ["IQD", 3],
] as const) {
  it.effect(`an amount in ${code} is in units of ${decimals} decimals`, () => {
    const currency = Currency.make(code);
    return story(
      as(ana),
      throughAgent,
      noTimeZone,
      Story.when(new OpenAccount({ ...request, currency, openingBalance: 1_234 })),
      Story.then(
        savings,
        new AccountOpened({ ...opened, currency, decimals, openingBalance: 1_234 }),
      ),
      Story.then(nameOf(ana, "BPI Savings"), new AccountNameClaimed({ accountId: savings.id })),
      Story.query(
        AccountDetails,
        { account: savings.id },
        { ...listed, currency, decimals, balance: 1_234, unallocated: 1_234 },
      ),
    );
  });
}

for (const currency of ["XAU", "XDR", "XTS", "XXX", "CLF", "USN", "BTC", "BGN", "php", ""]) {
  it.effect(`"${currency}" is refused as a currency`, () =>
    story(
      as(ana),
      throughAgent,
      noTimeZone,
      Story.when(new OpenAccount({ ...request, currency })),
      Story.rejected(new UnknownCurrency({ currency })),
      Story.then(savings),
      Story.then(nameOf(ana, "BPI Savings")),
    ),
  );
}

for (const openingBalance of [0, Number.MAX_SAFE_INTEGER]) {
  it.effect(`an account can open with ${openingBalance}`, () =>
    story(
      as(ana),
      throughAgent,
      noTimeZone,
      Story.when(new OpenAccount({ ...request, openingBalance })),
      Story.then(savings, new AccountOpened({ ...opened, openingBalance })),
      Story.then(nameOf(ana, "BPI Savings"), new AccountNameClaimed({ accountId: savings.id })),
      Story.query(AccountList, {}, [
        { ...listed, balance: openingBalance, unallocated: openingBalance },
      ]),
    ),
  );
}

for (const amount of [0.5, 100.01, Number.MAX_SAFE_INTEGER + 1, -Number.MAX_SAFE_INTEGER - 1]) {
  it.effect(`an opening balance of ${amount} is refused because it is not exact`, () =>
    story(
      as(ana),
      throughAgent,
      noTimeZone,
      Story.when(new OpenAccount({ ...request, openingBalance: amount })),
      Story.rejected(new InexactAmount({ amount })),
      Story.then(savings),
      Story.then(nameOf(ana, "BPI Savings")),
    ),
  );
}

it.effect("a negative opening balance is refused", () =>
  story(
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new OpenAccount({ ...request, openingBalance: -1 })),
    Story.rejected(new NegativeOpeningBalance({ openingBalance: -1 })),
    Story.then(savings),
    Story.then(nameOf(ana, "BPI Savings")),
  ),
);

for (const date of ["1998-06-12", "2024-02-29", "2026-01-01"]) {
  it.effect(`an account can open on ${date}`, () =>
    story(
      Story.clock("2026-01-01T09:59:59.999Z"),
      as(ana),
      throughAgent,
      noTimeZone,
      Story.when(new OpenAccount({ ...request, date })),
      Story.then(savings, new AccountOpened({ ...opened, date })),
      Story.then(nameOf(ana, "BPI Savings"), new AccountNameClaimed({ accountId: savings.id })),
    ),
  );
}

it.effect("a date is refused only while it is in the future everywhere in the world", () =>
  story(
    Story.clock("2026-01-01T09:59:59.999Z"),
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new OpenAccount({ ...request, date: "2026-01-02" })),
    Story.rejected(new DateInFuture({ date: "2026-01-02", latest: "2026-01-01" })),
    Story.then(savings),
    Story.then(nameOf(ana, "BPI Savings")),
    Story.clock("2026-01-01T10:00:00Z"),
    Story.when(new OpenAccount({ ...request, date: "2026-01-02" })),
    Story.then(savings, new AccountOpened({ ...opened, date: "2026-01-02" })),
    Story.then(nameOf(ana, "BPI Savings"), new AccountNameClaimed({ accountId: savings.id })),
  ),
);

for (const date of ["2025-02-29", "2025-04-31", "2025-13-01", "2025-1-1", "31/12/2025", ""]) {
  it.effect(`"${date}" is refused because it is not a calendar date`, () =>
    story(
      as(ana),
      throughAgent,
      noTimeZone,
      Story.when(new OpenAccount({ ...request, date })),
      Story.rejected(new InvalidDate({ date })),
      Story.then(savings),
      Story.then(nameOf(ana, "BPI Savings")),
    ),
  );
}

it.effect("an entry records its user, agent, date, time of recording and note", () =>
  story(
    Story.clock("2026-01-05T08:30:00Z"),
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new OpenAccount({ ...request, note: "Payroll account" })),
    Story.then(savings, new AccountOpened({ ...opened, note: "Payroll account" })),
    Story.then(nameOf(ana, "BPI Savings"), new AccountNameClaimed({ accountId: savings.id })),
    Story.emitted(AccountSummary, savings, (entries) => {
      expect(
        entries.map(({ event, envelope }) => ({
          event: event._tag,
          recorded: DateTime.formatIso(DateTime.makeUnsafe(envelope.at)),
        })),
      ).toEqual([{ event: "AccountOpened", recorded: "2026-01-05T08:30:00.000Z" }]);
    }),
  ),
);

for (const id of [
  "",
  "savings",
  "00000000-0000-0000-0000-000000000000",
  "0B0E7A52-5D0C-4C53-9A53-0D6F6F0F7A01",
]) {
  it.effect(`"${id}" is refused as an account ID because it is not a lowercase UUID`, () => {
    const accountId = AccountId.make(id);
    return story(
      as(ana),
      throughAgent,
      noTimeZone,
      Story.when(new OpenAccount({ ...request, accountId })),
      Story.rejected(new InvalidAccountId({ accountId })),
      Story.then(Account.ref(accountId)),
      Story.then(nameOf(ana, "BPI Savings")),
    );
  });
}

it.effect("a note on opening can have 500 characters but not 501", () => {
  const note = "a".repeat(500);
  return story(
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new OpenAccount({ ...request, note: `${note}a` })),
    Story.rejected(new NoteTooLong({ longest: 500 })),
    Story.then(savings),
    Story.when(new OpenAccount({ ...request, note })),
    Story.then(savings, new AccountOpened({ ...opened, note })),
    Story.then(nameOf(ana, "BPI Savings"), new AccountNameClaimed({ accountId: savings.id })),
  );
});
