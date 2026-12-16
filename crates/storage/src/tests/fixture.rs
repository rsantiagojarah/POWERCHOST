use std::path::Path;

use powerchost_domain::{
    Analysis, Budget, BudgetStatus, Component, ComponentMode, Folder, Footer, Measurement,
    MeasurementKind, Node, NodeKind, Price, Project, Resource, ResourceKind, SubBudget, Workspace,
};

use crate::{Store, StoredWorkspace};

pub(super) fn legacy_database(path: &Path, workspace: &Workspace, version: u32) -> StoredWorkspace {
    let mut store = Store::open(path).unwrap();
    let snapshot = store.save(0, workspace).unwrap();
    downgrade_components(&store);
    if version == 1 {
        store
            .connection
            .execute_batch("DROP TABLE budget_extensions")
            .unwrap();
    } else {
        store
            .save_extension(
                &workspace.projects[0].budgets[0].id,
                "programacion",
                1,
                0,
                &vec!["2026-11-24"],
            )
            .unwrap();
    }
    store
        .connection
        .execute_batch(
            "ALTER TABLE projects DROP COLUMN settings;
         ALTER TABLE budgets DROP COLUMN direct_administration;
         ALTER TABLE budgets DROP COLUMN consecutive_items;
         DROP TABLE project_catalogs;
         DROP INDEX analyses_unique_origin;
         ALTER TABLE analyses DROP COLUMN own_code;
         ALTER TABLE analyses DROP COLUMN origin_analysis_id;
         ALTER TABLE analyses DROP COLUMN origin_project_id;
         DROP TABLE analysis_registration;
         DROP TABLE analysis_codes;
         DROP TABLE analysis_groups;",
        )
        .unwrap();
    store
        .connection
        .pragma_update(None, "user_version", version)
        .unwrap();
    snapshot
}

pub(super) fn downgrade_components(store: &Store) {
    store.connection.execute_batch(
        "CREATE TABLE components_v4 (
           budget_id TEXT NOT NULL, analysis_id TEXT NOT NULL, id TEXT NOT NULL,
           resource_id TEXT NOT NULL REFERENCES resources(id),
           mode TEXT NOT NULL CHECK (mode IN ('quantity', 'crew', 'percent_labor')),
           factor TEXT NOT NULL, position INTEGER NOT NULL,
           PRIMARY KEY (budget_id, analysis_id, id),
           FOREIGN KEY (budget_id, analysis_id) REFERENCES analyses(budget_id, id)
         ) STRICT;
         INSERT INTO components_v4 SELECT budget_id, analysis_id, id, resource_id, mode, factor, position FROM components;
         DROP TABLE components;
         ALTER TABLE components_v4 RENAME TO components;
         CREATE INDEX components_by_resource ON components(resource_id);"
    ).unwrap();
}

pub(super) fn workspace() -> Workspace {
    Workspace {
        catalogs: Default::default(),
        folders: vec![
            Folder {
                id: "z1".into(),
                name: "Carpeta hija".into(),
                parent_id: Some("a1".into()),
            },
            Folder {
                id: "a1".into(),
                name: "Carpeta principal".into(),
                parent_id: None,
            },
        ],
        projects: vec![Project {
            id: "obra-1".into(),
            group_number: None,
            name: "Mejoramiento vial".into(),
            client: "Municipalidad".into(),
            location: "Lima".into(),
            folder_id: Some("z1".into()),
            budgets: vec![budget()],
            settings: None,
        }],
        resources: vec![Resource {
            id: "recurso-1".into(),
            code: "MAT01".into(),
            name: "Insumo de prueba".into(),
            unit: "m3".into(),
            kind: ResourceKind::Material,
            unified_index: Some("21".into()),
        }],
    }
}

fn budget() -> Budget {
    Budget {
        id: "revision-uno".into(),
        name: "Presupuesto inicial".into(),
        currency: "PEN".into(),
        status: BudgetStatus::Draft,
        workday_hours: "8.000000".into(),
        direct_administration: false,
        consecutive_items: false,
        sub_budgets: vec![SubBudget {
            id: "calzada".into(),
            name: "Calzada".into(),
            nodes: vec![
                Node {
                    id: "partida".into(),
                    parent_id: Some("obra-civil".into()),
                    kind: NodeKind::Item,
                    code: "01.01".into(),
                    name: "Perfilado de calzada".into(),
                    unit: "m2".into(),
                    quantity: "0.000100".into(),
                    analysis_id: Some("apu-1".into()),
                    measurements: vec![Measurement {
                        id: "detalle-1".into(),
                        name: "Primer tramo".into(),
                        kind: MeasurementKind::Normal,
                        count: "1.000000".into(),
                        length: "241.960000".into(),
                        width: Some("1".into()),
                        height: None,
                        weight_per_meter: None,
                    }],
                },
                Node {
                    id: "obra-civil".into(),
                    parent_id: None,
                    kind: NodeKind::Title,
                    code: "01".into(),
                    name: "Obra civil".into(),
                    unit: String::new(),
                    quantity: "0".into(),
                    analysis_id: None,
                    measurements: vec![],
                },
            ],
        }],
        prices: vec![Price {
            resource_id: "recurso-1".into(),
            amount: "10.05".into(),
        }],
        analyses: vec![Analysis {
            id: "apu-1".into(),
            code: None,
            own_code: String::new(),
            origin: None,
            name: "Perfilado".into(),
            unit: "m2".into(),
            productivity: "100.00".into(),
            components: vec![Component {
                id: "componente-1".into(),
                resource_id: "recurso-1".into(),
                sub_analysis_id: None,
                mode: ComponentMode::Quantity,
                factor: "1.000000".into(),
            }],
        }],
        footer: Footer {
            overhead_percent: "10.00".into(),
            profit_percent: "5.00".into(),
            tax_percent: "18.00".into(),
        },
    }
}
