-- Neue Zeitfenster haben eigene IDs. Dezember-Buchungen und die bisherige
-- Freigabe für die zwei Office-Konten bleiben unverändert.
CREATE TABLE IF NOT EXISTS so6_extra_invites (
 slot INTEGER PRIMARY KEY,
 call_id INTEGER NOT NULL UNIQUE,
 booked_by TEXT NOT NULL,
 booked_at INTEGER NOT NULL,
 reservation TEXT NOT NULL UNIQUE,
 lease TEXT, lease_until INTEGER NOT NULL DEFAULT 0,
 sent_at INTEGER, invite_name TEXT, invite_note TEXT
);
