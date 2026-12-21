use rusqlite::{Connection, TransactionBehavior};

use crate::database_error;

const APPLICATION_ID: i32 = 0x5043_4854;
const SCHEMA_VERSION: u32 = 6;

pub(crate) fn migrate(connection: &mut Connection) -> Result<(), String> {
    let transaction = connection
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(database_error)?;
    let version: u32 = transaction
        .pragma_query_value(None, "user_version", |row| row.get(0))
        .map_err(database_error)?;
    let application_id: i32 = transaction
        .pragma_query_value(None, "application_id", |row| row.get(0))
        .map_err(database_error)?;

    match (application_id, version) {
        (0, 0) => initialize(&transaction)?,
        (APPLICATION_ID, 1..=SCHEMA_VERSION) => (),
        (APPLICATION_ID, version) => {
            return Err(format!(
                "La versión {version} de la base no es compatible con esta aplicación."
            ));
        }
        _ => return Err("La base de datos no corresponde a PowerChost.".into()),
    }

    if version < 2 {
        transaction
            .execute_batch(include_str!("schema_v2.sql"))
            .map_err(database_error)?;
    }
    if version < 3 {
        transaction
            .execute_batch(include_str!("schema_v3.sql"))
            .map_err(database_error)?;
    }
    if version < 4 {
        transaction
            .execute_batch(include_str!("schema_v4.sql"))
            .map_err(database_error)?;
    }
    if version < 5 {
        transaction
            .execute_batch(include_str!("schema_v5.sql"))
            .map_err(database_error)?;
    }
    if version < 6 {
        transaction
            .execute_batch(include_str!("schema_v6.sql"))
            .map_err(database_error)?;
    }
    if version != SCHEMA_VERSION {
        transaction
            .pragma_update(None, "user_version", SCHEMA_VERSION)
            .map_err(database_error)?;
    }
    transaction.commit().map_err(database_error)
}

fn initialize(connection: &Connection) -> Result<(), String> {
    let has_objects: bool = connection
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM sqlite_schema WHERE name NOT GLOB 'sqlite_*')",
            [],
            |row| row.get(0),
        )
        .map_err(database_error)?;
    if has_objects {
        return Err("La base de datos existente no corresponde a PowerChost.".into());
    }
    connection
        .execute_batch(include_str!("schema_v1.sql"))
        .map_err(database_error)?;
    connection
        .pragma_update(None, "application_id", APPLICATION_ID)
        .map_err(database_error)
}
