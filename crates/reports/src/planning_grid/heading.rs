use super::{sans, serif, Align, PlanningGrid};
use rust_xlsxwriter::{Format, FormatBorder as Edge, Note, Worksheet, XlsxError};

type Result = std::result::Result<(), XlsxError>;

pub(super) fn span(
    sheet: &mut Worksheet,
    row: u32,
    first: u16,
    last: u16,
    text: &str,
    fmt: &Format,
) -> Result {
    if first == last {
        sheet.write_string_with_format(row, first, text, fmt)?;
    } else {
        sheet.merge_range(row, first, row, last, text, fmt)?;
    }
    Ok(())
}

fn info(sheet: &mut Worksheet, g: &PlanningGrid) -> Result {
    let last = g.last();

    let label = serif(10.);
    let field = sans(11.).set_font_name("Arial").set_text_wrap();
    let banner = if g.letterhead_left.trim().is_empty() {
        &g.client
    } else {
        &g.letterhead_left
    };
    let split = if g.letterhead_right.is_empty() {
        last
    } else {
        last / 2
    };
    span(
        sheet,
        0,
        0,
        split,
        banner,
        &label.clone().set_shrink().set_border_bottom(Edge::Dotted),
    )?;
    if split < last {
        span(
            sheet,
            0,
            split + 1,
            last,
            &g.letterhead_right,
            &label
                .clone()
                .set_align(Align::Right)
                .set_shrink()
                .set_border_bottom(Edge::Dotted),
        )?;
    }
    let top = 1;
    let title = g.heading();
    let size = 22.;
    sheet.set_row_height(top, size * 1.25)?;
    span(
        sheet,
        top,
        0,
        last,
        title,
        &serif(size).set_align(Align::Center).set_shrink(),
    )?;
    let base = 2;
    let fields = [("Proyecto", &g.project), ("Cliente", &g.client)];
    for (index, (key, text)) in fields.iter().enumerate() {
        let r = base + index as u32;
        sheet.set_row_height(
            r,
            16. * (text.chars().count().max(1).div_ceil(100) as f64).min(20.),
        )?;
        sheet.write_string_with_format(r, 0, *key, &label)?;
        span(sheet, r, 1, last, &format!(": {text}"), &field)?;
    }
    let date = super::cost_month(&g.date, false);
    let (a, b, c, d) = ("Ubicación", &g.location, "Costo a", &date);
    let r = base + 2;
    sheet.set_row_height(r, 16.)?;
    sheet.write_string_with_format(r, 0, a, &label)?;
    span(
        sheet,
        r,
        1,
        3,
        &format!(": {b}"),
        &field.clone().unset_text_wrap().set_shrink(),
    )?;
    sheet.write_string_with_format(r, 4, c, &label)?;
    span(
        sheet,
        r,
        5,
        last,
        &format!(": {d}"),
        &field.unset_text_wrap().set_shrink(),
    )?;
    let context = format!(
        "Presupuesto: {}\nUnidad: {}\nFecha de costos: {}",
        g.budget, g.unit, g.date
    );
    sheet.insert_note(top, 0, &Note::new(&context))?;
    Ok(())
}

pub(super) fn write(sheet: &mut Worksheet, g: &PlanningGrid) -> Result {
    if g.curve {
        let last = g.last();
        for (i, line) in [
            g.title.clone(),
            g.project.clone(),
            g.client.clone(),
            g.location.clone(),
            format!("{} · {} · {}", g.budget, g.date, g.unit),
        ]
        .iter()
        .enumerate()
        {
            let fmt = if i == 0 {
                serif(18.).set_align(Align::Center)
            } else {
                sans(11.)
            };
            span(sheet, i as u32, 0, last, line, &fmt.set_shrink())?;
        }
        sheet.set_row_height(0, 26)?;
    } else {
        info(sheet, g)?;
    }
    let head = serif(10.)
        .set_align(Align::Center)
        .set_text_wrap()
        .set_border_top(Edge::Medium)
        .set_border_bottom(Edge::Medium);
    sheet.set_row_height(5, if g.curve { 46 } else { 21 })?;
    for (j, column) in g.columns.iter().enumerate() {
        let width = if g.curve {
            32.
        } else {
            [14., 57., 10., 13., 13., 11., 8., 10.][j]
        };
        sheet.set_column_width(j as u16, width)?;
        sheet.write_string_with_format(5, j as u16, column, &head)?;
    }
    Ok(())
}
