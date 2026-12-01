ALTER TABLE projects ADD COLUMN settings TEXT CHECK (settings IS NULL OR json_valid(settings));
ALTER TABLE budgets ADD COLUMN direct_administration INTEGER NOT NULL DEFAULT 0
    CHECK (direct_administration IN (0, 1));
ALTER TABLE budgets ADD COLUMN consecutive_items INTEGER NOT NULL DEFAULT 0
    CHECK (consecutive_items IN (0, 1));

CREATE TABLE project_catalogs (
    singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
    payload TEXT NOT NULL CHECK (json_valid(payload))
) STRICT;
INSERT INTO project_catalogs (singleton, payload) VALUES (1, '{}');
