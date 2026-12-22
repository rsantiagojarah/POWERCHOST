#[path = "../../domain/tests/common/mod.rs"]
mod common;

use calamine::{open_workbook, Data, Reader, Xlsx};
use powerchost_domain::{ComponentMode, Project, ResourceKind};
use powerchost_reports::{export_print, PrintSelection};

#[test]
fn both_listings_group_mixed_inputs_before_the_grand_total() {
    let (mut budget, mut resources) = common::reference_budget();
    budget.sub_budgets[0].nodes.truncate(1);
    let item = &mut budget.sub_budgets[0].nodes[0];
    item.parent_id = None;
    item.quantity = "1".into();
    resources[1].name = "Arena".into();
    resources[1].kind = ResourceKind::Material;
    let parts = &mut budget.analyses[0].components;
    parts.remove(0);
    parts.reverse();
    for part in parts {
        part.mode = ComponentMode::Quantity;
        part.factor = "1".into();
    }
    let project = Project {
        id: "obra".into(),
        name: "Prueba".into(),
        client: "Cliente".into(),
        location: "Lima".into(),
        group_number: None,
        folder_id: None,
        budgets: vec![],
        settings: None,
    };
    let dir = tempfile::tempdir().unwrap();
    let selection = PrintSelection {
        total_supplies: true,
        supplies: vec!["infraestructura".into()],
        ..Default::default()
    };
    export_print(
        &project,
        &budget,
        &resources,
        &Default::default(),
        &[],
        &selection,
        dir.path(),
    )
    .unwrap();
    for (file, sheet, first) in [
        ("05 Listado Total de Insumos.xlsx", "SP0", 10),
        ("05.01 Listado de Insumos Infraestructura.xlsx", "SP1", 11),
    ] {
        let mut book: Xlsx<_> = open_workbook(dir.path().join(file)).unwrap();
        let data = book.worksheet_range(sheet).unwrap();
        let mut cursor = first;
        for (group, names, subtotal) in [
            ("Mano de Obra", vec!["Capataz", "Peón"], 52.39),
            ("Materiales", vec!["Arena"], 28.95),
            ("Equipos", vec!["Compactador"], 25.0),
        ] {
            assert_eq!(
                data.get_value((cursor, 2)),
                Some(&Data::String(group.into())),
                "{file}"
            );
            cursor += 1;
            for name in names {
                assert_eq!(
                    data.get_value((cursor, 2)),
                    Some(&Data::String(name.into()))
                );
                cursor += 1;
            }
            let label = format!("Subtotal de {}", group.to_lowercase());
            assert_eq!(data.get_value((cursor, 2)), Some(&Data::String(label)));
            assert_eq!(data.get_value((cursor, 7)), Some(&Data::Float(subtotal)));
            cursor += 1;
        }
        let total = Data::String("TOTAL DE INSUMOS".into());
        assert_eq!(data.get_value((cursor + 1, 2)), Some(&total));
        assert_eq!(data.get_value((cursor + 1, 7)), Some(&Data::Float(106.34)));
    }
}
