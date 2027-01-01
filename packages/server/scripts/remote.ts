import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as Schema from "effect/Schema";

const Text = Schema.NullOr(Schema.String);

/** Who a user is. Sign-in tokens stay behind: signing in with Google makes new ones. */
export const User = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  email: Schema.String,
  emailVerified: Schema.Number,
  image: Text,
  createdAt: Schema.String,
  updatedAt: Schema.String,
});

/** Which Google account a user signs in with. */
export const GoogleAccount = Schema.Struct({
  id: Schema.String,
  accountId: Schema.String,
  providerId: Schema.String,
  userId: Schema.String,
  createdAt: Schema.String,
  updatedAt: Schema.String,
});

export const Backup = Schema.Struct({
  format: Schema.Literal(1),
  stage: Schema.String,
  madeAt: Schema.String,
  users: Schema.Array(User),
  googleAccounts: Schema.Array(GoogleAccount),
  events: Schema.Array(
    Schema.Struct({
      stream: Schema.String,
      place: Schema.Int,
      recordedAt: Schema.String,
      // Kept as it was stored, so that a backup never depends on the code it is made with.
      event: Schema.Unknown,
    }),
  ),
});

const wrangler = (...args: ReadonlyArray<string>) =>
  execFileSync("pnpm", ["exec", "wrangler", "d1", ...args], {
    encoding: "utf8",
    maxBuffer: 1024 ** 3,
    stdio: ["ignore", "pipe", "inherit"],
  });

const Databases = Schema.fromJsonString(Schema.Array(Schema.Struct({ name: Schema.String })));

/** The name of a stage's database. Cloudflare adds its own ending to it. */
export const databaseOf = (name: "AuthDatabase" | "EntryDatabase", stage: string): string => {
  const start = `Buckit-${name}-${stage}-`;
  const [found, ...others] = Schema.decodeSync(Databases)(wrangler("list", "--json")).filter(
    (database) =>
      database.name.startsWith(start) && !database.name.slice(start.length).includes("-"),
  );
  if (found === undefined || others.length > 0) {
    throw new Error(`Expected one database called ${start}…, found ${found ? "several" : "none"}.`);
  }
  return found.name;
};

export const rowsOf = <Row extends Schema.Top & { readonly DecodingServices: never }>(
  database: string,
  row: Row,
  sql: string,
) => {
  const Answer = Schema.Tuple([Schema.Struct({ results: Schema.Array(row) })]);
  const out = wrangler("execute", database, "--remote", "--json", "--command", sql);
  return Schema.decodeUnknownSync(Answer)(JSON.parse(out))[0].results;
};

const HistoryRow = Schema.Struct({
  row: Schema.Int,
  stream: Schema.String,
  place: Schema.Int,
  recordedAt: Schema.String,
  event: Schema.fromJsonString(Schema.Unknown),
});
const pageSize = 2000;

/** Everything recorded on a stage, thing by thing, each in the order it was recorded. */
export const historyOf = (stage: string) => {
  const database = databaseOf("EntryDatabase", stage);
  const rows: Array<typeof HistoryRow.Type> = [];
  while (true) {
    const page = rowsOf(
      database,
      HistoryRow,
      `SELECT rowid AS row, stream, place, recorded_at AS recordedAt, event FROM history
       WHERE rowid > ${rows.at(-1)?.row ?? 0} ORDER BY rowid LIMIT ${pageSize}`,
    );
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows
    .map(({ row: _, ...event }) => event)
    .sort((a, b) => (a.stream === b.stream ? a.place - b.place : a.stream < b.stream ? -1 : 1));
};

const literal = (value: string | number | null): string =>
  typeof value === "string" ? `'${value.replaceAll("'", "''")}'` : String(value);

/** Adds rows, leaving alone any that are there already. */
export const addRows = (
  database: string,
  table: string,
  rows: ReadonlyArray<Readonly<Record<string, string | number | null>>>,
): void => {
  if (rows.length === 0) return;
  const folder = mkdtempSync(join(tmpdir(), "buckit-"));
  const file = join(folder, "rows.sql");
  try {
    const statements = rows.map((row) => {
      const columns = Object.keys(row).map((column) => `"${column}"`);
      const values = Object.values(row).map(literal);
      return `INSERT OR IGNORE INTO "${table}" (${columns.join(", ")}) VALUES (${values.join(", ")});`;
    });
    writeFileSync(file, statements.join("\n"), { mode: 0o600 });
    wrangler("execute", database, "--remote", "--yes", "--file", file);
  } finally {
    rmSync(folder, { recursive: true });
  }
};
