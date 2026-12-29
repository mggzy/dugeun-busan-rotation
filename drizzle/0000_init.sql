CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, data TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, event_id TEXT NOT NULL, name TEXT NOT NULL, token TEXT NOT NULL UNIQUE, data TEXT NOT NULL);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS people_event_name ON people(event_id, name);
