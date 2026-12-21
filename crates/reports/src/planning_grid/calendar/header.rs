use super::super::cost_month;
use super::{Layout, Result, View, Worksheet};
impl View<'_> {
    pub(super) fn head(&mut self, s: &mut Worksheet) -> Result {
        let g = self.g;
        let hh = g.layout == Layout::Hh;
        let resources = g.consolidated();
        let mut labels = if resources {
            vec![
                "Cod",
                "Descripcion",
                "Unid",
                "Cantidad",
                "Precio",
                "Parcial",
            ]
        } else {
            vec![
                "Item",
                "Descripcion",
                "Unid",
                "Metrado",
                "Precio\nUnitario",
                "Parcial",
            ]
        };
        if hh {
            labels[4] = "HH\nUnitario";
            labels[5] = "Parcial HH";
        }
        let title = match (g.layout, self.qty) {
            (Layout::Mixed, true) => "Calendario Mixto de Partidas e Insumos por Cantidad",
            (Layout::Resources, _) => "Calendario de Utilizacion de Recursos",
            (Layout::Quantities, _) => "Calendario de Utilizacion de Recursos Por Cantidad",
            _ => g.heading(),
        };
        for r in [1, 3, 5, 6, 7, 8, 9, 10] {
            let key = r.to_string();
            self.sizes.row(
                s,
                r - 1,
                if r == 9 && g.dated {
                    32.4
                } else {
                    self.t.height(&key)
                },
            )?;
        }
        let logo = if g.letterhead_left.trim().is_empty() {
            &g.client
        } else {
            &g.letterhead_left
        };
        for (r, j, text) in [
            (5, 0, "Obra".into()),
            (5, 1, format!(": {}", g.project)),
            (6, 0, "Ubicacion".into()),
            (6, 1, format!(": {}", g.location)),
            (7, 0, "Costo A".into()),
            (7, 1, format!(": {}", cost_month(&g.date, true))),
            (7, 3, "Cliente".into()),
            (7, 4, format!(": {}", g.client)),
        ] {
            s.write_string_with_format(r - 1, j as u16, text, &self.t.style(&r.to_string(), j))?;
        }
        let duration = g.periods.iter().map(|p| u64::from(p.days)).sum::<u64>();
        for j in 0..=self.last {
            let col = j as u16;
            let style = |key| self.t.period_style(key, j, self.last);
            let width = match j {
                0 => 9.77734375,
                1 => 37.,
                2 => 5.77734375,
                3 | 4 => 8.33203125,
                5 => 9.33203125,
                _ if g.dated => 12.,
                _ if j == self.last => 9.44140625,
                _ => 9.109375,
            };
            self.sizes.column(s, col, width)?;
            s.set_column_format(col, &self.t.style("7", 4))?;
            let label = if j == 0 {
                logo.as_str()
            } else if j == self.last {
                &g.letterhead_right
            } else {
                ""
            };
            s.write_string_with_format(0, col, label, &style("1"))?;
            s.write_string_with_format(2, col, if j == 0 { title } else { "" }, &style("3"))?;
            let caption = if j < 6 {
                labels[j].to_owned()
            } else if j == self.last {
                format!("{}\n{duration} Dias", if hh { "Total HH" } else { "TOTAL" })
            } else {
                let p = &g.periods[j - 6];
                let mut fmt = style("8");
                if j == 6 && self.last == 7 {
                    fmt = fmt.set_shrink();
                }
                s.write_string_with_format(
                    7,
                    col,
                    if j != 6 {
                        ""
                    } else if hh {
                        "HORAS HOMBRE"
                    } else {
                        "PLAZO DE EJECUCION"
                    },
                    &fmt,
                )?;
                if g.dated {
                    let date = |d: &str| d.split('-').rev().collect::<Vec<_>>().join("/");
                    format!("{}\n{}\n{} Días", date(&p.start), date(&p.finish), p.days)
                } else {
                    format!("{} Días ", p.days)
                }
            };
            let mut header = style("9");
            if g.dated && j >= 6 {
                header = header.set_text_wrap();
            }
            s.write_string_with_format(8, col, caption, &header)?;
            s.write_blank(9, col, &style("10"))?;
        }
        Ok(())
    }
}
