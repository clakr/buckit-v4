/**
 * Every tool by topic, with what users say when they need it. Users don't know buckit's terms, so these
 * are their words, also the ones that `GLOSSARY.md` avoids. The guide gives only the first of each
 * tool, and the tool's description gives all of them.
 */
const topics = {
  "Start here": {
    read_overview: ["what do I have", "how much money is left", "what can I spend", "net worth"],
  },
  "Money in and out": {
    record_money_in: ["I got paid", "my salary came in", "income, a deposit, a refund"],
    record_money_out: ["I spent 50 on groceries", "I bought lunch", "I paid a bill", "an expense"],
    transfer_money: [
      "move 500 from savings to cash",
      "I withdrew cash from the ATM",
      "I topped up my e-wallet",
      "I exchanged dollars",
    ],
    reconcile_account: [
      "my bank shows a different balance",
      "correct the balance",
      "it's off by 20",
    ],
    list_entries: [
      "how much did I spend last week",
      "what did I buy",
      "show my transactions",
      "account history, a statement",
    ],
    reverse_entry: ["undo that, it was a mistake", "delete a transaction", "wrong amount"],
  },
  Accounts: {
    open_account: ["add my new bank account", "I have a new e-wallet", "track my cash"],
    list_accounts: ["which accounts do I have", "all my banks and wallets"],
    read_account: ["how much is in my savings", "the balance of one account"],
    rename_account: ["call my account something else"],
    close_account: ["delete an account", "I don't use that bank anymore"],
  },
  "Setting money aside": {
    earmark_money: ["put 200 aside for rent", "save 100 towards the trip", "add to a bucket"],
    release_earmark: ["take money back out of a bucket", "I don't need it set aside anymore"],
    move_earmark: [
      "move money from the food bucket to the travel bucket",
      "use it for that instead",
    ],
  },
  Buckets: {
    create_bucket: ["make a bucket for groceries", "a new category, envelope or fund"],
    list_buckets: ["what are my buckets", "what is my money for"],
    read_bucket: ["how much is left for groceries", "what is in the rent bucket"],
    rename_bucket: ["call the bucket something else"],
    close_bucket: ["delete a bucket", "I don't need that category anymore"],
  },
  Goals: {
    create_goal: ["I'm saving for a trip by June", "I want to save 5000 for a laptop"],
    list_goals: ["what am I saving for", "how are my savings goals doing"],
    read_goal: ["how close am I to my goal", "how much more do I need to save"],
    change_goal: ["push the deadline back a month", "I need to save more than that"],
    rename_goal: ["call the goal something else"],
    achieve_goal: ["we made it, the trip is paid for", "I reached my goal"],
    abandon_goal: ["I don't want to save for that anymore", "delete or cancel a goal"],
  },
  "Debts and contacts": {
    start_debt: ["I lent Ben 300", "I borrowed money from my sister", "an IOU", "I owe someone"],
    pay_debt: ["Ben paid me back", "I paid back what I owe", "repay a loan", "an instalment"],
    list_debts: ["who owes me money", "what do I owe", "unpaid loans"],
    read_debt: ["how much has Ben paid back so far", "the history of one loan"],
    write_off_debt: ["Ben will never pay me back, forget it", "forgive or cancel a loan"],
    reverse_debt_entry: ["that loan was a mistake", "undo or delete a repayment"],
    create_contact: ["add a person I lend to or borrow from"],
    list_contacts: ["which people do I have debts with"],
    rename_contact: ["I misspelled a person's name"],
  },
  "Splitting money": {
    distribute_money: ["split my salary like always", "divide my paycheck", "budget this money"],
    reverse_distribution: ["undo the split", "I divided it wrong"],
    create_distribution_plan: [
      "remember how I split my paycheck: 50/30/20",
      "save this split for next time",
    ],
    list_distribution_plans: ["how do I usually split my salary"],
    change_distribution_plan: [
      "put more of my salary into savings from now on",
      "edit how I split my salary",
    ],
    rename_distribution_plan: ["call the plan something else"],
    close_distribution_plan: ["delete a plan", "I don't split it that way anymore"],
  },
  Sharing: {
    invite_member: ["share an account with my wife", "give someone access", "a joint account"],
    cancel_invitation: ["I invited the wrong person", "take the invite back"],
    list_invitations: ["did anyone invite me", "invites waiting for my answer"],
    answer_invitation: ["accept the invite", "say no to the invite", "join a shared account"],
    remove_member: ["stop sharing with Ben", "kick someone out", "unshare"],
    leave_shared: ["I want out of a shared bucket", "stop seeing their account"],
    hand_over: ["make Ben the owner", "give the account to someone else"],
  },
  "Log and settings": {
    read_activity_log: ["what did Ana change", "what happened lately", "who did that"],
    set_home_currencies: ["show my total in dollars", "my main currency"],
    set_time_zone: ["I moved to Manila", "it shows the wrong day", "where I live"],
  },
} as const;

type NameIn<Topic> = Topic extends unknown ? keyof Topic : never;

/** The name of a tool that the guide has. */
export type ToolName = NameIn<(typeof topics)[keyof typeof topics]>;

const quoted = (words: ReadonlyArray<string>) => words.map((said) => `"${said}"`).join(", ");

const sayings = new Map<string, ReadonlyArray<string>>(
  Object.values(topics).flatMap((tools) => Object.entries(tools)),
);

/** A tool's description, with what users say when they need it. */
export const withSayings = (name: ToolName, description: string | undefined) => {
  const said = sayings.get(name);
  if (description === undefined || said === undefined)
    throw new Error(`${name} has no description or no sayings`);
  return `${description} Users say: ${quoted(said)}.`;
};

const toolLine = ([name, [said]]: [string, readonly [string, ...ReadonlyArray<string>]]) =>
  `- ${name}: ${said}`;

/**
 * What the server tells an agent when it connects. Claude Code cuts it after 4,096 characters, so the
 * rules come first.
 */
export const guide = [
  `buckit keeps track of the user's money: what their accounts hold, which buckets and goals it is set aside for, and what they owe or are owed. Use it whenever they mention spending, earning, saving, lending or sharing money.

Call read_overview first. It shows where the user stands and most of the IDs that writes need.

When a write fails without an answer from buckit, such as with a 503 or a timeout, it may still be recorded. Send the same input again with the same requestId, never a new one: that records nothing twice.

What users say, and the tool for it:`,
  ...Object.entries(topics).map(
    ([topic, tools]) => `${topic}\n${Object.entries(tools).map(toolLine).join("\n")}`,
  ),
].join("\n\n");
