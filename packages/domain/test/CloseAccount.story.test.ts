import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountIsClosed } from "../src/Account/AccountIsClosed.rejection.ts";
import { AccountList } from "../src/Account/AccountList.query.ts";
import { AccountNameClaimed } from "../src/Account/AccountNameClaimed.event.ts";
import { AccountNameFreed } from "../src/Account/AccountNameFreed.event.ts";
import { AccountNotFound } from "../src/Account/AccountNotFound.rejection.ts";
import {
  AccountClosed,
  AccountNotEmpty,
  CloseAccount,
} from "../src/Account/CloseAccount.command.ts";
import { EarmarkMoney } from "../src/Account/EarmarkMoney.command.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { EntryList } from "../src/Account/EntryList.query.ts";
import { MoveEarmark } from "../src/Account/MoveEarmark.command.ts";
import {
  AccountAlreadyOpen,
  AccountOpened,
  OpenAccount,
} from "../src/Account/OpenAccount.command.ts";
import { ReconcileAccount } from "../src/Account/ReconcileAccount.command.ts";
import { RecordMoneyIn } from "../src/Account/RecordMoneyIn.command.ts";
import { MoneyOutRecorded, RecordMoneyOut } from "../src/Account/RecordMoneyOut.command.ts";
import { ReleaseEarmark } from "../src/Account/ReleaseEarmark.command.ts";
import { RenameAccount } from "../src/Account/RenameAccount.command.ts";
import { ReverseEntry } from "../src/Account/ReverseEntry.command.ts";
import { ReverseTransfer } from "../src/Account/ReverseTransfer.command.ts";
import { SeveralAccountsMatch } from "../src/Account/SeveralAccountsMatch.rejection.ts";
import {
  TransferMoney,
  TransferReceived,
  TransferSent,
} from "../src/Account/TransferMoney.command.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { NameChanged } from "../src/NameChanged.rejection.ts";
import { NotOwner } from "../src/NotOwner.rejection.ts";
import {
  agent,
  ana,
  as,
  ben,
  cash,
  created,
  given,
  givenBucket,
  givenTithesInSavings,
  handlers,
  listed,
  nameOf,
  opened,
  savings,
  noTimeZone,
  throughAgent,
  tithes,
  trip,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const entry = { date: "2026-01-15", userId: ana, agentId: agent };
const inSavings = (place: number) => EntryId.make(`${savings.id}:${place}`);
const inCash = (place: number) => EntryId.make(`${cash.id}:${place}`);
const request = { accountId: savings.id, ownerId: ana, currentName: "BPI Savings" };
const closed = new AccountClosed({ userId: ana, agentId: agent });
const freed = new AccountNameFreed({ accountId: savings.id });
const spent = (amount: number, balanceAfter: number) =>
  new MoneyOutRecorded({ ...entry, amount, balanceAfter });
const anaAsks = [as(ana), throughAgent, noTimeZone] as const;

const givenSavings = [
  Story.clock("2026-01-20T08:00:00Z"),
  ...given(savings, new AccountOpened(opened)),
] as const;
const givenEmpty = [...givenSavings, Story.given(savings, spent(150_050, 0))] as const;
const givenClosed = [
  ...givenEmpty,
  Story.given(savings, closed),
  Story.given(nameOf(ana, "BPI Savings"), freed),
] as const;

it.effect("an empty account closes, leaves the list and can still be read with its entries", () => {
  const shown = { ...listed, balance: 0, unallocated: 0, closed: true };
  return story(
    ...givenEmpty,
    ...anaAsks,
    Story.when(new CloseAccount(request)),
    Story.then(savings, closed),
    Story.then(nameOf(ana, "BPI Savings"), freed),
    Story.query(AccountList, {}, []),
    Story.query(AccountList, { includeClosed: true }, [shown]),
    Story.query(AccountDetails, { account: savings.id }, shown),
    Story.query(AccountDetails, { account: "bpi savings" }, shown),
    Story.query(EntryList, { account: savings.id }, ({ entries }) => {
      expect(entries.map(({ kind }) => kind)).toEqual(["moneyOut", "openingBalance"]);
    }),
  );
});

it.effect("an account that still holds money can't close, and the refusal says how much", () =>
  story(
    ...givenSavings,
    ...anaAsks,
    Story.when(new CloseAccount(request)),
    Story.rejected(new AccountNotEmpty({ balance: 150_050, earmarks: [] })),
    Story.then(savings),
  ),
);

it.effect(
  "an account at zero that still has earmarks can't close, and the refusal lists them",
  () =>
    story(
      ...givenSavings,
      ...givenTithesInSavings,
      Story.given(savings, spent(150_050, 0)),
      ...anaAsks,
      Story.when(new CloseAccount(request)),
      Story.rejected(
        new AccountNotEmpty({ balance: 0, earmarks: [{ bucketId: tithes.id, amount: 140_000 }] }),
      ),
      Story.then(savings),
    ),
);

it.effect("a closed account's name can be used again, and then finds the open one", () =>
  story(
    ...givenClosed,
    ...anaAsks,
    Story.when(
      new OpenAccount({
        accountId: cash.id,
        ownerId: ana,
        name: "BPI Savings",
        currency: "PHP",
        openingBalance: 5,
        date: "2026-01-15",
      }),
    ),
    Story.then(cash, new AccountOpened({ ...opened, openingBalance: 5, date: "2026-01-15" })),
    Story.then(nameOf(ana, "BPI Savings"), new AccountNameClaimed({ accountId: cash.id })),
    Story.query(AccountDetails, { account: "BPI Savings" }, { accountId: cash.id, closed: false }),
    Story.query(AccountDetails, { account: savings.id }, { accountId: savings.id, closed: true }),
  ),
);

it.effect(
  "a name that only closed accounts had finds one, or lists them when there are several",
  () =>
    story(
      ...givenClosed,
      ...given(cash, new AccountOpened({ ...opened, openingBalance: 0 })),
      Story.given(cash, closed),
      Story.given(nameOf(ana, "BPI Savings"), new AccountNameFreed({ accountId: cash.id })),
      as(ana),
      Story.query(AccountDetails, { account: "BPI Savings" }),
      Story.rejected(
        new SeveralAccountsMatch({
          account: "BPI Savings",
          matches: [
            { accountId: savings.id, name: "BPI Savings" },
            { accountId: cash.id, name: "BPI Savings" },
          ],
        }),
      ),
      Story.query(AccountDetails, { account: "BPI" }),
      Story.rejected(new AccountNotFound({ account: "BPI", similar: [] })),
    ),
);

it.effect("a closed account's ID can't be used for a new account", () =>
  story(
    ...givenClosed,
    ...anaAsks,
    Story.when(
      new OpenAccount({
        accountId: savings.id,
        ownerId: ana,
        name: "New",
        currency: "PHP",
        openingBalance: 0,
        date: "2026-01-15",
      }),
    ),
    Story.rejected(new AccountAlreadyOpen({ accountId: savings.id })),
    Story.then(savings),
  ),
);

const money = { accountId: savings.id, amount: 1, date: "2026-01-15" };
for (const [what, command] of [
  ["money in", new RecordMoneyIn(money)],
  ["money out", new RecordMoneyOut(money)],
  [
    "a reconciliation",
    new ReconcileAccount({ accountId: savings.id, balance: 0, date: "2026-01-20" }),
  ],
  ["an earmark", new EarmarkMoney({ ...money, bucketId: tithes.id })],
  ["a release", new ReleaseEarmark({ ...money, bucketId: tithes.id })],
  ["an earmark move", new MoveEarmark({ ...money, fromBucketId: tithes.id, toBucketId: trip.id })],
  [
    "a transfer from it",
    new TransferMoney({
      fromAccountId: savings.id,
      toAccountId: cash.id,
      amount: 1,
      date: "2026-01-15",
    }),
  ],
  [
    "a transfer to it",
    new TransferMoney({
      fromAccountId: cash.id,
      toAccountId: savings.id,
      amount: 1,
      date: "2026-01-15",
    }),
  ],
  ["a reversal", new ReverseEntry({ entryId: inSavings(2) })],
  ["a new name", new RenameAccount({ ...request, name: "Other" })],
  ["another closing", new CloseAccount(request)],
] as const) {
  it.effect(`a closed account takes nothing new: ${what} is refused`, () =>
    story(
      ...givenClosed,
      ...given(cash, new AccountOpened({ ...opened, name: "Cash" })),
      ...givenBucket(tithes, new BucketCreated(created)),
      ...givenBucket(trip, new BucketCreated({ ...created, name: "Trip" })),
      ...anaAsks,
      Story.when(command),
      Story.rejected(new AccountIsClosed({ accountId: savings.id })),
      Story.then(savings),
      Story.then(cash),
    ),
  );
}

for (const [from, input] of [
  ["closed", { entryId: inSavings(2), otherEntryId: inCash(2) }],
  ["open", { entryId: inCash(2), otherEntryId: inSavings(2) }],
] as const) {
  it.effect(
    `a transfer can't be reversed from its ${from} side once either account is closed`,
    () =>
      story(
        ...givenSavings,
        ...given(cash, new AccountOpened({ ...opened, name: "Cash", openingBalance: 0 })),
        Story.given(
          savings,
          new TransferSent({
            ...entry,
            amount: 150_050,
            balanceAfter: 0,
            otherSide: { entryId: inCash(2), accountId: cash.id, amount: 150_050 },
          }),
          closed,
        ),
        Story.given(
          cash,
          new TransferReceived({
            ...entry,
            amount: 150_050,
            balanceAfter: 150_050,
            otherSide: { entryId: inSavings(2), accountId: savings.id, amount: 150_050 },
          }),
        ),
        ...anaAsks,
        Story.when(new ReverseTransfer(input)),
        Story.rejected(new AccountIsClosed({ accountId: savings.id })),
        Story.then(savings),
        Story.then(cash),
      ),
  );
}

it.effect("closing an account by a name it no longer has is refused with its name now", () =>
  story(
    ...givenEmpty,
    ...anaAsks,
    Story.when(new CloseAccount({ ...request, currentName: "Wallet" })),
    Story.rejected(new NameChanged({ name: "BPI Savings" })),
    Story.then(savings),
  ),
);

it.effect(
  "closing or using someone else's closed account is refused as if it did not exist",
  () => {
    const notFound = new AccountNotFound({ account: savings.id, similar: [] });
    return story(
      ...givenClosed,
      as(ben),
      throughAgent,
      noTimeZone,
      Story.when(new CloseAccount({ ...request, ownerId: ben })),
      Story.rejected(notFound),
      Story.when(new CloseAccount(request)),
      Story.rejected(new NotOwner()),
      Story.when(new RecordMoneyIn(money)),
      Story.rejected(notFound),
      Story.query(AccountDetails, { account: savings.id }),
      Story.rejected(notFound),
      Story.query(AccountList, { includeClosed: true }, []),
      Story.then(savings),
    );
  },
);

it.effect("closing an account again with the same request ID records nothing new", () =>
  story(
    ...givenEmpty,
    ...anaAsks,
    Story.when(new CloseAccount(request), { commandId: "request-1" }),
    Story.replied({ command: "CloseAccount", input: {} }),
    Story.then(savings, closed),
    Story.then(nameOf(ana, "BPI Savings"), freed),
    Story.when(new CloseAccount(request), { commandId: "request-1" }),
    Story.replied({ command: "CloseAccount", input: {} }),
    Story.then(savings),
  ),
);
