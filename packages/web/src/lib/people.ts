interface Person {
  readonly userId: string;
  readonly name: string;
  readonly role: "owner" | "member" | "left";
}
type People = ReadonlyArray<Person> | undefined;

/** Everyone on a shared thing, its owner first, or nothing when it isn't shared. */
export const peopleNames = (people: People, userId: string) =>
  (people ?? [])
    .map((person) => {
      const name = person.userId === userId ? "You" : person.name;
      return person.role === "member" ? name : `${name} (${person.role})`;
    })
    .join(", ");

/** A name, with its owner when that is someone else, who can use the same name as the user. */
export const nameWithOwner = (name: string, people: People, userId: string) => {
  const owner = people?.find(({ role }) => role === "owner");
  return owner === undefined || owner.userId === userId ? name : `${name}, owned by ${owner.name}`;
};

export const roleNames = { owner: "Owner", member: "Member", left: "Left" } as const;
