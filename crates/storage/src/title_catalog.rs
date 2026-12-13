use powerchost_domain::{apply_title_catalog, TitleCatalog, TitleCatalogAction};
use rusqlite::TransactionBehavior;
use serde::{Deserialize, Serialize};

use crate::{advance_revision, check_revision, database_error, project_data, revision, Store};

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct TitleCatalogReceipt {
    pub revision: u64,
    pub catalog: TitleCatalog,
    pub selected_id: Option<String>,
}

impl Store {
    pub fn update_title_catalog(
        &mut self,
        expected_revision: u64,
        action: TitleCatalogAction,
    ) -> Result<TitleCatalogReceipt, String> {
        let transaction = self
            .connection
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(database_error)?;
        let current_revision = revision(&transaction).map_err(database_error)?;
        check_revision(expected_revision, current_revision)?;
        let mut catalogs = project_data::catalogs(&transaction).map_err(database_error)?;
        let selected_id = apply_title_catalog(&mut catalogs.titles, action)?;
        project_data::write_catalogs(&transaction, &catalogs).map_err(database_error)?;
        let revision = advance_revision(&transaction, current_revision)?;
        transaction.commit().map_err(database_error)?;
        Ok(TitleCatalogReceipt {
            revision,
            catalog: catalogs.titles,
            selected_id,
        })
    }
}
