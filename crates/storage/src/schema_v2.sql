CREATE TABLE budget_extensions (
    budget_id TEXT NOT NULL REFERENCES budgets(id) DEFERRABLE INITIALLY DEFERRED,
    feature TEXT NOT NULL CHECK (feature IN ('programacion', 'formulas')),
    version INTEGER NOT NULL CHECK (version > 0),
    payload TEXT NOT NULL CHECK (json_valid(payload)),
    PRIMARY KEY (budget_id, feature)
) STRICT;
