-- A component refers to one resource or one analysis in the same budget.
-- Deferred references allow children to be written after their parents.
CREATE TABLE components_v5 (
    budget_id TEXT NOT NULL,
    analysis_id TEXT NOT NULL,
    id TEXT NOT NULL,
    resource_id TEXT REFERENCES resources(id),
    sub_analysis_id TEXT,
    mode TEXT NOT NULL CHECK (mode IN ('quantity', 'crew', 'percent_labor')),
    factor TEXT NOT NULL,
    position INTEGER NOT NULL,
    PRIMARY KEY (budget_id, analysis_id, id),
    CHECK ((resource_id IS NOT NULL) != (sub_analysis_id IS NOT NULL)),
    CHECK (sub_analysis_id IS NULL OR mode = 'quantity'),
    FOREIGN KEY (budget_id, analysis_id) REFERENCES analyses(budget_id, id),
    FOREIGN KEY (budget_id, sub_analysis_id) REFERENCES analyses(budget_id, id)
        DEFERRABLE INITIALLY DEFERRED
) STRICT;
INSERT INTO components_v5 (budget_id, analysis_id, id, resource_id, mode, factor, position)
    SELECT budget_id, analysis_id, id, resource_id, mode, factor, position FROM components;
DROP TABLE components;
ALTER TABLE components_v5 RENAME TO components;
CREATE INDEX components_by_resource ON components(resource_id);
CREATE INDEX components_by_sub_analysis ON components(budget_id, sub_analysis_id);
