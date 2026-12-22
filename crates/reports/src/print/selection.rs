use super::{Budget, Kind, PrintFormula, Report};
use serde::Deserialize;
use std::collections::HashSet;

#[derive(Default, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct PrintSelection {
    pub summary: bool,
    pub expenses: bool,
    pub total_supplies: bool,
    pub budgets: Vec<String>,
    pub analyses: Vec<String>,
    pub supplies: Vec<String>,
    pub formulas: Vec<String>,
    pub groupings: Vec<String>,
}

fn safe(name: &str, mut limit: usize) -> String {
    name.trim()
        .chars()
        .take_while(|c| {
            let Some(left) = limit.checked_sub(c.len_utf16()) else {
                return false;
            };
            limit = left;
            true
        })
        .map(|c| {
            if c.is_control() || r#"<>:"/\|?*"#.contains(c) {
                '_'
            } else {
                c
            }
        })
        .collect::<String>()
        .trim_end_matches(['.', ' '])
        .to_string()
}

impl PrintSelection {
    pub(super) fn jobs(
        &self,
        budget: &Budget,
        defs: &[PrintFormula],
    ) -> Result<Vec<Report>, String> {
        let mut jobs = vec![];
        for (selected, kind, name) in [
            (
                self.summary,
                Kind::Summary,
                "01 Hoja Resumen de Presupuesto",
            ),
            (
                self.total_supplies,
                Kind::Total,
                "05 Listado Total de Insumos",
            ),
            (
                self.expenses,
                Kind::Expenses,
                "06 Desagregado de Gastos Generales",
            ),
        ] {
            if selected {
                jobs.push(Report {
                    name: format!("{name}.xlsx"),
                    kind,
                    index: 0,
                });
            }
        }
        for (ids, kind, number, label) in [
            (&self.budgets, Kind::Budget, 3, "Presupuesto"),
            (
                &self.analyses,
                Kind::Analysis,
                4,
                "Analisis de Costos Unitarios",
            ),
            (&self.supplies, Kind::Supplies, 5, "Listado de Insumos"),
            (&self.groupings, Kind::Group, 7, "Agrupamiento Preliminar"),
            (&self.formulas, Kind::Formula, 7, "Formula Polinomica"),
        ] {
            for id in ids {
                let (index, title) = if number == 7 {
                    defs.iter()
                        .enumerate()
                        .find(|(_, f)| &f.id == id)
                        .map(|(i, f)| (i, &f.definition.name))
                } else {
                    budget
                        .sub_budgets
                        .iter()
                        .enumerate()
                        .find(|(_, s)| &s.id == id)
                        .map(|(i, s)| (i, &s.name))
                }
                .ok_or("La selección cambió. Vuelve a abrir el asistente.")?;
                let prefix = format!("{number:02}.{:02} {label} ", index + 1);
                let title = safe(title, 255 - prefix.encode_utf16().count() - ".xlsx".len());
                let name = format!("{prefix}{title}.xlsx");
                jobs.push(Report { kind, name, index });
            }
        }
        if jobs.is_empty() {
            return Err("Marca al menos un informe.".into());
        }
        let mut names = HashSet::new();
        for job in &jobs {
            if !names.insert(job.name.to_lowercase()) {
                return Err(format!("Nombre de archivo repetido: {}", job.name));
            }
        }
        Ok(jobs)
    }
}

#[test]
fn file_title_preserves_whole_unicode_characters() {
    assert_eq!(safe("🔧".repeat(250).as_str(), 201), "🔧".repeat(100));
    assert_eq!(safe(" a/b:2. ", 12), "a_b_2");
}
