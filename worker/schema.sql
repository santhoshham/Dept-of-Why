-- The live part of the site. The questions themselves stay in content/.
CREATE TABLE IF NOT EXISTS hidden (
  id TEXT PRIMARY KEY,          -- "<topic>/<question>"
  reason TEXT NOT NULL DEFAULT '',
  hidden_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,         -- "announcement" or "pinned"
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS log (
  n INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT ''
);
