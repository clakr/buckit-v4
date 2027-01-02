import { Story } from "@alchemy.run/domain/Story";
import { Account } from "../src/Account/Account.aggregate.ts";
import { AccountId } from "../src/Account/Account.id.ts";
import { MoneyEarmarked } from "../src/Account/EarmarkMoney.command.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { Bucket } from "../src/Bucket/Bucket.aggregate.ts";
import { BucketId } from "../src/Bucket/Bucket.id.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { MemberInvited } from "../src/Sharing/MemberInvited.event.ts";
import { MemberJoined } from "../src/Sharing/MemberJoined.event.ts";
import type { SharedThing } from "../src/Sharing/sharedThing.ts";
import type { UserId } from "../src/User.id.ts";
import {
  agent,
  ana,
  as,
  ben,
  created,
  given,
  givenBucket,
  notOnPurpose,
  noTimeZone,
  onPurpose,
  opened,
  savings,
  throughAgent,
  tithes,
  usedIn,
  withEmail,
} from "./fixtures.ts";

export const anaIs = { userId: ana, name: "Ana", email: "ana@example.com" };
export const benIs = { userId: ben, name: "Ben", email: "Ben@example.com" };
export const bensEmail = "ben@example.com";
export const calsEmail = "cal@example.com";

export const anaAsks = [
  as(ana),
  throughAgent,
  noTimeZone,
  onPurpose,
  withEmail(anaIs.email),
] as const;
export const benAsks = [
  as(ben),
  throughAgent,
  noTimeZone,
  onPurpose,
  withEmail(bensEmail),
] as const;
export const benAsksWithoutPurpose = [...benAsks, notOnPurpose] as const;

export const bensAccount = Account.ref(AccountId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7a03"));
export const bensBucket = Bucket.ref(BucketId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7b03"));

/** What is recorded on a thing that Ana shares with someone who accepts. */
export const joined = (thing: SharedThing, userId: UserId = ben, email = bensEmail) =>
  [
    new MemberInvited({ ...thing, email, userId: ana, agentId: agent }),
    new MemberJoined({ ...thing, email, userId, agentId: agent }),
  ] as const;

/** Ana's savings of PHP 1,500.50, which Ben is a member of. */
export const givenSharedSavings = [
  ...given(savings, new AccountOpened(opened)),
  Story.given(savings, ...joined({ accountId: savings.id })),
] as const;

/** Ana's tithes, which Ben is a member of. */
export const givenSharedTithes = [
  ...givenBucket(tithes, new BucketCreated(created)),
  Story.given(tithes, ...joined({ bucketId: tithes.id })),
] as const;

/** Ana set 600.00 aside for tithes in savings, and then Ben 300.00. */
export const givenBothSetAside = [
  Story.given(
    savings,
    new MoneyEarmarked({
      bucketId: tithes.id,
      amount: 60_000,
      heldAfter: 60_000,
      earmarkedAfter: 60_000,
      date: "2026-01-15",
      userId: ana,
      agentId: agent,
    }),
    new MoneyEarmarked({
      bucketId: tithes.id,
      amount: 30_000,
      heldAfter: 90_000,
      earmarkedAfter: 90_000,
      date: "2026-01-15",
      userId: ben,
      agentId: agent,
    }),
  ),
  Story.given(tithes, usedIn(savings)),
] as const;
