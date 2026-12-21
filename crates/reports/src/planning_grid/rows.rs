use super::{numeric_value, sans, serif, Align, Format, GridRow, PlanningGrid};
use rust_xlsxwriter::{FormatUnderline, Worksheet, XlsxError};

// Detail sheet for the time report and raw series in a curve workbook.
fn style(g: &PlanningGrid, r: &GridRow, col: usize) -> Format {
    let mut f = sans(10.);
    if g.curve {
        return f;
    }
    match r.kind.as_str() {
        "sub" if col == 1 => f = serif(13.).set_underline(FormatUnderline::Single),
        "title" => {
            f = f
                .set_bold()
                .set_font_color(if r.depth == 1 { 0xff6600 } else { 0x6666ff });
            if col == 1 && r.depth <= 1 {
                f = f.set_underline(FormatUnderline::Single);
            }
        }
        _ => {}
    }
    if col == 1 {
        f = f
            .set_indent(r.depth.saturating_sub(1).min(15) as u8)
            .set_text_wrap();
    }
    if col == 2 {
        f = f.set_align(Align::Center);
    }
    f
}

pub(super) fn write(sheet: &mut Worksheet, g: &PlanningGrid) -> Result<(), XlsxError> {
    for (i, row) in g.rows.iter().enumerate() {
        let index = g.first() + i as u32;
        let name = if !g.curve && matches!(row.kind.as_str(), "sub" | "title") {
            row.cells[1].to_uppercase()
        } else {
            row.cells[1].clone()
        };
        if !g.curve {
            let cap = if row.kind == "sub" {
                25
            } else {
                50usize.saturating_sub(row.depth.saturating_mul(3)).max(12)
            };
            let lines = name
                .lines()
                .map(|line| line.chars().count().max(1).div_ceil(cap))
                .sum::<usize>()
                .clamp(1, 14);
            let height = if row.kind == "sub" { 25. } else { 14. };
            sheet.set_row_height(index, height * lines as f64)?;
        }
        for (j, cell) in row.cells.iter().enumerate() {
            let col = j as u16;
            let f = style(g, row, j);
            let text = if j == 1 { &name } else { cell };
            if text.is_empty() {
                sheet.write_blank(index, col, &f)?;
                continue;
            }
            if j >= if g.curve { 1 } else { 3 } {
                if let Some(value) = numeric_value(text) {
                    let fmt = match j {
                        _ if g.curve && j <= g.curve_series_count => r#"0.00"%""#,
                        _ if g.curve => "#,##0.00",
                        4 => "0.0000",
                        5 => "0.####",
                        6 | 7 => "0",
                        _ => "#,##0.00",
                    };
                    sheet.write_number_with_format(index, col, value, &f.set_num_format(fmt))?;
                    continue;
                }
            }
            sheet.write_string_with_format(index, col, text, &f)?;
        }
    }
    Ok(())
}
