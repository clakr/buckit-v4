CREATE TABLE history (
  stream TEXT NOT NULL,
  place INTEGER NOT NULL,
  recorded_at TEXT NOT NULL,
  event TEXT NOT NULL,
  PRIMARY KEY (stream, place)
);
