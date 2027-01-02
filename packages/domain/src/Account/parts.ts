import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { type Purpose, PurposeKey, purposeKey } from "../Purpose.ts";
import { addedList, type HasMembers, isOn } from "../Sharing/members.ts";
import { UserId } from "../User.id.ts";

/** What an entry did to the part of an earmark that one user set aside. */
const PartChange = Schema.Struct({ userId: UserId, change: Amount });
type PartChanges = ReadonlyArray<typeof PartChange.Type>;

/** Left out when it is all the part of the user who made the entry. */
export const partsField = {
  parts: Schema.optionalKey(Schema.Array(PartChange)).annotate({
    description:
      "Whose part of the earmark it changed, and by how much. Left out when it was only that of the user who made the entry.",
  }),
};

/**
 * What an account remembers of who set money aside in it. Only the parts of users other than the one
 * who opened it are kept: the rest of an earmark is that user's. So an account that was never shared
 * keeps nothing here, and neither does one stored before there was sharing.
 */
export const partsKept = {
  /** Who opened it, or null while that is the owner. */
  openerId: Schema.NullOr(UserId).pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed(null))),
  others: addedList(Schema.Struct({ purpose: PurposeKey, userId: UserId, amount: Amount })),
};

interface KeepsParts extends HasMembers {
  readonly openerId: UserId | null;
  readonly others: ReadonlyArray<{
    readonly purpose: PurposeKey;
    readonly userId: UserId;
    readonly amount: number;
  }>;
}

export const openerOf = ({ ownerId, openerId }: KeepsParts): UserId => openerId ?? ownerId;

/** What each user set aside of what a bucket or goal holds in the account. */
export const partsOf = (account: KeepsParts, purpose: Purpose, held: number) => {
  const key = purposeKey(purpose);
  const others = account.others.filter((part) => part.purpose === key);
  const rest = others.reduce((left, { amount }) => left - amount, held);
  return [
    ...(rest === 0 ? [] : [{ userId: openerOf(account), amount: rest }]),
    ...others.map(({ userId, amount }) => ({ userId, amount })),
  ];
};

/** What one user set aside of that. */
export const partOfUser = (
  account: KeepsParts,
  purpose: Purpose,
  held: number,
  userId: UserId,
): number => {
  const part = partsOf(account, purpose, held).find((one) => one.userId === userId);
  return part?.amount ?? 0;
};

/** How much of it a user can move somewhere else: all that the account's owner sees, or their own part. */
export const movablePart = (
  account: KeepsParts,
  purpose: Purpose,
  held: number,
  userId: UserId,
): number => (account.ownerId === userId ? held : partOfUser(account, purpose, held, userId));

/** Whether a user can move this much of it somewhere else. */
export const canMove = (
  ...[amount, ...part]: [number, ...Parameters<typeof movablePart>]
): boolean => amount <= movablePart(...part);

/** The changes as an entry of this user has them. */
export const partsBy = (parts: PartChanges, userId: UserId): { readonly parts?: PartChanges } => {
  const changed = parts.filter(({ change }) => change !== 0);
  return changed.every((part) => part.userId === userId) ? {} : { parts: changed };
};

/** Whether taking an amount out of an earmark leaves the others' parts alone. */
export const isOwnEnough = (
  ...[account, purpose, held, userId, amount]: [...Parameters<typeof partOfUser>, number]
): boolean => amount <= partOfUser(account, purpose, held, userId);

/** What it takes from each part: first from the user's own, then from the others'. */
export const partsTaken = (
  account: KeepsParts,
  purpose: Purpose,
  held: number,
  userId: UserId,
  amount: number,
): PartChanges => {
  const parts = partsOf(account, purpose, held);
  const ownFirst = [
    ...parts.filter((part) => part.userId === userId),
    ...parts.filter((part) => part.userId !== userId),
  ];
  let left = amount;
  return ownFirst.flatMap((part) => {
    const change = Math.min(part.amount, left);
    left -= change;
    return change === 0 ? [] : [{ userId: part.userId, change: 0 - change }];
  });
};

/** Gives back what reversing these changes does to each part, as far as it can. */
export const partsReversed = (
  account: KeepsParts,
  purpose: Purpose,
  held: number,
  changes: PartChanges,
): PartChanges =>
  changes.map(({ userId, change }) => {
    const wanted = 0 - change;
    if (wanted < 0) {
      const most = partOfUser(account, purpose, held, userId);
      return { userId, change: Math.max(wanted, 0 - most) };
    }
    // Someone who left the account holds nothing in it, so what would be theirs stays unallocated.
    return { userId, change: isOn(account, userId) ? wanted : 0 };
  });

/** What the account remembers of the others' parts once an entry of this user changed some. */
export const withParts = (
  account: KeepsParts,
  {
    purpose,
    change,
    parts = [],
    userId,
  }: {
    readonly purpose: Purpose;
    readonly change: number;
    readonly parts?: PartChanges | undefined;
    readonly userId: UserId;
  },
): KeepsParts["others"] => {
  const key = purposeKey(purpose);
  const opener = openerOf(account);
  let others = account.others;
  for (const one of parts.length === 0 ? [{ userId, change }] : parts) {
    if (one.userId === opener) continue;
    const isIt = (part: (typeof others)[number]) =>
      part.purpose === key && part.userId === one.userId;
    const amount = (others.find(isIt)?.amount ?? 0) + one.change;
    others = [
      ...others.filter((part) => !isIt(part)),
      ...(amount === 0 ? [] : [{ purpose: key, userId: one.userId, amount }]),
    ];
  }
  return others;
};
