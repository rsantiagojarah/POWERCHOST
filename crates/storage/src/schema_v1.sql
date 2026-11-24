CREATE TABLE workspace_version (
    singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
    revision INTEGER NOT NULL CHECK (revision >= 0)
) STRICT;
INSERT INTO workspace_version (singleton, revision) VALUES (1, 0);

CREATE TABLE folders (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    parent_id TEXT REFERENCES folders(id) DEFERRABLE INITIALLY DEFERRED,
    position INTEGER NOT NULL
) STRICT;
CREATE INDEX folders_by_parent ON folders(parent_id);

CREATE TABLE projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    client TEXT NOT NULL,
    location TEXT NOT NULL,
    folder_id TEXT REFERENCES folders(id),
    position INTEGER NOT NULL
) STRICT;
CREATE INDEX projects_by_folder ON projects(folder_id);

CREATE TABLE resources (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    unit TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('labor', 'material', 'equipment')),
    unified_index TEXT,
    position INTEGER NOT NULL
) STRICT;

CREATE TABLE budgets (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id),
    name TEXT NOT NULL,
    currency TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('draft', 'closed')),
    workday_hours TEXT NOT NULL,
    overhead_percent TEXT NOT NULL,
    profit_percent TEXT NOT NULL,
    tax_percent TEXT NOT NULL,
    position INTEGER NOT NULL
) STRICT;
CREATE INDEX budgets_by_project ON budgets(project_id, position);

CREATE TABLE sub_budgets (
    budget_id TEXT NOT NULL REFERENCES budgets(id),
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    position INTEGER NOT NULL,
    PRIMARY KEY (budget_id, id)
) STRICT;

CREATE TABLE prices (
    budget_id TEXT NOT NULL REFERENCES budgets(id),
    resource_id TEXT NOT NULL REFERENCES resources(id),
    amount TEXT NOT NULL,
    position INTEGER NOT NULL,
    PRIMARY KEY (budget_id, resource_id)
) STRICT;
CREATE INDEX prices_by_resource ON prices(resource_id);

CREATE TABLE analyses (
    budget_id TEXT NOT NULL REFERENCES budgets(id),
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    unit TEXT NOT NULL,
    productivity TEXT NOT NULL,
    position INTEGER NOT NULL,
    PRIMARY KEY (budget_id, id)
) STRICT;

CREATE TABLE components (
    budget_id TEXT NOT NULL,
    analysis_id TEXT NOT NULL,
    id TEXT NOT NULL,
    resource_id TEXT NOT NULL REFERENCES resources(id),
    mode TEXT NOT NULL CHECK (mode IN ('quantity', 'crew', 'percent_labor')),
    factor TEXT NOT NULL,
    position INTEGER NOT NULL,
    PRIMARY KEY (budget_id, analysis_id, id),
    FOREIGN KEY (budget_id, analysis_id) REFERENCES analyses(budget_id, id)
) STRICT;
CREATE INDEX components_by_resource ON components(resource_id);

CREATE TABLE nodes (
    budget_id TEXT NOT NULL,
    sub_budget_id TEXT NOT NULL,
    id TEXT NOT NULL,
    parent_id TEXT,
    kind TEXT NOT NULL CHECK (kind IN ('title', 'item')),
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    unit TEXT NOT NULL,
    quantity TEXT NOT NULL,
    analysis_id TEXT,
    position INTEGER NOT NULL,
    PRIMARY KEY (budget_id, id),
    UNIQUE (budget_id, sub_budget_id, id),
    FOREIGN KEY (budget_id, sub_budget_id) REFERENCES sub_budgets(budget_id, id),
    FOREIGN KEY (budget_id, sub_budget_id, parent_id)
        REFERENCES nodes(budget_id, sub_budget_id, id) DEFERRABLE INITIALLY DEFERRED,
    FOREIGN KEY (budget_id, analysis_id) REFERENCES analyses(budget_id, id)
) STRICT;
CREATE INDEX nodes_by_parent ON nodes(budget_id, sub_budget_id, parent_id);
CREATE INDEX nodes_by_analysis ON nodes(budget_id, analysis_id);

CREATE TABLE measurements (
    budget_id TEXT NOT NULL,
    node_id TEXT NOT NULL,
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('normal', 'steel')),
    count TEXT NOT NULL,
    length TEXT NOT NULL,
    width TEXT,
    height TEXT,
    weight_per_meter TEXT,
    position INTEGER NOT NULL,
    PRIMARY KEY (budget_id, node_id, id),
    FOREIGN KEY (budget_id, node_id) REFERENCES nodes(budget_id, id)
) STRICT;
