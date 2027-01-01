import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { BalanceTooLarge } from "../src/Account/BalanceTooLarge.rejection.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { EntryList } from "../src/Account/EntryList.query.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyInRecorded } from "../src/Account/RecordMoneyIn.command.ts";
import { MoneyOutRecorded } from "../src/Account/RecordMoneyOut.command.ts";
import {
  EntryAlreadyReversed,
  EntryIsTransfer,
  EntryNotFound,
  EntryReversed,
  ReverseEntry,
} from "../src/Account/ReverseEntry.command.ts";
import { NotItsOtherSide, ReverseTransfer } from "../src/Account/ReverseTransfer.command.ts";
import { TransferReceived, TransferSent } from "../src/Account/TransferMoney.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { NoteTooLong } from "../src/NoteTooLong.rejection.ts";
import {
  agent,
  ana,
  as,
  ben,
  cash,
  forTithes,
  given,
  givenTithesInSavings,
  handlers,
  opened,
  openedDollars,
  savings,
  throughAgent,
  noTimeZone,
  tithes,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const entry = { date: "2026-01-15", userId: ana, agentId: agent };
const inSavings = (place: number) => EntryId.make(`${savings.id}:${place}`);
const inCash = (place: number) => EntryId.make(`${cash.id}:${place}`);

/** PHP 1,160.00 of the 1,500.50 in savings became USD 20.00, on top of the 100.00 in dollars. */
const givenTransfer = [
  Story.clock("2026-01-20T08:00:00Z"),
  ...given(savings, new AccountOpened(opened)),
  ...given(cash, new AccountOpened(openedDollars)),
  Story.given(
    savings,
    new TransferSent({
      ...entry,
      amount: 116_000,
      balanceAfter: 34_050,
      otherSide: { entryId: inCash(2), accountId: cash.id, amount: 2_000 },
    }),
  ),
  Story.given(
    cash,
    new TransferReceived({
      ...entry,
      amount: 2_000,
      balanceAfter: 12_000,
      otherSide: { entryId: inSavings(2), accountId: savings.id, amount: 116_000 },
    }),
  ),
] as const;
const anaAsks = [as(ana), throughAgent, noTimeZone] as const;

const reverse = new ReverseTransfer({ entryId: inSavings(2), otherEntryId: inCash(2) });
const givenBack = new EntryReversed({
  ...entry,
  reverses: inSavings(2),
  change: 116_000,
  balanceAfter: 150_050,
  otherSide: { entryId: inCash(3), accountId: cash.id, amount: -2_000 },
});
const takenBack = new EntryReversed({
  ...entry,
  reverses: inCash(2),
  change: -2_000,
  balanceAfter: 10_000,
  otherSide: { entryId: inSavings(3), accountId: savings.id, amount: 116_000 },
});

it.effect(
  "reversing a transfer reverses both sides, each by its own amount and on the transfer's date",
  () =>
    story(
      ...givenTransfer,
      ...anaAsks,
      Story.when(reverse),
      Story.then(savings, givenBack),
      Story.then(cash, takenBack),
      Story.query(AccountDetails, { account: savings.id }, { balance: 150_050 }),
      Story.query(AccountDetails, { account: cash.id }, { balance: 10_000 }),
      Story.query(EntryList, { account: cash.id }, ({ entries: [latest] }) => {
        expect(latest).toMatchObject({
          entryId: inCash(3),
          kind: "reversal",
          amount: -2_000,
          reverses: inCash(2),
          otherSide: { entryId: inSavings(3), accountId: savings.id, amount: 116_000 },
        });
      }),
    ),
);

it.effect("a transfer can be reversed from the account that received it", () =>
  story(
    ...givenTransfer,
    ...anaAsks,
    Story.when(new ReverseTransfer({ entryId: inCash(2), otherEntryId: inSavings(2) })),
    Story.then(savings, givenBack),
    Story.then(cash, takenBack),
  ),
);

for (const [entryId, otherEntryId] of [
  [inSavings(2), inCash(2)],
  [inCash(2), inSavings(2)],
] as const) {
  it.effect(
    `one side of a transfer can't be reversed alone, and "${entryId}" is refused with the other`,
    () =>
      story(
        ...givenTransfer,
        ...anaAsks,
        Story.when(new ReverseEntry({ entryId })),
        Story.rejected(new EntryIsTransfer({ entryId, otherEntryId })),
        Story.then(savings),
        Story.then(cash),
      ),
  );
}

it.effect("reversing a transfer can leave the account that received it overdrawn", () =>
  story(
    ...givenTransfer,
    Story.given(cash, new MoneyOutRecorded({ ...entry, amount: 12_000, balanceAfter: 0 })),
    ...anaAsks,
    Story.when(reverse),
    Story.then(
      savings,
      new EntryReversed({
        ...givenBack,
        otherSide: { entryId: inCash(4), accountId: cash.id, amount: -2_000 },
      }),
    ),
    Story.then(cash, new EntryReversed({ ...takenBack, balanceAfter: -2_000 })),
    Story.query(AccountDetails, { account: cash.id }, { balance: -2_000, overdrawn: true }),
  ),
);

it.effect("a transfer can be reversed once, from whichever side", () =>
  story(
    ...givenTransfer,
    Story.given(savings, givenBack),
    Story.given(cash, takenBack),
    ...anaAsks,
    Story.when(reverse),
    Story.rejected(new EntryAlreadyReversed({ entryId: inSavings(2), reversedBy: inSavings(3) })),
    Story.when(new ReverseTransfer({ entryId: inCash(2), otherEntryId: inSavings(2) })),
    Story.rejected(new EntryAlreadyReversed({ entryId: inCash(2), reversedBy: inCash(3) })),
    Story.then(savings),
    Story.then(cash),
  ),
);

it.effect("reversing the reversal of a transfer brings both sides back, and never one alone", () =>
  story(
    ...givenTransfer,
    Story.given(savings, givenBack),
    Story.given(cash, takenBack),
    ...anaAsks,
    Story.when(new ReverseEntry({ entryId: inCash(3) })),
    Story.rejected(new EntryIsTransfer({ entryId: inCash(3), otherEntryId: inSavings(3) })),
    Story.when(new ReverseTransfer({ entryId: inCash(3), otherEntryId: inSavings(3) })),
    Story.then(
      savings,
      new EntryReversed({
        ...entry,
        reverses: inSavings(3),
        change: -116_000,
        balanceAfter: 34_050,
        otherSide: { entryId: inCash(4), accountId: cash.id, amount: 2_000 },
      }),
    ),
    Story.then(
      cash,
      new EntryReversed({
        ...entry,
        reverses: inCash(3),
        change: 2_000,
        balanceAfter: 12_000,
        otherSide: { entryId: inSavings(4), accountId: savings.id, amount: -116_000 },
      }),
    ),
  ),
);

for (const [entryId, otherEntryId] of [
  [inSavings(2), inCash(1)],
  [inSavings(1), inCash(2)],
  [inSavings(1), inCash(1)],
  [inSavings(2), inSavings(2)],
] as const) {
  it.effect(
    `"${entryId}" and "${otherEntryId}" are refused because they aren't two sides of one transfer`,
    () =>
      story(
        ...givenTransfer,
        ...anaAsks,
        Story.when(new ReverseTransfer({ entryId, otherEntryId })),
        Story.rejected(new NotItsOtherSide({ entryId, otherEntryId })),
        Story.then(savings),
        Story.then(cash),
      ),
  );
}

for (const [entryId, otherEntryId, missing] of [
  [inSavings(9), inCash(2), inSavings(9)],
  [inSavings(2), inCash(9), inCash(9)],
] as const) {
  it.effect(`a transfer's reversal is refused when the user has no entry "${missing}"`, () =>
    story(
      ...givenTransfer,
      ...anaAsks,
      Story.when(new ReverseTransfer({ entryId, otherEntryId })),
      Story.rejected(new EntryNotFound({ entryId: missing })),
      Story.then(savings),
      Story.then(cash),
    ),
  );
}

it.effect("reversing someone else's transfer is refused as if it did not exist", () =>
  story(
    ...givenTransfer,
    as(ben),
    throughAgent,
    noTimeZone,
    Story.when(reverse),
    Story.rejected(new EntryNotFound({ entryId: inSavings(2) })),
    Story.when(new ReverseEntry({ entryId: inSavings(2) })),
    Story.rejected(new EntryNotFound({ entryId: inSavings(2) })),
    Story.then(savings),
    Story.then(cash),
  ),
);

it.effect("a transfer's reversal is refused when either balance would become inexact", () =>
  story(
    ...givenTransfer,
    Story.given(
      savings,
      new MoneyInRecorded({
        ...entry,
        amount: Number.MAX_SAFE_INTEGER - 34_050,
        balanceAfter: Number.MAX_SAFE_INTEGER,
      }),
    ),
    ...anaAsks,
    Story.when(reverse),
    Story.rejected(new BalanceTooLarge({ balance: Number.MAX_SAFE_INTEGER, amount: 116_000 })),
    Story.when(new ReverseTransfer({ entryId: inCash(2), otherEntryId: inSavings(2) })),
    Story.rejected(new BalanceTooLarge({ balance: Number.MAX_SAFE_INTEGER, amount: 116_000 })),
    Story.then(savings),
    Story.then(cash),
  ),
);

it.effect("a transfer's reversal takes a note of at most 500 characters", () =>
  story(
    ...givenTransfer,
    ...anaAsks,
    Story.when(new ReverseTransfer({ ...reverse, note: "a".repeat(501) })),
    Story.rejected(new NoteTooLong({ longest: 500 })),
    Story.then(savings),
    Story.then(cash),
  ),
);

it.effect(
  "a transfer's reversal answers with what it recorded, and sending it again records nothing new",
  () => {
    const noted = new ReverseTransfer({
      entryId: inSavings(2),
      otherEntryId: inCash(2),
      note: "Never happened",
    });
    const recorded = {
      command: "ReverseTransfer",
      input: { entryId: inSavings(2), otherEntryId: inCash(2), note: "Never happened" },
      notTakenBack: 0,
      otherNotTakenBack: 0,
    };
    return story(
      ...givenTransfer,
      ...anaAsks,
      Story.when(noted, { commandId: "request-1" }),
      Story.replied(recorded),
      Story.then(savings, new EntryReversed({ ...givenBack, note: "Never happened" })),
      Story.then(cash, new EntryReversed({ ...takenBack, note: "Never happened" })),
      Story.when(noted, { commandId: "request-1" }),
      Story.replied(recorded),
      Story.then(savings),
      Story.then(cash),
    );
  },
);

const earmark = (change: number, heldAfter: number) => ({
  bucketId: tithes.id,
  change,
  heldAfter,
  earmarkedAfter: heldAfter,
});

/** The same transfer, which moved tithes: 1,160.00 of the 1,400.00 in savings became USD 20.00. */
const givenTithesTransfer = [
  Story.clock("2026-01-20T08:00:00Z"),
  ...given(savings, new AccountOpened(opened)),
  ...given(cash, new AccountOpened(openedDollars)),
  ...givenTithesInSavings,
  Story.given(
    savings,
    new TransferSent({
      ...entry,
      amount: 116_000,
      balanceAfter: 34_050,
      otherSide: { entryId: inCash(2), accountId: cash.id, amount: 2_000 },
      earmark: earmark(-116_000, 24_000),
    }),
  ),
  Story.given(
    cash,
    new TransferReceived({
      ...entry,
      amount: 2_000,
      balanceAfter: 12_000,
      otherSide: { entryId: inSavings(3), accountId: savings.id, amount: 116_000 },
      earmark: earmark(2_000, 2_000),
    }),
  ),
] as const;
const reverseTithes = new ReverseTransfer({ entryId: inSavings(3), otherEntryId: inCash(2) });
const tithesGivenBack = new EntryReversed({
  ...givenBack,
  reverses: inSavings(3),
  earmark: { ...earmark(116_000, 140_000), notTakenBack: 0 },
});
const tithesTakenBack = new EntryReversed({
  ...takenBack,
  otherSide: { entryId: inSavings(4), accountId: savings.id, amount: 116_000 },
  earmark: { ...earmark(-2_000, 0), notTakenBack: 0 },
});

it.effect("reversing a transfer that moved an earmark moves the earmark back", () =>
  story(
    ...givenTithesTransfer,
    ...anaAsks,
    Story.when(reverseTithes),
    Story.replied({
      command: "ReverseTransfer",
      input: { entryId: inSavings(3), otherEntryId: inCash(2) },
      notTakenBack: 0,
      otherNotTakenBack: 0,
    }),
    Story.then(savings, tithesGivenBack),
    Story.then(cash, tithesTakenBack),
    Story.query(
      AccountDetails,
      { account: savings.id },
      { balance: 150_050, unallocated: 10_050, earmarks: [forTithes(140_000)] },
    ),
    Story.query(
      AccountDetails,
      { account: cash.id },
      { balance: 10_000, unallocated: 10_000, earmarks: [] },
    ),
    Story.query(EntryList, { account: cash.id }, ({ entries: [latest] }) => {
      expect(latest).toMatchObject({
        kind: "reversal",
        earmark: { bucketId: tithes.id, change: -2_000 },
      });
    }),
  ),
);

for (const [side, input, missing] of [
  [
    "sent",
    { entryId: inSavings(3), otherEntryId: inCash(2) },
    { notTakenBack: 0, otherNotTakenBack: 1_500 },
  ],
  [
    "received",
    { entryId: inCash(2), otherEntryId: inSavings(3) },
    { notTakenBack: 1_500, otherNotTakenBack: 0 },
  ],
] as const) {
  it.effect(
    `reversing a transfer from the account that ${side} it takes back only what the bucket still holds, and gives back all it took`,
    () =>
      story(
        ...givenTithesTransfer,
        Story.given(
          cash,
          new MoneyOutRecorded({
            ...entry,
            amount: 1_500,
            balanceAfter: 10_500,
            earmark: earmark(-1_500, 500),
          }),
        ),
        ...anaAsks,
        Story.when(new ReverseTransfer(input)),
        Story.replied({ command: "ReverseTransfer", input, ...missing }),
        Story.then(
          savings,
          new EntryReversed({
            ...tithesGivenBack,
            otherSide: { entryId: inCash(4), accountId: cash.id, amount: -2_000 },
          }),
        ),
        Story.then(
          cash,
          new EntryReversed({
            ...tithesTakenBack,
            balanceAfter: 8_500,
            earmark: { ...earmark(-500, 0), notTakenBack: 1_500 },
          }),
        ),
        Story.query(AccountDetails, { account: savings.id }, { earmarks: [forTithes(140_000)] }),
        Story.query(AccountDetails, { account: cash.id }, { balance: 8_500, earmarks: [] }),
      ),
  );
}

it.effect(
  "reversing the reversal of a transfer that moved an earmark moves the earmark again",
  () =>
    story(
      ...givenTithesTransfer,
      Story.given(savings, tithesGivenBack),
      Story.given(cash, tithesTakenBack),
      ...anaAsks,
      Story.when(new ReverseTransfer({ entryId: inCash(3), otherEntryId: inSavings(4) })),
      Story.then(
        savings,
        new EntryReversed({
          ...entry,
          reverses: inSavings(4),
          change: -116_000,
          balanceAfter: 34_050,
          otherSide: { entryId: inCash(4), accountId: cash.id, amount: 2_000 },
          earmark: { ...earmark(-116_000, 24_000), notTakenBack: 0 },
        }),
      ),
      Story.then(
        cash,
        new EntryReversed({
          ...entry,
          reverses: inCash(3),
          change: 2_000,
          balanceAfter: 12_000,
          otherSide: { entryId: inSavings(5), accountId: savings.id, amount: -116_000 },
          earmark: { ...earmark(2_000, 2_000), notTakenBack: 0 },
        }),
      ),
    ),
);
