use super::{numeric_value, Dimensions, ExcelDateTime, PlanningGrid, Render, Template, Worksheet};

pub(super) fn write(
    sheet: &mut Worksheet,
    grid: &PlanningGrid,
    hh: bool,
    t: &Template,
    dim: &mut Dimensions,
) -> Render {
    let count = grid.curve_series_count;
    for (c, name) in grid.columns[1..=count].iter().enumerate() {
        let name = name.trim_end_matches(" (%)");
        let heading = match (count, name.split(" · ").next(), hh) {
            (1, Some("Programada"), true) => "Avance Programado HH",
            (1, Some("Programada"), false) => "Avance Programado",
            _ => name,
        };
        sheet.write_string_with_format(34, c as u16 + 3, heading, &t.style("35", 3))?;
    }
    let pct = t.style("38", 3);
    let date = t.style("38", 2);
    let number = t.style("38", 1);
    for (i, entry) in grid.rows.iter().enumerate() {
        let row = i as u32 + 36;
        dim.row(sheet, row, t.height(if i == 0 { "37" } else { "38" }))?;
        if i == 0 {
            sheet.write_blank(row, 1, &t.style("37", 1))?;
        } else {
            sheet.write_number_with_format(row, 1, i as f64, &number)?;
        }
        let d = ExcelDateTime::parse_from_str(&entry.cells[0])?;
        sheet.write_datetime_with_format(row, 2, &d, &date)?;
        for c in 1..=count {
            let col = c as u16 + 2;
            if let Some(value) = numeric_value(&entry.cells[c]) {
                sheet.write_number_with_format(row, col, value / 100., &pct)?;
            } else {
                sheet.write_blank(row, col, &pct)?;
            }
        }
    }
    Ok(())
}
