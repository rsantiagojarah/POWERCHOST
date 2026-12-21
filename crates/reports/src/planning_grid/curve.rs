mod table;
use super::{
    cost_month, excel_error, numeric_value, reference::Template, sans, Align, Dimensions,
    PlanningGrid, CURVE_DATA, FIRST,
};
use rust_xlsxwriter::{
    Chart, ChartFont, ChartFormat, ChartLine, ChartMarker, ChartMarkerType, ChartSolidFill,
    ChartType, ExcelDateTime, Format, Workbook, Worksheet, XlsxError,
};

type Render = Result<(), XlsxError>;

pub(super) fn chart(
    book: &mut Workbook,
    grid: &PlanningGrid,
    dim: &mut Dimensions,
) -> Result<(), String> {
    let count = grid.curve_series_count;
    if grid.rows.len() > 1_048_576 - 36
        || grid.rows.is_empty()
        || count == 0
        || count > 255
        || count >= grid.columns.len()
        || grid.columns.len() + 2 * count > 16_384
    {
        return Err("Revisa las series de la curva antes de exportar.".into());
    }
    let hh = grid.unit == "HH";
    let mut chart = Chart::new(if count == 1 {
        ChartType::ScatterSmoothWithMarkers
    } else {
        ChartType::ScatterStraightWithMarkers
    });
    chart.show_hidden_data();
    chart.title().set_hidden();
    // Keep the full series, accumulated amounts and chart coordinates together.
    // Each series needs its own date column when the cut dates differ.
    let data = book.worksheet_from_name(CURVE_DATA).map_err(excel_error)?;
    let date_time_format = Format::new().set_num_format("yyyy-mm-dd hh:mm:ss");
    let (mut first_date, mut last_date) = (f64::INFINITY, f64::NEG_INFINITY);
    let (mut min_percent, mut max_percent) = (0.0_f64, 100.0_f64);
    for col in 1..=count as u16 {
        let x_col = grid.columns.len() as u16 + (col - 1) * 2;
        let y_col = x_col + 1;
        let mut row = 0;
        for entry in &grid.rows {
            let Some(percent) = numeric_value(&entry.cells[col as usize]) else {
                continue;
            };
            let date = ExcelDateTime::parse_from_str(&entry.cells[0]).map_err(excel_error)?;
            // Each series begins at midnight with its zero origin. Cuts close at the end of their day.
            let date = if row == 0 && percent == 0.0 {
                date
            } else {
                date.and_hms_milli(23, 59, 59, 999).map_err(excel_error)?
            }
            .to_excel();
            data.write_number_with_format(row, x_col, date, &date_time_format)
                .map_err(excel_error)?;
            data.write_number(row, y_col, percent)
                .map_err(excel_error)?;
            first_date = first_date.min(date);
            last_date = last_date.max(date);
            min_percent = min_percent.min(percent);
            max_percent = max_percent.max(percent);
            row += 1;
        }
        if row == 0 {
            continue;
        }
        let series = chart.add_series();
        if col == 1 {
            let color = if hh { 0x00BF00 } else { 0x0000FF };
            series.set_format(ChartLine::new().set_color(color).set_width(2.25));
            series.set_marker(
                ChartMarker::new()
                    .set_type(ChartMarkerType::Circle)
                    .set_size(6)
                    .set_format(
                        ChartFormat::new()
                            .set_border(ChartLine::new().set_color(color))
                            .set_solid_fill(ChartSolidFill::new().set_color(0xffffff)),
                    ),
            );
        }
        series
            .set_name((CURVE_DATA, FIRST - 1, col))
            .set_categories((CURVE_DATA, 0, x_col, row - 1, x_col))
            .set_values((CURVE_DATA, 0, y_col, row - 1, y_col));
    }
    if !first_date.is_finite() {
        return Err("Agrega al menos un punto válido a la curva antes de exportar.".into());
    }
    if first_date == last_date {
        last_date += 1.0;
    }
    let mut axis = ChartFont::new();
    axis.set_name("Arial Narrow").set_size(8);
    let mut line = ChartLine::new();
    line.set_color(0xA8A8A8).set_width(0.5);
    chart
        .x_axis()
        .set_font(&axis)
        .set_major_gridlines_line(&line)
        .set_min(first_date)
        .set_max(last_date)
        .set_major_unit(((last_date - first_date) / 7.0).ceil())
        .set_num_format(if count == 1 && last_date - first_date < 365. {
            "dd/mm"
        } else {
            "dd/mm/yyyy"
        });
    chart
        .y_axis()
        .set_font(&axis)
        .set_major_gridlines_line(&line)
        .set_major_unit(20.)
        .set_minor_unit(10.)
        .set_minor_gridlines_line(line.set_color(0xDCDCDC))
        .set_min(min_percent)
        .set_max(max_percent)
        .set_num_format(r#"0.00"%""#);

    if count == 1 {
        chart.legend().set_hidden();
    }
    // Reserve rows 9–32 for the native chart, leaving the cuts table unobstructed.
    chart
        .chart_area()
        .set_format(ChartLine::new().set_color(0x000000));
    chart.set_width(600).set_height(332);
    let sheet = book.worksheet_from_index(0).map_err(excel_error)?;
    cover(sheet, grid, hh, &chart, dim).map_err(excel_error)
}

fn cover(
    sheet: &mut Worksheet,
    grid: &PlanningGrid,
    hh: bool,
    chart: &Chart,
    dim: &mut Dimensions,
) -> Render {
    let t = Template::load(if hh { "sh" } else { "s" });
    sheet
        .set_default_row_height(10.2)
        .set_paper_size(9)
        .set_print_scale(95)
        .set_print_center_horizontally(true)
        .set_screen_gridlines(false)
        .set_margins(10. / 25.4, 0., 14. / 25.4, 18. / 25.4, 0., 11. / 25.4)
        .set_footer(r#"&L&"Arial,Cursiva"&6P.&P/&N"#)
        .set_repeat_rows(0, 9)?;
    for col in 0..=9.max(grid.curve_series_count as u16 + 2) {
        dim.column(
            sheet,
            col,
            match col {
                0 => 6.6640625,
                1 => 4.6640625,
                _ => 10.6640625,
            },
        )?;
    }
    for row in [1, 2, 3, 4, 5, 6, 7, 8, 35, 36] {
        let key = row.to_string();
        dim.row(sheet, row - 1, t.height(&key))?;
        if matches!(row, 1 | 2 | 6 | 7) {
            for c in 0..10 {
                sheet.write_blank(row - 1, c, &t.style(&key, c as usize))?;
            }
        }
    }
    let title = if hh {
        "Curva ''S'' - Avance de Obra Físico (Horas Hombre)"
    } else {
        "Curva ''S'' - Avance de Obra"
    };
    let banner = if grid.letterhead_left.trim().is_empty() {
        &grid.client
    } else {
        &grid.letterhead_left
    };
    let date = cost_month(&grid.date, false);
    for (row, col, text) in [
        (1, 0, banner.as_str()),
        (1, 9, &grid.letterhead_right),
        (2, 0, title),
        (3, 0, "Proyecto"),
        (3, 2, &grid.project),
        (4, 0, "Cliente"),
        (4, 2, &grid.client),
        (5, 0, "Ubicación"),
        (5, 2, &grid.location),
        (5, 7, "Costo a :"),
        (5, 9, &date),
        (35, 1, "N"),
        (35, 2, "Fecha Corte"),
    ] {
        if !text.is_empty() {
            sheet.write_string_with_format(
                row - 1,
                col,
                text,
                &t.style(&row.to_string(), col as usize),
            )?;
        }
    }
    sheet.insert_chart_with_offset(8, 0, chart, 40, 0)?;
    let label = sans(8.).set_bold();
    for (start, caption, index, align) in [
        (1, "Inicio", 0, Align::Left),
        (7, "Término", grid.rows.len() - 1, Align::Right),
    ] {
        let d = ExcelDateTime::parse_from_str(&grid.rows[index].cells[0])?;
        let fmt = label
            .clone()
            .set_align(align)
            .set_num_format(format!(r#""{caption}: "dd/mm/yy"#));
        sheet.merge_range(32, start, 32, start + 2, "", &fmt)?;
        sheet.write_datetime_with_format(32, start, &d, &fmt)?;
    }
    table::write(sheet, grid, hh, &t, dim)
}
