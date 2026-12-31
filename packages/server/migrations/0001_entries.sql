CREATE TABLE entries (
  account_id TEXT NOT NULL,
  date TEXT NOT NULL,
  place INTEGER NOT NULL,
  entry TEXT NOT NULL,
  PRIMARY KEY (account_id, place)
);

CREATE INDEX entries_newest_first ON entries (account_id, date DESC, place DESC);
