use super::{
    numeric_value, reference::Template, Dimensions, GridRow, Layout, PlanningGrid, CALENDAR_FIRST,
};
use rust_xlsxwriter::{Worksheet, XlsxError};

type Result = std::result::Result<(), XlsxError>;

pub(super) fn write(
    sheet: &mut Worksheet,
    g: &PlanningGrid,
    qty: bool,
) -> std::result::Result<Dimensions, XlsxError> {
    let template = Template::load(match g.layout {
        Layout::Resources => "cai",
        Layout::Quantities => "caic",
        Layout::Mixed => "calenmixto",
        Layout::Hh => "cvhh",
        _ => "cv",
    });
    sheet.set_name(if qty {
        "Cantidades"
    } else {
        "Calendario Valorizado"
    })?;
    sheet
        .set_landscape()
        .set_paper_size(9)
        .set_print_center_horizontally(true)
        .set_default_row_height(10.2)
        .set_margins(1. / 2.54, 1. / 2.54, 1.5 / 2.54, 2.5 / 2.54, 0., 1.5 / 2.54)
        .set_footer(r#"&R&"Times New Roman,Negrita Cursiva"&8Página &P de &N"#);
    sheet.set_repeat_rows(0, 8)?;
    if g.last() <= 9 {
        sheet.set_print_scale(85);
    } else {
        sheet.set_print_fit_to_pages(1, 0);
    }
    let mut view = View {
        sizes: Dimensions::default(),
        g,
        t: template,
        qty,
        last: g.last() as usize,
    };
    view.head(sheet)?;
    let mut index = CALENDAR_FIRST;
    let mut bottom = false;
    for row in g.rows.iter().chain(&g.excel_footer) {
        let footer = matches!(row.kind.as_str(), "summary" | "total");
        if footer
            && (qty
                || g.layout == Layout::Quantities
                || (row.kind == "total"
                    && g.layout == Layout::Resources
                    && !g.excel_footer.is_empty()))
        {
            continue;
        }
        let first = footer && !bottom;
        if first {
            view.space(sheet, index)?;
            index += 1;
            bottom = true;
        }
        view.line(sheet, index, row, first)?;
        index += 1;
    }
    if !bottom {
        view.space(sheet, index)?;
    }
    Ok(view.sizes)
}

mod header;

struct View<'a> {
    sizes: Dimensions,
    g: &'a PlanningGrid,
    t: Template,
    qty: bool,
    last: usize,
}

impl View<'_> {
    fn space(&mut self, s: &mut Worksheet, index: u32) -> Result {
        self.sizes.row(s, index, self.t.height("space"))?;
        for j in 0..=self.last {
            s.write_blank(index, j as u16, &self.t.period_style("space", j, self.last))?;
        }
        Ok(())
    }

    fn line(&mut self, s: &mut Worksheet, index: u32, r: &GridRow, first: bool) -> Result {
        let g = self.g;
        let mixed = g.layout == Layout::Mixed;
        let desc = &r.cells[1];
        let key = match r.kind.as_str() {
            "sub" => "sub",
            "title" if g.consolidated() => "category",
            "title" if r.depth <= 1 => "title",
            "title" => "heading",
            "resource" => "resource",
            "item" => "item",
            _ if first => "first",
            "total" => "total",
            _ if r.variable == "PT" => "total",
            _ if desc == "Avance del período (%)" => "progress",
            _ if desc == "Avance acumulado (%)" => "percent",
            _ if matches!(desc.as_str(), "Total acumulado" | "Horas hombre acumuladas") => "acc",
            _ => "footer",
        };
        if !self.t.has(key) {
            return Err(XlsxError::ParameterError(format!(
                "Fila incompatible con este calendario: {}",
                r.kind
            )));
        }
        let name = match key {
            "acc" => "TOTAL ACUMULADO".into(),
            "progress" => "PORCENTAJE DE AVANCE".into(),
            "percent" => "PORCENTAJE ACUMULADO".into(),
            "resource" if mixed => format!("- {desc}"),
            "resource" | "item" => desc.to_owned(),
            _ if desc == "Impuesto" && r.variable == "IGV" => "IGV".into(),
            _ if desc == "Subtotal" => "SUB TOTAL".into(),
            _ => desc.to_uppercase(),
        };
        let group = matches!(key, "category" | "sub" | "title" | "heading");
        let detail = matches!(key, "item" | "resource");
        let final_series = matches!(key, "acc" | "progress" | "percent");
        let height = self.t.height(key);
        if height != 10.2 {
            self.sizes.row(s, index, height)?;
        }
        for j in 0..=self.last {
            let mut fmt = self.t.period_style(key, j, self.last);
            if j == 1 && matches!(key, "heading" | "item" | "resource") && !g.consolidated() {
                let depth = (r.depth.min(8) * 2).saturating_sub(1) + usize::from(key == "resource");
                fmt = fmt.set_indent(depth.min(15) as u8);
            }
            let col = j as u16;
            if j == 1 {
                s.write_string_with_format(index, col, &name, &fmt)?;
                continue;
            }
            if j == 0 && !r.cells[0].is_empty() && !(mixed && key == "resource") {
                let code = if g.consolidated() {
                    r.cells[0].clone()
                } else {
                    format!(" {}", r.cells[0])
                };
                s.write_string_with_format(index, col, code, &fmt)?;
                continue;
            }
            if group || j == 0 || (final_series && (j < 6 || j == self.last)) {
                s.write_blank(index, col, &fmt)?;
                continue;
            }
            let text = if j == 3 && !detail {
                &r.rate
            } else if j == 5 && !detail {
                &r.cells[self.last]
            } else if mixed && !self.qty && detail && j == self.last {
                &r.cells[5]
            } else if mixed && !self.qty && detail && j >= 6 {
                &r.valued[j - 6]
            } else {
                &r.cells[j]
            };
            if text.is_empty() {
                s.write_blank(index, col, &fmt)?;
            } else if j == 2 {
                s.write_string_with_format(index, col, text, &fmt)?;
            } else if j == 3 && !detail {
                s.write_string_with_format(
                    index,
                    col,
                    format!("{} %", text.trim_end_matches('%')),
                    &fmt,
                )?;
            } else if let Some(v) = numeric_value(text) {
                let n = if matches!(key, "progress" | "percent") {
                    v / 100.
                } else {
                    v
                };
                s.write_number_with_format(index, col, n, &fmt)?;
            } else {
                s.write_string_with_format(index, col, text, &fmt)?;
            }
        }
        Ok(())
    }
}
