mod catalog;
mod closed;
mod extensions;
mod project_data;
mod project_exchange;
mod read;
mod register;
mod schema;
mod tags;
mod title_catalog;
mod write;

use std::{path::Path, time::Duration};

use powerchost_domain::{validate_workspace, Workspace};
use rusqlite::{params, Connection, Row, TransactionBehavior};
use serde::{Deserialize, Serialize};

pub use extensions::Extension;
pub use project_exchange::{ArchiveExtension, ProjectArchive};
pub use title_catalog::TitleCatalogReceipt;

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct StoredWorkspace {
    pub revision: u64,
    pub data: Workspace,
}

pub struct Store {
    connection: Connection,
}

const REVISION_LIMIT: &str = "La base de datos alcanzó el límite de revisiones.";

impl Store {
    pub fn open(path: impl AsRef<Path>) -> Result<Self, String> {
        let mut connection = Connection::open(path).map_err(database_error)?;
        connection
            .busy_timeout(Duration::from_secs(5))
            .map_err(database_error)?;
        connection
            .pragma_update(None, "foreign_keys", true)
            .map_err(database_error)?;
        schema::migrate(&mut connection)?;
        Ok(Self { connection })
    }

    pub fn load(&self) -> Result<StoredWorkspace, String> {
        let transaction = self
            .connection
            .unchecked_transaction()
            .map_err(database_error)?;
        let workspace = load_snapshot(&transaction).map_err(database_error)?;
        transaction.commit().map_err(database_error)?;
        Ok(workspace)
    }

    pub fn save(
        &mut self,
        expected_revision: u64,
        data: &Workspace,
    ) -> Result<StoredWorkspace, String> {
        let transaction = self
            .connection
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(database_error)?;
        let current_revision = revision(&transaction).map_err(database_error)?;
        check_revision(expected_revision, current_revision)?;
        let previous = read::workspace(&transaction).map_err(database_error)?;
        let mut data = data.clone();
        project_data::preserve_legacy_data(&previous, &mut data)?;
        validate_workspace(&data)?;
        catalog::normalize(&transaction, &mut data)?;
        closed::protect(&previous, &data)?;

        write::replace_workspace(&transaction, &data).map_err(database_error)?;
        extensions::remove_orphans(&transaction).map_err(database_error)?;
        let revision = advance_revision(&transaction, current_revision)?;
        transaction.commit().map_err(database_error)?;
        Ok(StoredWorkspace { revision, data })
    }
}

fn check_revision(expected: u64, current: u64) -> Result<(), String> {
    if current != expected {
        return Err(format!(
            "La revisión de guardado {expected} está desactualizada. \
             La revisión actual es {current}. Vuelve a abrir los datos antes de guardar."
        ));
    }
    Ok(())
}

fn advance_revision(connection: &Connection, current: u64) -> Result<u64, String> {
    let next = current.checked_add(1).ok_or(REVISION_LIMIT)?;
    let sql_revision = i64::try_from(next).map_err(|_| REVISION_LIMIT)?;
    connection
        .execute(
            "UPDATE workspace_version SET revision = ? WHERE singleton = 1",
            params![sql_revision],
        )
        .map_err(database_error)?;
    Ok(next)
}

fn load_snapshot(connection: &Connection) -> rusqlite::Result<StoredWorkspace> {
    Ok(StoredWorkspace {
        revision: revision(connection)?,
        data: read::workspace(connection)?,
    })
}

fn revision(connection: &Connection) -> rusqlite::Result<u64> {
    connection.query_row(
        "SELECT revision FROM workspace_version WHERE singleton = 1",
        [],
        |row| read_unsigned(row, 0),
    )
}

fn read_unsigned(row: &Row<'_>, index: usize) -> rusqlite::Result<u64> {
    let value: i64 = row.get(index)?;
    u64::try_from(value).map_err(|_| rusqlite::Error::IntegralValueOutOfRange(index, value))
}

fn database_error(error: rusqlite::Error) -> String {
    format!("Error de almacenamiento SQLite. {error}")
}

#[cfg(test)]
mod tests;
