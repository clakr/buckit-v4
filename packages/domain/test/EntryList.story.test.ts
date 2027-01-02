import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountNotFound } from "../src/Account/AccountNotFound.rejection.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { EntryList } from "../src/Account/EntryList.query.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyInRecorded } from "../src/Account/RecordMoneyIn.command.ts";
import { MoneyOutRecorded, RecordMoneyOut } from "../src/Account/RecordMoneyOut.command.ts";
import { SeveralAccountsMatch } from "../src/Account/SeveralAccountsMatch.rejection.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { InvalidCursor } from "../src/InvalidCursor.rejection.ts";
import {
  agent,
  ana,
  as,
  ben,
  cash,
  given,
  handlers,
  opened,
  savings,
  throughAgent,
  noTimeZone,
  onPurpose,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const by = { userId: ana, agentId: agent };
const id = (place: number) => EntryId.make(`${savings.id}:${place}`);

const history = [
  Story.clock("2026-01-20T08:00:00Z"),
  ...given(savings, new AccountOpened(opened)),
  Story.given(
    savings,
    new MoneyInRecorded({ ...by, amount: 50_000, balanceAfter: 200_050, date: "2026-01-15" }),
    new MoneyOutRecorded({ ...by, amount: 18_000, balanceAfter: 182_050, date: "2026-01-19" }),
    new MoneyOutRecorded({ ...by, amount: 2_000, balanceAfter: 180_050, date: "2026-01-15" }),
  ),
  as(ana),
] as const;

it.effect("an account's entries are read newest first by the date they happened", () =>
  story(
    ...history,
    Story.query(EntryList, { account: "bpi savings" }, [
      { entryId: id(3), kind: "moneyOut", amount: 18_000, date: "2026-01-19" },
      { entryId: id(4), kind: "moneyOut", amount: 2_000, date: "2026-01-15" },
      { entryId: id(2), kind: "moneyIn", amount: 50_000, date: "2026-01-15" },
      { entryId: id(1), kind: "openingBalance", amount: 150_050, date: "2025-12-31" },
    ]),
  ),
);

it.effect("an entry shows its account, user, agent, dates and note", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    Story.clock("2026-01-20T08:30:00Z"),
    as(ana),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(
      new RecordMoneyOut({
        accountId: savings.id,
        amount: 18_000,
        date: "2026-01-19",
        note: "Lunch",
      }),
    ),
    Story.then(
      savings,
      new MoneyOutRecorded({
        ...by,
        amount: 18_000,
        balanceAfter: 132_050,
        date: "2026-01-19",
        note: "Lunch",
      }),
    ),
    Story.query(
      EntryList,
      { account: savings.id },
      [
        {
          entryId: id(2),
          accountId: savings.id,
          kind: "moneyOut",
          amount: 18_000,
          date: "2026-01-19",
          recordedAt: "2026-01-20T08:30:00.000Z",
          userId: ana,
          agentId: agent,
          note: "Lunch",
        },
      ],
      { take: 1 },
    ),
  ),
);

it.effect("entries are read a page at a time, and a page can end between entries of one date", () =>
  story(
    ...history,
    Story.query(
      EntryList,
      { account: savings.id },
      ({ entries, cursor }) => {
        expect(entries.map(({ entryId }) => entryId)).toEqual([id(3), id(4)]);
        expect(cursor).toBe("2026-01-15:4");
      },
      { take: 2 },
    ),
    Story.query(
      EntryList,
      { account: savings.id },
      ({ entries, cursor }) => {
        expect(entries.map(({ entryId }) => entryId)).toEqual([id(2), id(1)]);
        expect(cursor).toBeNull();
      },
      { take: 2, after: "2026-01-15:4" },
    ),
  ),
);

for (const cursor of ["", "next", "2026-01-15", "2026-01-15:x"]) {
  it.effect(`"${cursor}" is refused as a cursor`, () =>
    story(
      ...history,
      Story.query(EntryList, { account: savings.id }, undefined, { after: cursor }),
      Story.rejected(new InvalidCursor({ cursor })),
    ),
  );
}

it.effect("an account's entries leave out those of other accounts", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    ...given(cash, new AccountOpened({ ...opened, name: "Cash", openingBalance: 7 })),
    as(ana),
    Story.query(EntryList, { account: "Cash" }, [{ accountId: cash.id, amount: 7 }]),
  ),
);

it.effect("reading the entries of someone else's account is refused as if it did not exist", () =>
  story(
    ...history,
    as(ben),
    ...[savings.id, cash.id, "BPI Savings"].flatMap((account) => [
      Story.query(EntryList, { account }),
      Story.rejected(new AccountNotFound({ account, similar: [] })),
    ]),
  ),
);

it.effect("reading the entries of an account that several match is refused with the matches", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    ...given(cash, new AccountOpened({ ...opened, name: savings.id })),
    as(ana),
    Story.query(EntryList, { account: savings.id }),
    Story.rejected(
      new SeveralAccountsMatch({
        account: savings.id,
        matches: [
          { accountId: cash.id, name: savings.id },
          { accountId: savings.id, name: "BPI Savings" },
        ],
      }),
    ),
  ),
);
