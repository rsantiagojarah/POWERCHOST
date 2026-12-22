use serde::Deserialize;
use std::collections::BTreeMap;
use std::fmt::Write;

#[derive(Deserialize)]
struct Layout {
    repeat: usize,
    extra: u32,
    width: char,
    head: String,
    tail: String,
    styles: String,
    models: Vec<(String, bool, BTreeMap<char, u32>)>,
    rows: Vec<usize>,
}

pub(super) struct Sheet {
    layout: Layout,
    rows: Vec<Row>,
    pub(super) repeat: usize,
}

#[derive(Default)]
struct Cell {
    style: u32,
    value: String,
    numeric: bool,
    wrap: bool,
}

pub(super) struct Row {
    extra: u32,
    height: String,
    fixed: bool,
    cells: BTreeMap<char, Cell>,
    ranges: Vec<(char, char)>,
}

impl Row {
    pub fn single_line(&mut self, first: char, last: char, text: &str) -> &mut Self {
        if first < last {
            self.merge(first, last);
        }
        self.text(
            first,
            text.lines()
                .collect::<Vec<_>>()
                .join(" ")
                .replace(['\r', '\t'], " "),
        )
    }

    pub fn text(&mut self, col: char, value: impl ToString) -> &mut Self {
        let cell = self.cells.entry(col).or_default();
        cell.value = value.to_string();
        cell.numeric = false;
        self
    }

    pub fn number(&mut self, col: char, value: impl ToString) -> &mut Self {
        let cell = self.cells.entry(col).or_default();
        cell.value = value.to_string();
        cell.numeric = true;
        self
    }

    pub fn style(&mut self, col: char, style: u32) -> &mut Self {
        self.cells.entry(col).or_default().style = style;
        self
    }

    pub fn money(&mut self, col: char, value: impl ToString) -> &mut Self {
        self.style(col, self.extra).number(col, value)
    }
    pub fn bold_money(&mut self, col: char, value: impl ToString) -> &mut Self {
        self.style(col, self.extra + 1).number(col, value)
    }
    pub fn bold(&mut self, col: char, value: impl ToString) -> &mut Self {
        self.style(col, self.extra + 2).text(col, value)
    }
    pub fn wrap(&mut self, col: char, width: usize) -> &mut Self {
        self.span(col, col, width)
    }
    pub fn merge(&mut self, first: char, last: char) {
        self.ranges.push((first, last));
    }
    pub fn span(&mut self, col: char, last: char, width: usize) -> &mut Self {
        let cell = self.cells.entry(col).or_default();
        let lines: usize = cell
            .value
            .lines()
            .map(|s| s.chars().count().div_ceil(width).max(1))
            .sum();
        if lines > 1 {
            cell.wrap = true;
            if last > col {
                self.ranges.push((col, last));
            }
            let h = self.height.parse::<usize>().unwrap_or(0);
            self.height = h.max(14 * lines + 5).min(409).to_string();
            self.fixed = true;
        }
        self
    }
}

impl Sheet {
    pub(super) fn new(source: &str) -> Result<Self, String> {
        let layout: Layout = serde_json::from_str(source)
            .map_err(|e| format!("Formato de impresión inválido: {e}"))?;
        Ok(Self {
            repeat: layout.repeat,
            layout,
            rows: vec![],
        })
    }

    pub fn row(&mut self, model: usize) -> &mut Row {
        let (height, fixed, styles) = &self.layout.models[self.layout.rows[model]];
        self.rows.push(Row {
            extra: self.layout.extra,
            height: height.clone(),
            fixed: *fixed,
            cells: styles
                .iter()
                .map(|(&c, &style)| {
                    (
                        c,
                        Cell {
                            style,
                            ..Default::default()
                        },
                    )
                })
                .collect(),
            ranges: vec![],
        });
        self.rows.last_mut().unwrap()
    }

    pub fn blank(&mut self) {
        self.row(0);
    }

    // Las muestras sin detalle solo tienen separadores de 5–6 puntos.
    pub fn detail(&mut self) -> &mut Row {
        let row = self.row(0);
        row.height = "13.2".into();
        row.fixed = true;
        row
    }

    pub(super) fn write(&self, out: &mut std::fs::File, index: usize) -> Result<(), String> {
        if self.rows.len() > 1_048_576 {
            return Err("El informe supera el límite de filas de Excel.".into());
        }
        let mut xml = String::from(
            r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:x14ac="http://schemas.microsoft.com/office/spreadsheetml/2009/9/ac">"#,
        );
        write!(xml,r#"<dimension ref="A1:{}{}"/><sheetViews><sheetView showGridLines="0" tabSelected="1" workbookViewId="0"/></sheetViews>{}<sheetData>"#,self.layout.width,self.rows.len(),self.layout.head).unwrap();
        let mut merges = vec![];
        for (i, row) in self.rows.iter().enumerate() {
            let n = i + 1;
            write!(xml, r#"<row r="{n}""#).unwrap();
            if !row.height.is_empty() {
                write!(xml, r#" ht="{}""#, row.height).unwrap();
            }
            if row.fixed {
                xml.push_str(r#" customHeight="1""#);
            }
            xml.push('>');
            for (&col, cell) in &row.cells {
                let style = if cell.wrap {
                    cell.style + self.layout.extra + 3
                } else {
                    cell.style
                };
                write!(xml, r#"<c r="{col}{n}" s="{style}""#).unwrap();
                if cell.value.is_empty() {
                    xml.push_str("/>");
                } else if cell.numeric {
                    if !cell.value.parse::<f64>().is_ok_and(f64::is_finite) {
                        return Err(format!("Importe inválido en {col}{n}."));
                    }
                    write!(xml, "><v>{}</v></c>", cell.value).unwrap();
                } else {
                    if cell.value.encode_utf16().count() > 32767 {
                        return Err(format!("Texto demasiado largo en {col}{n}."));
                    }
                    xml.push_str(r#" t="inlineStr"><is><t xml:space="preserve">"#);
                    for c in cell.value.chars() {
                        match c {
                            '&' => xml.push_str("&amp;"),
                            '<' => xml.push_str("&lt;"),
                            '>' => xml.push_str("&gt;"),
                            '\t' | '\n' | '\r' => xml.push(c),
                            '\u{0}'..='\u{1f}' | '\u{fffe}' | '\u{ffff}' => xml.push(' '),
                            _ => xml.push(c),
                        }
                    }
                    xml.push_str("</t></is></c>");
                }
            }
            xml.push_str("</row>");
            for (a, b) in &row.ranges {
                merges.push(format!(r#"<mergeCell ref="{a}{n}:{b}{n}"/>"#));
            }
        }
        xml.push_str("</sheetData>");
        if !merges.is_empty() {
            write!(
                xml,
                r#"<mergeCells count="{}">{}</mergeCells>"#,
                merges.len(),
                merges.concat()
            )
            .unwrap();
        }
        xml.push_str(&self.layout.tail);
        xml.push_str("</worksheet>");
        super::package::save(out, index, self.repeat, &xml, &self.layout.styles)
            .map_err(|e| e.to_string())
    }
}
