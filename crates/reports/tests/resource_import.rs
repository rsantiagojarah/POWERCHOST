use powerchost_domain::ResourceKind;
use powerchost_reports::read_resource_import;
use rust_xlsxwriter::Workbook;

#[test]
fn accepts_new_2026_special_unified_index_from_excel() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("indice-47-1.xlsx");
    let mut workbook = Workbook::new();
    let sheet = workbook.add_worksheet();
    sheet.write_string(1, 0, "Especialista").unwrap();
    sheet.write_string(1, 1, "HH").unwrap();
    sheet.write_number(1, 3, 1).unwrap();
    sheet.write_string(1, 4, "47-1").unwrap();
    workbook.save(&path).unwrap();

    let result = read_resource_import(&path).unwrap();
    assert!(result.issues.is_empty(), "{:?}", result.issues);
    assert_eq!(result.rows[0].unified_index.as_deref(), Some("47-1"));
}

#[test]
fn reads_first_sheet_with_physical_columns_and_optional_values() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("insumos.xlsx");
    let mut workbook = Workbook::new();
    let sheet = workbook.add_worksheet();
    sheet.write_string(0, 0, "Encabezado ignorado").unwrap();
    sheet.write_string(1, 0, " Operario ").unwrap();
    sheet.write_string(1, 1, "HH").unwrap();
    sheet.write_number(1, 2, 28.95).unwrap();
    sheet.write_number(1, 3, 1).unwrap();
    sheet.write_number(1, 4, 47).unwrap();
    sheet.write_string(2, 5, "Ignorar columna F").unwrap();
    sheet.write_string(3, 0, "Arena").unwrap();
    sheet.write_string(3, 1, "M3").unwrap();
    sheet.write_number(3, 2, 0).unwrap();
    sheet.write_number(3, 3, 2).unwrap();
    sheet.write_string(3, 4, "04").unwrap();
    sheet.write_string(4, 0, "Equipo").unwrap();
    sheet.write_string(4, 1, "HM").unwrap();
    sheet.write_number(4, 3, 3).unwrap();
    workbook
        .add_worksheet()
        .write_string(1, 0, "Ignorar hoja")
        .unwrap();
    workbook.save(&path).unwrap();

    let result = read_resource_import(&path).unwrap();
    assert_eq!(result.file_name, "insumos.xlsx");
    assert!(result.issues.is_empty());
    let [labor, material, equipment] = result.rows.as_slice() else {
        panic!("Se esperaban tres insumos");
    };
    assert_eq!(
        (labor.row, labor.name.as_str(), labor.unit.as_str()),
        (2, "Operario", "HH")
    );
    assert_eq!(labor.kind, ResourceKind::Labor);
    assert_eq!(labor.amount.as_deref(), Some("28.95"));
    assert_eq!(labor.unified_index.as_deref(), Some("47"));
    assert_eq!((material.row, material.kind), (4, ResourceKind::Material));
    assert_eq!(material.amount.as_deref(), Some("0.00"));
    assert_eq!(material.unified_index.as_deref(), Some("04"));
    assert_eq!(
        (equipment.row, equipment.kind),
        (5, ResourceKind::Equipment)
    );
    assert_eq!(equipment.amount, None);
    assert_eq!(equipment.unified_index, None);
}

#[test]
fn reports_invalid_rows_with_absolute_numbers_and_keeps_valid_rows() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("errores.xlsx");
    let mut workbook = Workbook::new();
    let sheet = workbook.add_worksheet();
    sheet.write_string(3, 1, "HH").unwrap();
    sheet.write_number(3, 3, 1).unwrap();
    for row in 4..=8 {
        sheet.write_string(row, 0, "Insumo").unwrap();
        sheet.write_string(row, 1, "HH").unwrap();
        sheet.write_number(row, 3, 1).unwrap();
    }
    sheet.write_number(4, 3, 4).unwrap();
    sheet.write_number(5, 2, 12.345).unwrap();
    sheet.write_number(6, 2, -1).unwrap();
    sheet.write_number(7, 4, 100).unwrap();
    sheet.write_string(8, 2, "12,50").unwrap();
    sheet.write_number(8, 4, 0).unwrap();
    workbook.save(&path).unwrap();

    let result = read_resource_import(&path).unwrap();
    assert_eq!(
        result
            .issues
            .iter()
            .map(|issue| issue.row)
            .collect::<Vec<_>>(),
        [4, 5, 6, 7, 8]
    );
    for (issue, field) in
        result
            .issues
            .iter()
            .zip(["Nombre", "Tipo", "Precio", "Precio", "Índice Unificado"])
    {
        assert!(issue.message.contains(field), "{}", issue.message);
    }
    assert_eq!(result.rows.len(), 1);
    assert_eq!(result.rows[0].row, 9);
    assert_eq!(result.rows[0].amount.as_deref(), Some("12.50"));
    assert_eq!(result.rows[0].unified_index.as_deref(), Some("00"));
}

#[test]
fn rejects_unsupported_file_extension() {
    let error = read_resource_import(std::path::Path::new("insumos.csv")).unwrap_err();
    assert!(error.contains(".xls"));
    assert!(error.contains(".xlsx"));
}

#[test]
fn xlsx_ignores_cells_outside_import_columns() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("columnas.xlsx");
    let mut workbook = Workbook::new();
    let sheet = workbook.add_worksheet();
    sheet.write_string(1, 0, "Arena").unwrap();
    sheet.write_string(1, 1, "M3").unwrap();
    sheet.write_number(1, 3, 2).unwrap();
    sheet.write_string(6_999, 16_383, "Ignorar").unwrap();
    workbook.save(&path).unwrap();

    let result = read_resource_import(&path).unwrap();
    assert!(result.issues.is_empty());
    assert_eq!(result.rows.len(), 1);
    assert_eq!(
        (result.rows[0].row, result.rows[0].name.as_str()),
        (2, "Arena")
    );
}

#[test]
fn supported_price_remains_within_decimal_range_after_import() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("precio.XLSX");
    let mut workbook = Workbook::new();
    let sheet = workbook.add_worksheet();
    sheet.write_string(1, 0, "Insumo").unwrap();
    sheet.write_string(1, 1, "HH").unwrap();
    sheet
        .write_string(1, 2, "79228162514264337593543950335")
        .unwrap();
    sheet.write_number(1, 3, 1).unwrap();
    workbook.save(&path).unwrap();

    let result = read_resource_import(&path).unwrap();
    assert!(result.issues.is_empty());
    let price = result.rows[0].amount.as_deref().unwrap();
    assert_eq!(
        rust_decimal::Decimal::from_str_exact(price).unwrap(),
        rust_decimal::Decimal::MAX
    );
}
