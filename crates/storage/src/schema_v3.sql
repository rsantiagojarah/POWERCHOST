-- Retain the allocated numbers when the workspace is rewritten or an identity is removed.
CREATE TABLE analysis_groups (
    group_number INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id TEXT NOT NULL UNIQUE
) STRICT;

CREATE TABLE analysis_codes (
    code INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id TEXT NOT NULL,
    analysis_id TEXT NOT NULL,
    UNIQUE (project_id, analysis_id)
) STRICT;

ALTER TABLE analyses ADD COLUMN own_code TEXT NOT NULL DEFAULT '';
ALTER TABLE analyses ADD COLUMN origin_project_id TEXT;
ALTER TABLE analyses ADD COLUMN origin_analysis_id TEXT
    CHECK ((origin_project_id IS NULL) = (origin_analysis_id IS NULL));
CREATE UNIQUE INDEX analyses_unique_origin ON analyses(budget_id, origin_project_id, origin_analysis_id)
    WHERE origin_project_id IS NOT NULL;

CREATE TABLE analysis_registration (
    singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
    budget_id TEXT NOT NULL,
    analysis_id TEXT NOT NULL,
    saved_revision INTEGER NOT NULL CHECK (saved_revision > 0)
) STRICT;

INSERT INTO analysis_groups (project_id)
    SELECT id FROM projects ORDER BY position, id;

INSERT INTO analysis_codes (project_id, analysis_id)
    SELECT b.project_id, a.id
    FROM analyses a
    JOIN budgets b ON b.id = a.budget_id
    JOIN projects p ON p.id = b.project_id
    GROUP BY b.project_id, a.id
    ORDER BY min(p.position), min(b.position), min(a.position), b.project_id, a.id;
