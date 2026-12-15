use calamine::{open_workbook, Data, Reader, Xls, Xlsx};
use powerchost_domain::ResourceKind;
use rust_decimal::Decimal;
use serde::Serialize;
use std::path::Path;

#[derive(Debug, Serialize)]
pub struct ResourceImportFile {
    pub file_name: String,
    pub rows: Vec<ResourceImportRow>,
    pub issues: Vec<ResourceImportIssue>,
}

#[derive(Debug, Serialize)]
pub struct ResourceImportRow {
    pub row: u32,
    pub name: String,
    pub unit: String,
    pub kind: ResourceKind,
    pub amount: Option<String>,
    pub unified_index: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct ResourceImportIssue {
    pub row: u32,
    pub message: String,
}

pub fn read_resource_import(path: &Path) -> Result<ResourceImportFile, String> {
    let mut result = ResourceImportFile {
        file_name: path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned(),
        rows: Vec::new(),
        issues: Vec::new(),
    };
    let extension = path.extension().and_then(|value| value.to_str());
    match extension.map(str::to_ascii_lowercase).as_deref() {
        Some("xls") => read_xls(path, &mut result)?,
        Some("xlsx") => read_xlsx(path, &mut result)?,
        _ => return Err("Selecciona un libro de Excel con extensión .xls o .xlsx.".into()),
    }
    Ok(result)
}

fn read_xls(path: &Path, result: &mut ResourceImportFile) -> Result<(), String> {
    let mut workbook: Xls<_> = open_workbook(path).map_err(workbook_error)?;
    let sheet = workbook
        .worksheet_range_at(0)
        .ok_or_else(|| "El libro de Excel no tiene hojas.".to_string())?
        .map_err(sheet_error)?;
    if let (Some((first, _)), Some((last, _))) = (sheet.start(), sheet.end()) {
        for index in first.max(1)..=last {
            let columns = [0, 1, 2, 3, 4]
                .map(|column| sheet.get_value((index, column)).unwrap_or(&Data::Empty));
            append_row(result, index + 1, columns);
        }
    }
    Ok(())
}

fn read_xlsx(path: &Path, result: &mut ResourceImportFile) -> Result<(), String> {
    let mut workbook: Xlsx<_> = open_workbook(path).map_err(workbook_error)?;
    let first = workbook
        .sheets_metadata()
        .first()
        .map(|sheet| sheet.name.clone())
        .ok_or_else(|| "El libro de Excel no tiene hojas.".to_string())?;
    let mut reader = workbook
        .worksheet_cells_reader(&first)
        .map_err(sheet_error)?;
    let mut row = 1;
    let mut columns = [const { Data::Empty }; 5];
    while let Some(cell) = reader.next_cell().map_err(sheet_error)? {
        let (index, column) = cell.get_position();
        if index == 0 || column >= columns.len() as u32 {
            continue;
        }
        if row != index {
            append_row(result, row + 1, columns.each_ref());
            columns = [const { Data::Empty }; 5];
            row = index;
        }
        columns[column as usize] = cell.get_value().clone().into();
    }
    append_row(result, row + 1, columns.each_ref());
    Ok(())
}

fn workbook_error(error: impl std::fmt::Display) -> String {
    format!("No se pudo abrir el libro de Excel: {error}")
}

fn sheet_error(error: impl std::fmt::Display) -> String {
    format!("No se pudo leer la primera hoja: {error}")
}

fn append_row(result: &mut ResourceImportFile, row: u32, columns: [&Data; 5]) {
    if columns.iter().all(|cell| blank(cell)) {
        return;
    }
    match parse_row(row, columns) {
        Ok(entry) => result.rows.push(entry),
        Err(message) => result.issues.push(ResourceImportIssue { row, message }),
    }
}

fn parse_row(
    row: u32,
    [name, unit, price, kind, index]: [&Data; 5],
) -> Result<ResourceImportRow, String> {
    Ok(ResourceImportRow {
        row,
        name: required_text(name, "Nombre (A)")?,
        unit: required_text(unit, "Unidad (B)")?,
        amount: price_amount(price)?,
        kind: resource_kind(kind)?,
        unified_index: unified_index(index)?,
    })
}

fn blank(cell: &Data) -> bool {
    matches!(cell, Data::Empty) || matches!(cell, Data::String(text) if text.trim().is_empty())
}

fn required_text(cell: &Data, field: &str) -> Result<String, String> {
    match cell {
        Data::String(value) if !value.trim().is_empty() => Ok(value.trim().into()),
        _ => Err(format!("{field}: escribe un texto.")),
    }
}

fn resource_kind(cell: &Data) -> Result<ResourceKind, String> {
    match cell {
        Data::Int(1) | Data::Float(1.0) => Ok(ResourceKind::Labor),
        Data::Int(2) | Data::Float(2.0) => Ok(ResourceKind::Material),
        Data::Int(3) | Data::Float(3.0) => Ok(ResourceKind::Equipment),
        _ => Err("Tipo (D): usa 1 para mano de obra, 2 para materiales o 3 para equipo.".into()),
    }
}

fn price_amount(cell: &Data) -> Result<Option<String>, String> {
    if blank(cell) {
        return Ok(None);
    }
    let invalid =
        || "Precio (C): ingresa un valor no negativo con hasta dos decimales.".to_string();
    let source = match cell {
        Data::Int(value) => value.to_string(),
        Data::Float(value) if *value == 0.0 => "0".to_string(),
        Data::Float(value) => value.to_string(),
        Data::String(value) => value.trim().replace(',', "."),
        _ => return Err(invalid()),
    };
    let (whole, fraction) = source.split_once('.').unwrap_or((&source, ""));
    if whole.is_empty()
        || source.ends_with('.')
        || fraction.len() > 2
        || !whole
            .bytes()
            .chain(fraction.bytes())
            .all(|byte| byte.is_ascii_digit())
    {
        return Err(invalid());
    }
    let mut amount = Decimal::from_str_exact(&source).map_err(|_| invalid())?;
    amount.rescale(2);
    Ok(Some(amount.to_string()))
}

fn unified_index(cell: &Data) -> Result<Option<String>, String> {
    if blank(cell) {
        return Ok(None);
    }
    let invalid =
        || "Índice Unificado (E): usa uno o dos dígitos, o un código como 47-1.".to_string();
    let value = match cell {
        Data::Int(value) if (0..=99).contains(value) => *value as u8,
        Data::Float(value) if (0.0..=99.0).contains(value) && value.fract() == 0.0 => *value as u8,
        Data::String(value) => {
            let text = value.trim();
            if let Some((base, suffix)) = text.split_once('-') {
                if !(1..=2).contains(&base.len())
                    || !base.bytes().all(|byte| byte.is_ascii_digit())
                    || suffix.len() != 1
                    || !suffix.bytes().all(|byte| byte.is_ascii_digit())
                {
                    return Err(invalid());
                }
                let base = base.parse::<u8>().map_err(|_| invalid())?;
                return Ok(Some(format!("{base:02}-{suffix}")));
            }
            if text.len() > 2 || !text.bytes().all(|byte| byte.is_ascii_digit()) {
                return Err(invalid());
            }
            text.parse::<u8>().map_err(|_| invalid())?
        }
        _ => return Err(invalid()),
    };
    Ok(Some(format!("{value:02}")))
}
