import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountNotFound } from "../src/Account/AccountNotFound.rejection.ts";
import { MoneyEarmarked } from "../src/Account/EarmarkMoney.command.ts";
import { EarmarkReleased } from "../src/Account/EarmarkReleased.event.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyInRecorded } from "../src/Account/RecordMoneyIn.command.ts";
import { MoneyOutRecorded } from "../src/Account/RecordMoneyOut.command.ts";
import { AccountRenamed } from "../src/Account/RenameAccount.command.ts";
import { NamedEntryList } from "../src/Activity/NamedEntryList.query.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { InvalidCursor } from "../src/InvalidCursor.rejection.ts";
import { MemberLeft } from "../src/Sharing/MemberLeft.event.ts";
import {
  agent,
  ana,
  as,
  ben,
  cal,
  created,
  firstDebt,
  given,
  givenBucket,
  handlers,
  opened,
  savings,
  tithes,
  usedIn,
} from "./fixtures.ts";
import { anaAsks, bensBucket, bensEmail, benIs, givenSharedSavings } from "./sharing.ts";

const story = Story.make(Buckit, { layer: handlers });
const accountId = savings.id;
const inSavings = (place: number) => EntryId.make(`${accountId}:${place}`);
const byAna = { userId: ana, agentId: agent };
const byBen = { userId: ben, agentId: agent };
const recordedAt = "2026-01-20T08:00:00.000Z";
const savingsNow = { accountId, name: "Main", currency: opened.currency, decimals: 2 };

const history = [
  Story.clock(recordedAt),
  ...given(savings, new AccountOpened(opened)),
  ...givenBucket(tithes, new BucketCreated(created)),
  Story.given(
    savings,
    new MoneyInRecorded({ ...byAna, amount: 50_000, balanceAfter: 200_050, date: "2026-01-19" }),
    new MoneyEarmarked({
      ...byAna,
      bucketId: tithes.id,
      amount: 500,
      heldAfter: 500,
      earmarkedAfter: 500,
      date: "2026-01-15",
      note: "For Sunday",
    }),
    new AccountRenamed({ ...byAna, name: "Main" }),
  ),
  Story.given(tithes, usedIn(savings)),
  as(ana),
] as const;

it.effect("an account's entries show the names things have now, by the date they happened", () =>
  story(
    ...history,
    Story.query(NamedEntryList, { accountId }, ({ entries, cursor }) => {
      const common = { ...byAna, account: savingsNow, recordedAt };
      expect(entries).toEqual([
        { ...common, entryId: inSavings(2), kind: "moneyIn", amount: 50_000, date: "2026-01-19" },
        {
          ...common,
          entryId: inSavings(3),
          kind: "earmark",
          amount: 500,
          earmark: { bucketId: tithes.id, name: "Tithes", change: 500 },
          date: "2026-01-15",
          note: "For Sunday",
        },
        {
          ...common,
          entryId: inSavings(1),
          kind: "openingBalance",
          amount: 150_050,
          date: "2025-12-31",
        },
      ]);
      expect(cursor).toBeNull();
    }),
  ),
);

it.effect("they are read a page at a time", () =>
  story(
    ...history,
    Story.query(
      NamedEntryList,
      { accountId },
      ({ entries, cursor }) => {
        expect(entries.map(({ entryId }) => entryId)).toEqual([inSavings(2), inSavings(3)]);
        expect(cursor).toBe("2026-01-15:3");
      },
      { take: 2 },
    ),
    Story.query(
      NamedEntryList,
      { accountId },
      ({ entries, cursor }) => {
        expect(entries.map(({ entryId }) => entryId)).toEqual([inSavings(1)]);
        expect(cursor).toBeNull();
      },
      { take: 2, after: "2026-01-15:3" },
    ),
    Story.query(NamedEntryList, { accountId }, undefined, { after: "next" }),
    Story.rejected(new InvalidCursor({ cursor: "next" })),
  ),
);

it.effect("someone who isn't on the account doesn't find it", () =>
  story(
    ...history,
    as(ben),
    Story.query(NamedEntryList, { accountId }),
    Story.rejected(new AccountNotFound({ account: accountId, similar: [] })),
  ),
);

it.effect("what isn't shared with the reader stays private, and so does its note", () =>
  story(
    Story.clock(recordedAt),
    ...givenSharedSavings,
    ...givenBucket(
      bensBucket,
      new BucketCreated({ ...created, ownerId: ben, userId: ben, name: "Secret gift" }),
    ),
    Story.given(
      savings,
      new MoneyEarmarked({
        ...byBen,
        bucketId: bensBucket.id,
        amount: 500,
        heldAfter: 500,
        earmarkedAfter: 500,
        date: "2026-01-15",
        note: "Don't tell Ana",
      }),
      new MoneyOutRecorded({
        ...byBen,
        amount: 700,
        balanceAfter: 149_350,
        debt: { debtId: firstDebt.id, entryId: EntryId.make(`${firstDebt.id}:2`), amount: 700 },
        date: "2026-01-16",
      }),
    ),
    ...anaAsks,
    Story.query(NamedEntryList, { accountId }, ({ entries }) => {
      const [debt, earmark] = entries;
      expect(debt?.privateDebt).toBe(true);
      expect(debt?.debt).toBeUndefined();
      expect(earmark?.earmark).toEqual({ bucketId: bensBucket.id, private: true, change: 500 });
      expect(earmark?.madeBy).toEqual(benIs);
      expect(JSON.stringify(entries)).not.toContain("Secret gift");
      expect(JSON.stringify(entries)).not.toContain("Don't tell Ana");
    }),
  ),
);

const release = {
  agentId: agent,
  bucketId: tithes.id,
  amount: 100,
  heldAfter: 0,
  earmarkedAfter: 0,
  date: "2026-01-17",
};

it.effect("someone who left is still named, and someone who was never on the account isn't", () =>
  story(
    Story.clock(recordedAt),
    ...givenSharedSavings,
    Story.given(
      savings,
      new EarmarkReleased({ ...release, userId: ben }),
      new MemberLeft({ ...byBen, accountId, memberId: ben, email: bensEmail }),
      new EarmarkReleased({ ...release, userId: cal }),
    ),
    ...anaAsks,
    Story.query(NamedEntryList, { accountId }, ({ entries }) => {
      expect(entries.map(({ userId, madeBy }) => [userId, madeBy?.name])).toEqual([
        [cal, undefined],
        [ben, "Ben"],
        [ana, undefined],
      ]);
    }),
  ),
);
