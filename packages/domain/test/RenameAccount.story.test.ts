import { Story } from "@alchemy.run/domain/Story";
import { it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountList } from "../src/Account/AccountList.query.ts";
import { AccountNameClaimed } from "../src/Account/AccountNameClaimed.event.ts";
import { AccountNameFreed } from "../src/Account/AccountNameFreed.event.ts";
import { AccountNameTaken } from "../src/Account/AccountNameTaken.rejection.ts";
import { AccountNotFound } from "../src/Account/AccountNotFound.rejection.ts";
import { AccountOpened, OpenAccount } from "../src/Account/OpenAccount.command.ts";
import { AccountRenamed, RenameAccount } from "../src/Account/RenameAccount.command.ts";
import { BlankName } from "../src/BlankName.rejection.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { NameChanged } from "../src/NameChanged.rejection.ts";
import { NameTooLong } from "../src/NameTooLong.rejection.ts";
import { NotOwner } from "../src/NotOwner.rejection.ts";
import {
  agent,
  ana,
  as,
  ben,
  cash,
  given,
  handlers,
  listed,
  nameOf,
  opened,
  savings,
  noTimeZone,
  throughAgent,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const request = {
  accountId: savings.id,
  ownerId: ana,
  currentName: "BPI Savings",
  name: "Emergency",
};
const by = { userId: ana, agentId: agent };
const renamed = new AccountRenamed({ name: "Emergency", ...by });
const freed = new AccountNameFreed({ accountId: savings.id });
const claimed = new AccountNameClaimed({ accountId: savings.id });
const givenSavings = given(savings, new AccountOpened(opened));
const anaAsks = [as(ana), throughAgent, noTimeZone] as const;

it.effect("an account gets another name and keeps everything else", () =>
  story(
    ...givenSavings,
    ...anaAsks,
    Story.when(new RenameAccount(request)),
    Story.then(savings, renamed),
    Story.then(nameOf(ana, "BPI Savings"), freed),
    Story.then(nameOf(ana, "Emergency"), claimed),
    Story.query(AccountList, {}, [{ ...listed, name: "Emergency" }]),
    Story.query(AccountDetails, { account: "BPI Savings" }),
    Story.rejected(new AccountNotFound({ account: "BPI Savings", similar: [] })),
  ),
);

it.effect("the name an account had can be used for another one", () =>
  story(
    ...givenSavings,
    ...anaAsks,
    Story.when(new RenameAccount(request)),
    Story.then(savings, renamed),
    Story.then(nameOf(ana, "BPI Savings"), freed),
    Story.then(nameOf(ana, "Emergency"), claimed),
    Story.when(
      new OpenAccount({
        accountId: cash.id,
        ownerId: ana,
        name: "bpi savings",
        currency: "PHP",
        openingBalance: 0,
        date: "1970-01-01",
      }),
    ),
    Story.then(
      cash,
      new AccountOpened({ ...opened, name: "bpi savings", openingBalance: 0, date: "1970-01-01" }),
    ),
    Story.then(nameOf(ana, "BPI Savings"), new AccountNameClaimed({ accountId: cash.id })),
  ),
);

it.effect("an account can't take the name of another open one, ignoring case and spacing", () =>
  story(
    ...givenSavings,
    ...given(cash, new AccountOpened({ ...opened, name: "Cash" })),
    ...anaAsks,
    Story.when(new RenameAccount({ ...request, name: " CASH " })),
    Story.rejected(new AccountNameTaken({ accountId: cash.id })),
    Story.then(savings),
  ),
);

it.effect("an account's own name can change in case or spacing only", () =>
  story(
    ...givenSavings,
    ...anaAsks,
    Story.when(new RenameAccount({ ...request, name: "BPI savings" })),
    Story.then(savings, new AccountRenamed({ name: "BPI savings", ...by })),
    Story.then(nameOf(ana, "BPI Savings")),
    Story.query(AccountDetails, { account: savings.id }, { name: "BPI savings" }),
  ),
);

it.effect("an account's new name follows the same rules as its first", () =>
  story(
    ...givenSavings,
    ...anaAsks,
    Story.when(new RenameAccount({ ...request, name: " " })),
    Story.rejected(new BlankName()),
    Story.when(new RenameAccount({ ...request, name: "a".repeat(101) })),
    Story.rejected(new NameTooLong({ longest: 100 })),
    Story.then(savings),
  ),
);

it.effect(
  "a rename that names an account by a name it no longer has is refused with its name now",
  () =>
    story(
      ...givenSavings,
      ...given(cash, new AccountOpened({ ...opened, name: "Cash" })),
      ...anaAsks,
      ...["Wallet", "Cash"].flatMap((currentName) => [
        Story.when(new RenameAccount({ ...request, currentName })),
        Story.rejected(new NameChanged({ name: "BPI Savings" })),
      ]),
      Story.then(savings),
    ),
);

it.effect("renaming someone else's account is refused as if it did not exist", () =>
  story(
    ...givenSavings,
    as(ben),
    throughAgent,
    Story.when(new RenameAccount({ ...request, ownerId: ben })),
    Story.rejected(new AccountNotFound({ account: savings.id, similar: [] })),
    Story.when(new RenameAccount(request)),
    Story.rejected(new NotOwner()),
    Story.then(savings),
  ),
);

it.effect("a rename sent again records nothing new, and answers with the name it gave", () => {
  const replied = Story.replied({ command: "RenameAccount", input: { name: "Emergency" } });
  return story(
    ...givenSavings,
    ...anaAsks,
    Story.when(new RenameAccount(request), { commandId: "request-1" }),
    replied,
    Story.then(savings, renamed),
    Story.then(nameOf(ana, "BPI Savings"), freed),
    Story.then(nameOf(ana, "Emergency"), claimed),
    Story.when(new RenameAccount({ ...request, name: "Other" }), { commandId: "request-1" }),
    Story.replied({ command: "RenameAccount", input: { name: "Emergency" } }),
    Story.then(savings),
  );
});
