use rust_xlsxwriter::Workbook;
use std::io::{Cursor, Write};
use zip::{write::SimpleFileOptions, ZipArchive, ZipWriter};

// El libro base aporta las relaciones, propiedades y nombres definidos de Excel.
// Se sustituyen solo las partes cuyo formato depende del modelo de impresión.
pub(super) fn save(
    out: &mut std::fs::File,
    index: usize,
    repeat: usize,
    xml: &str,
    styles: &str,
) -> Result<(), Box<dyn std::error::Error>> {
    let mut book = Workbook::new();
    let first = book.add_worksheet();
    first
        .set_name(format!("SP{index}"))?
        .set_repeat_rows(0, (repeat - 1) as u32)?;
    book.add_worksheet().set_name("Hoja1")?;
    let mut source = ZipArchive::new(Cursor::new(book.save_to_buffer()?))?;
    let mut dest = ZipWriter::new(out);
    for i in 0..source.len() {
        let part = source.by_index(i)?;
        let data = match part.name()?.as_ref() {
            "xl/worksheets/sheet1.xml" => xml,
            "xl/styles.xml" => styles,
            "xl/theme/theme1.xml" => include_str!("layouts/theme.xml"),
            _ => {
                dest.raw_copy_file(part)?;
                continue;
            }
        };
        dest.start_file(
            part.name()?,
            SimpleFileOptions::default().compression_level(Some(1)),
        )?;
        dest.write_all(data.as_bytes())?;
    }
    dest.finish()?;
    Ok(())
}
