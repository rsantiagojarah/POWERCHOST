use rusqlite::{params, Connection};

pub(super) fn exists(
    connection: &Connection,
    budget_id: &str,
    analysis_id: &str,
) -> rusqlite::Result<bool> {
    connection.query_row(
        "SELECT EXISTS(SELECT 1 FROM analysis_registration
         WHERE budget_id = ? AND analysis_id = ?
         AND saved_revision = (SELECT revision FROM workspace_version WHERE singleton = 1))",
        params![budget_id, analysis_id],
        |row| row.get(0),
    )
}

pub(super) fn record(
    connection: &Connection,
    budget_id: &str,
    analysis_id: &str,
) -> rusqlite::Result<()> {
    connection.execute(
        "INSERT INTO analysis_registration (singleton, budget_id, analysis_id, saved_revision)
         VALUES (1, ?, ?, (SELECT revision FROM workspace_version WHERE singleton = 1))
         ON CONFLICT(singleton) DO UPDATE SET
         budget_id = excluded.budget_id, analysis_id = excluded.analysis_id,
         saved_revision = excluded.saved_revision",
        params![budget_id, analysis_id],
    )?;
    Ok(())
}
