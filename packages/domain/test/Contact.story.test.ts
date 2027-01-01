import { Story } from "@alchemy.run/domain/Story";
import { it } from "@effect/vitest";
import { BlankName } from "../src/BlankName.rejection.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { ContactId } from "../src/Contact/Contact.id.ts";
import { ContactList } from "../src/Contact/ContactList.query.ts";
import { ContactNameClaimed } from "../src/Contact/ContactNameClaimed.event.ts";
import { ContactNameFreed } from "../src/Contact/ContactNameFreed.event.ts";
import { ContactNameTaken } from "../src/Contact/ContactNameTaken.rejection.ts";
import { ContactNotFound } from "../src/Contact/ContactNotFound.rejection.ts";
import {
  ContactAlreadyExists,
  ContactCreated,
  CreateContact,
  InvalidContactId,
} from "../src/Contact/CreateContact.command.ts";
import { ContactRenamed, RenameContact } from "../src/Contact/RenameContact.command.ts";
import { NameChanged } from "../src/NameChanged.rejection.ts";
import { NameTooLong } from "../src/NameTooLong.rejection.ts";
import { NotOwner } from "../src/NotOwner.rejection.ts";
import {
  agent,
  ana,
  as,
  ben,
  carla,
  contactNameOf,
  createdContact,
  dan,
  givenContact,
  handlers,
  throughAgent,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const createCarla = { contactId: carla.id, ownerId: ana, name: "Carla" };
const givenCarla = givenContact(carla, new ContactCreated(createdContact));
const anaAsks = [as(ana), throughAgent] as const;

it.effect("a user creates a contact, known only by name", () =>
  story(
    ...anaAsks,
    Story.when(new CreateContact(createCarla)),
    Story.then(carla, new ContactCreated(createdContact)),
    Story.then(contactNameOf(ana, "Carla"), new ContactNameClaimed({ contactId: carla.id })),
    Story.replied({ command: "CreateContact", input: { ownerId: ana, name: "Carla" } }),
    Story.query(ContactList, {}, [{ contactId: carla.id, name: "Carla", totals: [] }]),
  ),
);

it.effect("contacts are listed in alphabetical order, each user's own only", () =>
  story(
    ...givenContact(dan, new ContactCreated({ ...createdContact, name: "dan" })),
    ...givenCarla,
    as(ana),
    Story.query(ContactList, {}, [
      { contactId: carla.id, name: "Carla", totals: [] },
      { contactId: dan.id, name: "dan", totals: [] },
    ]),
    as(ben),
    Story.query(ContactList, {}, []),
  ),
);

it.effect("two contacts of a user can't have the same name, ignoring case and spacing", () =>
  story(
    ...givenCarla,
    ...anaAsks,
    Story.when(new CreateContact({ ...createCarla, contactId: dan.id, name: " CARLA " })),
    Story.rejected(new ContactNameTaken({ contactId: carla.id })),
    Story.then(dan),
  ),
);

it.effect("another user can have a contact of the same name", () =>
  story(
    ...givenCarla,
    as(ben),
    throughAgent,
    Story.when(new CreateContact({ contactId: dan.id, ownerId: ben, name: "Carla" })),
    Story.then(dan, new ContactCreated({ ...createdContact, ownerId: ben, userId: ben })),
    Story.then(contactNameOf(ben, "Carla"), new ContactNameClaimed({ contactId: dan.id })),
  ),
);

const notAnId = ContactId.make("carla");
for (const [what, change, refusal] of [
  ["a blank name", { name: "  " }, new BlankName()],
  ["a name that is too long", { name: "x".repeat(101) }, new NameTooLong({ longest: 100 })],
  ["an ID that isn't a UUID", { contactId: notAnId }, new InvalidContactId({ contactId: notAnId })],
  ["another user as its owner", { ownerId: ben }, new NotOwner()],
] as const) {
  it.effect(`a contact can't be created with ${what}`, () =>
    story(
      ...anaAsks,
      Story.when(new CreateContact({ ...createCarla, ...change })),
      Story.rejected(refusal),
      Story.then(carla),
    ),
  );
}

it.effect("a contact's ID can't be used for another one", () =>
  story(
    ...givenCarla,
    ...anaAsks,
    Story.when(new CreateContact({ ...createCarla, name: "Dan" })),
    Story.rejected(new ContactAlreadyExists({ contactId: carla.id })),
    Story.then(carla),
  ),
);

const rename = { contactId: carla.id, ownerId: ana, currentName: "Carla", name: "Carla Cruz" };
const by = { ownerId: ana, userId: ana, agentId: agent };

it.effect("a contact gets another name, which frees the old one", () =>
  story(
    ...givenCarla,
    ...anaAsks,
    Story.when(new RenameContact(rename)),
    Story.then(carla, new ContactRenamed({ ...by, name: "Carla Cruz" })),
    Story.then(contactNameOf(ana, "Carla"), new ContactNameFreed({ contactId: carla.id })),
    Story.then(contactNameOf(ana, "Carla Cruz"), new ContactNameClaimed({ contactId: carla.id })),
    Story.replied({ command: "RenameContact", input: { name: "Carla Cruz" } }),
    Story.query(ContactList, {}, [{ contactId: carla.id, name: "Carla Cruz", totals: [] }]),
    Story.when(new CreateContact({ ...createCarla, contactId: dan.id })),
    Story.then(dan, new ContactCreated(createdContact)),
    Story.then(contactNameOf(ana, "Carla"), new ContactNameClaimed({ contactId: dan.id })),
  ),
);

it.effect("a contact's own name can change in case or spacing only", () =>
  story(
    ...givenCarla,
    ...anaAsks,
    Story.when(new RenameContact({ ...rename, name: "CARLA" })),
    Story.then(carla, new ContactRenamed({ ...by, name: "CARLA" })),
    Story.then(contactNameOf(ana, "Carla")),
  ),
);

for (const [what, change, refusal] of [
  ["a blank name", { name: "" }, new BlankName()],
  ["a name that is too long", { name: "x".repeat(101) }, new NameTooLong({ longest: 100 })],
  ["the name of another contact", { name: "dan" }, new ContactNameTaken({ contactId: dan.id })],
  ["a current name it doesn't have", { currentName: "Cara" }, new NameChanged({ name: "Carla" })],
] as const) {
  it.effect(`a contact can't be renamed with ${what}`, () =>
    story(
      ...givenCarla,
      ...givenContact(dan, new ContactCreated({ ...createdContact, name: "Dan" })),
      ...anaAsks,
      Story.when(new RenameContact({ ...rename, ...change })),
      Story.rejected(refusal),
      Story.then(carla),
    ),
  );
}

it.effect("a user can't rename another user's contact", () =>
  story(
    ...givenCarla,
    as(ben),
    throughAgent,
    Story.when(new RenameContact({ ...rename, ownerId: ben })),
    Story.rejected(new ContactNotFound({ contact: carla.id, similar: [] })),
    Story.then(carla),
  ),
);
