use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::{de::DeserializeOwned, Serialize};

use crate::{database_error, revision, Store, REVISION_LIMIT};

#[derive(Debug, Serialize)]
pub struct Extension<T> {
    pub version: u64,
    pub data: T,
}

impl Store {
    pub fn load_extension<T: DeserializeOwned>(
        &self,
        budget_id: &str,
        feature: &str,
        expected_revision: u64,
    ) -> Result<Option<Extension<T>>, String> {
        let tx = self
            .connection
            .unchecked_transaction()
            .map_err(database_error)?;
        verify_budget(&tx, budget_id, expected_revision)?;
        let row = tx.query_row(
            "SELECT version, payload FROM budget_extensions WHERE budget_id = ? AND feature = ?",
            params![budget_id, feature],
            |row| Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?)),
        ).optional().map_err(database_error)?;
        tx.commit().map_err(database_error)?;
        row.map(|(version, payload)| {
            Ok(Extension {
                version: u64::try_from(version).map_err(|_| REVISION_LIMIT)?,
                data: serde_json::from_str(&payload)
                    .map_err(|error| format!("Datos incompatibles del módulo: {error}"))?,
            })
        })
        .transpose()
    }

    pub fn save_extension<T: Serialize>(
        &mut self,
        budget_id: &str,
        feature: &str,
        expected_revision: u64,
        expected_version: u64,
        data: &T,
    ) -> Result<u64, String> {
        let payload =
            serde_json::to_string(data).map_err(|error| format!("Datos inválidos: {error}"))?;
        let tx = self
            .connection
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(database_error)?;
        verify_budget(&tx, budget_id, expected_revision)?;
        let current_version = tx
            .query_row(
                "SELECT version FROM budget_extensions WHERE budget_id = ? AND feature = ?",
                params![budget_id, feature],
                |row| row.get::<_, i64>(0),
            )
            .optional()
            .map_err(database_error)?
            .unwrap_or_default();
        let version = i64::try_from(expected_version).map_err(|_| REVISION_LIMIT)?;
        if current_version != version {
            return Err(
                "Se actualizaron los datos de este módulo. Vuelve a abrirlos antes de guardar."
                    .into(),
            );
        }
        let next = version.checked_add(1).ok_or(REVISION_LIMIT)?;
        tx.execute(
            "INSERT INTO budget_extensions (budget_id, feature, version, payload) VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(budget_id, feature) DO UPDATE SET version = excluded.version, payload = excluded.payload",
            params![budget_id, feature, next, payload],
        ).map_err(database_error)?;
        tx.commit().map_err(database_error)?;
        u64::try_from(next).map_err(|_| REVISION_LIMIT.into())
    }
}

fn verify_budget(
    connection: &Connection,
    budget_id: &str,
    expected_revision: u64,
) -> Result<(), String> {
    if revision(connection).map_err(database_error)? != expected_revision {
        return Err(
            "Los datos del presupuesto cambiaron. Vuelve a cargarlos antes de continuar.".into(),
        );
    }
    let exists: bool = connection
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM budgets WHERE id = ?)",
            [budget_id],
            |row| row.get(0),
        )
        .map_err(database_error)?;
    if !exists {
        return Err("El presupuesto solicitado no existe.".into());
    }
    Ok(())
}

pub(crate) fn remove_orphans(connection: &Connection) -> rusqlite::Result<()> {
    connection.execute(
        "DELETE FROM budget_extensions WHERE NOT EXISTS
            (SELECT 1 FROM budgets WHERE budgets.id = budget_extensions.budget_id)",
        [],
    )?;
    Ok(())
}
