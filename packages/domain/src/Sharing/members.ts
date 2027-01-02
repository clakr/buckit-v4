import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { UserId } from "../User.id.ts";

/** A member, with the address they had when they joined. */
export const Member = Schema.Struct({ userId: UserId, email: Schema.String });

/**
 * A list that is missing in what was stored before there was sharing. It is filled in when that is
 * read, because every field that can be missing doubles the cases of a proof.
 */
export const addedList = <Item extends Schema.Constraint>(item: Item) =>
  Schema.Array(item).pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed([])));

export const membersField = { members: addedList(Member) };

/** What an account, bucket or goal remembers of whom it is shared with. */
export const sharingFields = {
  ...membersField,
  /** The addresses with an invitation that isn't answered yet. */
  invited: addedList(Schema.String),
};

/** How everything starts. */
export const notShared = { members: [], invited: [] };

export interface HasMembers {
  readonly ownerId: UserId;
  readonly members: ReadonlyArray<typeof Member.Type>;
}

export interface Shared extends HasMembers {
  readonly invited: ReadonlyArray<string>;
}

/** Whether anyone but its owner can use it. */
export const isShared = (thing: HasMembers): boolean => thing.members.length > 0;

/** Everyone who can use it: its owner first, then its members in the order they joined. */
export const usersOf = (thing: HasMembers): ReadonlyArray<UserId> => [
  thing.ownerId,
  ...thing.members.map(({ userId }) => userId),
];

/** Whether a user is its owner or a member. */
export const isOn = (thing: HasMembers, userId: UserId): boolean =>
  thing.ownerId === userId || thing.members.some((member) => member.userId === userId);

/** Whether someone joined with this address and is a member still. */
export const hasMember = (thing: HasMembers, email: string): boolean =>
  thing.members.some((member) => member.email === email);

export const isInvited = ({ invited }: Shared, email: string): boolean => invited.includes(email);

const withoutInvitation = ({ invited }: Shared, email: string) =>
  invited.filter((one) => one !== email);

export const withInvited = <Thing extends Shared>(
  thing: Thing,
  { email }: { readonly email: string },
) => ({ ...thing, invited: [...thing.invited, email] });

export const withInvitationEnded = <Thing extends Shared>(
  thing: Thing,
  { email }: { readonly email: string },
) => ({ ...thing, invited: withoutInvitation(thing, email) });

export const withJoined = <Thing extends Shared>(
  thing: Thing,
  { userId, email }: typeof Member.Type,
) => ({
  ...thing,
  invited: withoutInvitation(thing, email),
  members: [...thing.members, { userId, email }],
});

export const withLeft = <Thing extends Shared>(
  thing: Thing,
  { memberId }: { readonly memberId: UserId },
) => ({ ...thing, members: thing.members.filter(({ userId }) => userId !== memberId) });

/** The thing once a member became its owner, and its owner a member. */
export const withNewOwner = <Thing extends Shared>(
  thing: Thing,
  { ownerId, formerOwner }: { readonly ownerId: UserId; readonly formerOwner: typeof Member.Type },
) => ({
  ...thing,
  ownerId,
  members: [...thing.members.filter(({ userId }) => userId !== ownerId), formerOwner],
});
