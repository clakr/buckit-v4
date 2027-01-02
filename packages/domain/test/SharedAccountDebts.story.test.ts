import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { EntryId } from "../src/Account/Entry.id.ts";
import { EntryList } from "../src/Account/EntryList.query.ts";
import { NotMakerOrOwner } from "../src/Account/NotMakerOrOwner.rejection.ts";
import { MoneyInRecorded } from "../src/Account/RecordMoneyIn.command.ts";
import { MoneyOutRecorded } from "../src/Account/RecordMoneyOut.command.ts";
import {
  EntryIsForDebt,
  EntryNotFound,
  ReverseEntry,
} from "../src/Account/ReverseEntry.command.ts";
import { ActivityLog } from "../src/Activity/ActivityLog.query.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { ContactCreated } from "../src/Contact/CreateContact.command.ts";
import { DebtPaid, PayDebt } from "../src/Debt/PayDebt.command.ts";
import { ReverseDebtEntry } from "../src/Debt/ReverseDebtEntry.command.ts";
import { DebtStarted } from "../src/Debt/StartDebt.command.ts";
import { DistributeMoney, MoneyDistributed } from "../src/Distribution/DistributeMoney.command.ts";
import { ReverseDistribution } from "../src/Distribution/ReverseDistribution.command.ts";
import {
  agent,
  ben,
  carla,
  createdContact,
  firstDebt,
  givenContact,
  handlers,
  savings,
  startedDebt,
  tithes,
  usedIn,
} from "./fixtures.ts";
import { anaAsks, benAsks, benIs, givenSharedSavings, givenSharedTithes } from "./sharing.ts";

const story = Story.make(Buckit, { layer: handlers });
const date = "2026-01-15";
const byBen = { userId: ben, agentId: agent, date };
const inSavings = (place: number) => EntryId.make(`${savings.id}:${place}`);
const inDebt = (place: number) => EntryId.make(`${firstDebt.id}:${place}`);

/** Ben owes PHP 1,000.00 to Carla, whom only he knows, and is on Ana's savings. */
const givenBensDebt = [
  Story.clock("2026-01-20T08:00:00Z"),
  ...givenSharedSavings,
  ...givenContact(carla, new ContactCreated({ ...createdContact, ownerId: ben, userId: ben })),
  Story.given(
    firstDebt,
    new DebtStarted({ ...startedDebt, direction: "owedByUser", ownerId: ben, userId: ben }),
  ),
] as const;

const paidOut = new MoneyOutRecorded({
  ...byBen,
  amount: 20_000,
  balanceAfter: 130_050,
  debt: { debtId: firstDebt.id, entryId: inDebt(2), amount: 20_000 },
});
const paid = new DebtPaid({
  ...byBen,
  debtId: firstDebt.id,
  ownerId: ben,
  amount: 20_000,
  outstandingAfter: 80_000,
  otherSide: { accountId: savings.id, entryId: inSavings(4), amount: 20_000 },
});

it.effect(
  "a member pays their own debt through a shared account, and the others see it as private",
  () =>
    story(
      ...givenBensDebt,
      ...benAsks,
      Story.when(
        new PayDebt({
          debtId: firstDebt.id,
          amount: 20_000,
          account: { accountId: savings.id },
          date,
        }),
      ),
      Story.then(firstDebt, paid),
      Story.then(savings, paidOut),
      ...anaAsks,
      Story.query(ActivityLog, {}, ({ entries: [newest] }) => {
        expect(newest?.kind).toBe("moneyOut");
        expect(newest?.amount).toBe(20_000);
        expect(newest?.madeBy).toEqual(benIs);
        expect(newest?.privateDebt).toBe(true);
        expect(newest?.debt).toBeUndefined();
        expect(JSON.stringify(newest)).not.toContain("Carla");
      }),
    ),
);

it.effect("only the user whose debt it is reverses it, not even the account's owner", () =>
  story(
    ...givenBensDebt,
    Story.given(savings, paidOut),
    Story.given(firstDebt, paid),
    ...anaAsks,
    Story.when(new ReverseEntry({ entryId: inSavings(4) })),
    Story.rejected(new EntryIsForDebt({ entryId: inSavings(4), debtEntryId: inDebt(2) })),
    Story.when(new ReverseDebtEntry({ entryId: inDebt(2), accountEntryId: inSavings(4) })),
    Story.rejected(new EntryNotFound({ entryId: inDebt(2) })),
  ),
);

const distributed = new MoneyDistributed({
  ...byBen,
  amount: 30_000,
  earmarks: [{ bucketId: tithes.id, amount: 10_000, heldAfter: 10_000 }],
  debts: [{ debtId: firstDebt.id, amount: 20_000, entryId: inDebt(2) }],
  balanceAfter: 130_050,
  earmarkedAfter: 10_000,
});

it.effect(
  "a member distributes money on a shared account to a shared bucket and their own debt",
  () =>
    story(
      ...givenBensDebt,
      ...givenSharedTithes,
      ...benAsks,
      Story.when(
        new DistributeMoney({
          accountId: savings.id,
          amount: 30_000,
          recordMoneyIn: false,
          earmarks: [{ bucketId: tithes.id, amount: 10_000 }],
          debts: [{ debtId: firstDebt.id, amount: 20_000 }],
          date,
        }),
      ),
      Story.then(savings, distributed),
      Story.then(firstDebt, paid),
      Story.then(tithes, usedIn(savings)),
      ...anaAsks,
      Story.query(ActivityLog, {}, ({ entries }) => {
        const entry = entries.find(({ kind }) => kind === "distribution");
        expect(entry?.distribution?.debts[0]).toMatchObject({ amount: 20_000, private: true });
        expect(entry?.distribution?.earmarks[0]?.name).toBe("Tithes");
      }),
    ),
);

it.effect("the account's owner can't reverse a distribution that paid someone else's debt", () =>
  story(
    ...givenBensDebt,
    ...givenSharedTithes,
    Story.given(savings, distributed),
    Story.given(firstDebt, paid),
    Story.given(tithes, usedIn(savings)),
    ...anaAsks,
    Story.when(new ReverseDistribution({ entryId: inSavings(4), debtIds: [firstDebt.id] })),
    Story.rejected(new NotMakerOrOwner({ entryId: inSavings(4) })),
  ),
);

it.effect("a note is read only by those who may see all that the entry is about", () =>
  story(
    ...givenBensDebt,
    Story.given(
      savings,
      new MoneyInRecorded({ ...byBen, amount: 1_000, balanceAfter: 151_050, note: "For us both" }),
      new MoneyOutRecorded({ ...paidOut, balanceAfter: 131_050, note: "Carla hospital loan" }),
    ),
    ...anaAsks,
    Story.query(EntryList, { account: savings.id }, ({ entries }) => {
      expect(entries.map(({ note }) => note)).toEqual([undefined, "For us both", undefined]);
    }),
    Story.query(ActivityLog, {}, ({ entries }) => {
      expect(JSON.stringify(entries)).toContain("For us both");
      expect(JSON.stringify(entries)).not.toContain("hospital");
    }),
    ...benAsks,
    Story.query(EntryList, { account: savings.id }, ({ entries }) => {
      expect(entries[0]?.note).toBe("Carla hospital loan");
    }),
  ),
);
