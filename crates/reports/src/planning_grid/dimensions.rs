//! Excel stores column widths in characters and row heights in points.
//! rust_xlsxwriter rounds both to whole pixels. Retain the source measurements
//! on the generated print sheets without opening Excel or changing cell values.
use rust_xlsxwriter::{Workbook, Worksheet, XlsxError};
use std::io::{Cursor, Read, Write};
use zip::{write::SimpleFileOptions, ZipArchive, ZipWriter};

#[derive(Default)]
pub(super) struct Dimensions {
    widths: Vec<f64>,
    heights: Vec<f64>,
}

impl Dimensions {
    pub(super) fn column(
        &mut self,
        sheet: &mut Worksheet,
        col: u16,
        width: f64,
    ) -> Result<(), XlsxError> {
        self.widths.resize(col as usize + 1, width);
        sheet.set_column_width_pixels(col, (width * 7.).round() as u32)?;
        Ok(())
    }

    pub(super) fn row(
        &mut self,
        sheet: &mut Worksheet,
        row: u32,
        height: f64,
    ) -> Result<(), XlsxError> {
        let index = row as usize;
        if index >= self.heights.len() {
            self.heights.resize(index + 1, 10.2);
        }
        self.heights[index] = height;
        sheet.set_row_height(row, height)?;
        Ok(())
    }

    // Only process the unprefixed tags emitted by this application's writer.
    // Cell text is escaped in a separate shared-strings part.
    fn write(&self, xml: &str, out: &mut impl Write) -> std::io::Result<()> {
        let invalid = || std::io::Error::other("Dimensiones inesperadas en la hoja de Excel.");
        let (head, body) = xml.split_once("<sheetData>").ok_or_else(invalid)?;
        let head = head.replace(r#"defaultRowHeight="10.5""#, r#"defaultRowHeight="10.2""#);
        let mut cols = head.split("<col ");
        out.write_all(cols.next().unwrap_or_default().as_bytes())?;
        for col in cols {
            let (attrs, tail) = col.split_once("/>").ok_or_else(invalid)?;
            let n = index(attrs, "min").ok_or_else(invalid)?;
            let width = self.widths.get(n).ok_or_else(invalid)?;
            let (before, after) = attribute(attrs, "width").ok_or_else(invalid)?;
            write!(out, "<col {before}{width}{after}")?;
            if !attrs.contains("customWidth=") {
                out.write_all(b" customWidth=\"1\"")?;
            }
            write!(out, "/>{tail}")?;
        }
        out.write_all(b"<sheetData>")?;
        let mut rows = body.split("<row ");
        out.write_all(rows.next().unwrap_or_default().as_bytes())?;
        for row in rows {
            let (attrs, tail) = row.split_once('>').ok_or_else(invalid)?;
            let n = index(attrs, "r").ok_or_else(invalid)?;
            let height = self.heights.get(n).copied().unwrap_or(10.2);
            if let Some((before, after)) = attribute(attrs, "ht") {
                write!(out, "<row {before}{height}{after}>{tail}")?;
            } else {
                write!(out, "<row {row}")?;
            }
        }
        Ok(())
    }
}

fn index(attrs: &str, name: &str) -> Option<usize> {
    attrs
        .split_once(name)?
        .1
        .strip_prefix("=\"")?
        .split_once('"')?
        .0
        .parse::<usize>()
        .ok()?
        .checked_sub(1)
}

fn attribute<'a>(attrs: &'a str, name: &str) -> Option<(&'a str, &'a str)> {
    let start = attrs.find(name)? + name.len() + 2;
    let (left, rest) = attrs.split_at_checked(start)?;
    Some((left, &rest[rest.find('"')?..]))
}

pub(super) fn save(
    book: &mut Workbook,
    path: &std::path::Path,
    sheets: &[Dimensions],
) -> Result<(), String> {
    crate::write_xlsx(path, |out| {
        let bytes = book.save_to_buffer().map_err(super::excel_error)?;
        copy(bytes, out, sheets).map_err(|e| format!("No se pudo ajustar la hoja de Excel: {e}"))
    })
}

fn copy(
    bytes: Vec<u8>,
    out: &mut std::fs::File,
    sheets: &[Dimensions],
) -> zip::result::ZipResult<()> {
    let mut input = ZipArchive::new(Cursor::new(bytes))?;
    let mut output = ZipWriter::new(out);
    for i in 0..input.len() {
        let mut file = input.by_index(i)?;
        let layout = file
            .name()?
            .strip_prefix("xl/worksheets/sheet")
            .and_then(|s| s.strip_suffix(".xml"))
            .and_then(|s| s.parse::<usize>().ok())
            .and_then(|n| n.checked_sub(1))
            .and_then(|n| sheets.get(n));
        if let Some(dimensions) = layout {
            let mut xml = String::new();
            file.read_to_string(&mut xml)?;
            output.start_file(
                file.name()?,
                SimpleFileOptions::default().compression_level(Some(1)),
            )?;
            let mut writer = std::io::BufWriter::new(&mut output);
            dimensions.write(&xml, &mut writer)?;
            writer.flush()?;
        } else {
            output.raw_copy_file(file)?;
        }
    }
    output.finish()?;
    Ok(())
}
