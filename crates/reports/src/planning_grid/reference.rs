//! Styles only, extracted from the seven supplied workbooks. No cells, images,
//! names, project identifiers or Office printer data are included.
use super::{Align, Format};
use rust_xlsxwriter::{FormatBorder as Edge, FormatUnderline};
use serde::Deserialize;
use std::{collections::HashMap, sync::OnceLock};

type Row = (f64, [Option<usize>; 10]);
#[derive(Deserialize)]
struct Catalog {
    formats: Vec<Style>,
    templates: HashMap<String, HashMap<String, Row>>,
}

// Family, size, bold/italic/underline, edges LRTB, alignment, indent, wrap and Excel number pattern.
#[derive(Deserialize)]
struct Style(
    String,
    f64,
    String,
    String,
    String,
    String,
    u8,
    bool,
    String,
);

impl Style {
    fn format(&self) -> Format {
        let Self(name, size, flags, lines, horizontal, vertical, indent, wrap, number) = self;
        let mut fmt = Format::new().set_font_name(name).set_font_size(*size);
        if flags.contains('b') {
            fmt = fmt.set_bold();
        }
        if flags.contains('i') {
            fmt = fmt.set_italic();
        }
        if flags.contains('u') {
            fmt = fmt.set_underline(FormatUnderline::Single);
        }
        if *wrap {
            fmt = fmt.set_text_wrap();
        }
        if *indent != 0 {
            fmt = fmt.set_indent(*indent);
        }
        if vertical == "center" {
            fmt = fmt.set_align(Align::VerticalCenter);
        }
        fmt = match horizontal.as_str() {
            "centerContinuous" => fmt.set_align(Align::CenterAcross),
            "center" => fmt.set_align(Align::Center),
            "right" => fmt.set_align(Align::Right),
            "left" => fmt.set_align(Align::Left),
            _ => fmt,
        };
        for (side, s) in lines.chars().enumerate() {
            let edge = match s {
                'm' => Edge::Medium,
                't' => Edge::Thin,
                'h' => Edge::Hair,
                _ => continue,
            };
            fmt = match side {
                0 => fmt.set_border_left(edge),
                1 => fmt.set_border_right(edge),
                2 => fmt.set_border_top(edge),
                _ => fmt.set_border_bottom(edge),
            };
        }
        match number.parse::<u8>() {
            Ok(index) => fmt.set_num_format_index(index),
            Err(_) => fmt.set_num_format(number),
        }
    }
}

pub(super) struct Template {
    rows: &'static HashMap<String, Row>,
    formats: &'static [Format],
}

impl Template {
    pub(super) fn load(name: &str) -> Self {
        static CATALOG: OnceLock<Catalog> = OnceLock::new();
        static FORMATS: OnceLock<Vec<Format>> = OnceLock::new();
        let catalog = CATALOG.get_or_init(|| {
            serde_json::from_str(include_str!("reference.json")).expect("plantillas de Excel")
        });
        let formats = FORMATS.get_or_init(|| catalog.formats.iter().map(Style::format).collect());
        Self {
            rows: &catalog.templates[name],
            formats,
        }
    }
    pub(super) fn has(&self, key: &str) -> bool {
        self.rows.contains_key(key)
    }
    pub(super) fn height(&self, key: &str) -> f64 {
        self.rows[key].0
    }
    pub(super) fn style(&self, key: &str, col: usize) -> Format {
        self.formats[self.rows[key].1[col].unwrap_or(1)].clone()
    }
    pub(super) fn period_style(&self, key: &str, col: usize, last: usize) -> Format {
        let sample = match col {
            0..=6 => col,
            _ if col == last => 9,
            _ if col == last - 1 => 8,
            _ => 7,
        };
        let mut fmt = self.style(key, sample);
        // The first and last period share one column on short schedules.
        if last == 7 && col == 6 && !matches!(key, "1" | "3" | "5" | "6" | "7") {
            fmt = fmt.set_border_right(Edge::Medium);
        }
        fmt
    }
}
