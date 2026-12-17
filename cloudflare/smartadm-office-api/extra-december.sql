-- Einmalige Freigabe. Die Zuordnung wird nur für die zwei verifizierten Konten gesetzt.
CREATE TABLE IF NOT EXISTS so6_dec26_access (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 boss TEXT NOT NULL, agent TEXT NOT NULL, relay_digest TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS so6_dec26_invites (
 slot INTEGER PRIMARY KEY CHECK(slot BETWEEN 1 AND 5),
 call_id INTEGER NOT NULL UNIQUE,
 booked_by TEXT NOT NULL,
 booked_at INTEGER NOT NULL,
 reservation TEXT NOT NULL UNIQUE,
 lease TEXT, lease_until INTEGER NOT NULL DEFAULT 0,
 sent_at INTEGER, invite_name TEXT, invite_note TEXT
);
