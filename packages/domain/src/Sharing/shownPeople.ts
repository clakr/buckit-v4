import * as Schema from "effect/Schema";
import { Person } from "../People.ts";
import { Total, unitFields } from "../perCurrency.ts";
import type { UserId } from "../User.id.ts";
import { type HasMembers, isShared, usersOf } from "./members.ts";

type Knowns = ReadonlyArray<typeof Person.Type>;

/** Someone whose account is gone is still known by their ID. */
export const personWith = (userId: UserId, people: Knowns): typeof Person.Type =>
  people.find((person) => person.userId === userId) ?? { userId, name: userId, email: "" };

const role = Schema.Literals(["owner", "member"]);

export const invitedField = {
  invited: Schema.optionalKey(Schema.Array(Schema.String)).annotate({
    description:
      "The email addresses with an invitation that isn't answered yet. Only the owner sees them.",
  }),
};

export const ownerField = {
  owner: Schema.optionalKey(Person).annotate({
    description: "Who owns it, when that isn't the user.",
  }),
};

export const peopleField = {
  people: Schema.optionalKey(Schema.Array(Schema.Struct({ ...Person.fields, role }))).annotate({
    description:
      "Who it is shared with, its owner first, the user included. Left out when it isn't shared.",
  }),
};

export const purposePeopleField = {
  people: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        ...Person.fields,
        role: Schema.Literals(["owner", "member", "left"]),
        setAside: Schema.Array(Schema.Struct({ ...unitFields, amount: Total })).annotate({
          description: "What this person set aside of what it holds, in each currency.",
        }),
      }),
    ),
  ).annotate({
    description:
      "Who it is shared with, its owner first, the user included, and how much each of them set aside. Someone who left can still have money in it, in an account they share with someone who is on it. Left out when it isn't shared.",
  }),
};

/** The owner of a thing that someone else shares with the user. */
export const ownerOf = (thing: HasMembers, userId: UserId, people: Knowns) =>
  thing.ownerId === userId ? {} : { owner: personWith(thing.ownerId, people) };

export const shownInvited = (
  thing: HasMembers & { readonly invited: ReadonlyArray<string> },
  userId: UserId,
) => (thing.ownerId === userId && thing.invited.length > 0 ? { invited: thing.invited } : {});

/** Everyone on a thing, its owner first. */
export const shownUsers = (thing: HasMembers, people: Knowns) =>
  usersOf(thing).map((userId) => {
    const joined = thing.members.find((member) => member.userId === userId);
    const person = personWith(userId, people);
    return {
      ...person,
      email: person.email === "" ? (joined?.email ?? "") : person.email,
      role: userId === thing.ownerId ? ("owner" as const) : ("member" as const),
    };
  });

export const shownPeople = (thing: HasMembers, people: Knowns) =>
  isShared(thing) ? { people: shownUsers(thing, people) } : {};
