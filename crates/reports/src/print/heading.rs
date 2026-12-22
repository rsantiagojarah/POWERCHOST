use super::{Context, Kind, Sheet};

fn date(value: &str) -> String {
    let months = [
        "Enero",
        "Febrero",
        "Marzo",
        "Abril",
        "Mayo",
        "Junio",
        "Julio",
        "Agosto",
        "Setiembre",
        "Octubre",
        "Noviembre",
        "Diciembre",
    ];
    let mut parts = value.split('-');
    let year = parts.next().unwrap_or_default();
    if let Some(month) = parts
        .next()
        .and_then(|v| v.parse::<usize>().ok())
        .and_then(|m| m.checked_sub(1))
        .and_then(|m| months.get(m))
    {
        format!("{month} - {year}")
    } else {
        value.to_string()
    }
}

fn lines(text: &str, width: usize) -> Vec<String> {
    let mut result = vec![String::new()];
    for word in text.split_whitespace() {
        let line = result.last_mut().unwrap();
        if !line.is_empty()
            && line.chars().count() + 1 + word.chars().count() > width
            && result.len() < 3
        {
            result.push(word.into());
        } else {
            let line = result.last_mut().unwrap();
            if !line.is_empty() {
                line.push(' ');
            }
            line.push_str(word);
        }
    }
    result.resize(3, String::new());
    result
}

pub(super) fn header(s: &mut Sheet, ctx: &Context, kind: Kind, index: Option<usize>) {
    let p = ctx.project;
    let settings = p.settings.as_ref();
    let month = date(settings.and_then(|s| s.cost_date.as_deref()).unwrap_or(""));
    let summary = matches!(kind, Kind::Summary);
    let (col, cost, last) = match kind {
        Kind::Budget => ('C', 'G', 'I'),
        Kind::Analysis => ('C', 'H', 'J'),
        Kind::Expenses => ('D', 'K', 'M'),
        _ => ('C', 'F', 'H'),
    };
    let name = lines(&p.name, if summary { 85 } else { 101 });
    let loc = settings
        .and_then(|s| s.location_id.as_ref())
        .and_then(|id| ctx.catalogs.locations.iter().find(|l| &l.id == id));
    let client = if summary {
        12
    } else if index.is_some() {
        7
    } else {
        6
    };
    let first = if summary { 8 } else { 3 };
    for i in 1..=s.repeat {
        let row = s.row(i);
        if i == 1 {
            let left = settings
                .map(|s| s.letterhead_left.as_str())
                .filter(|x| !x.is_empty())
                .unwrap_or(&p.client);
            let right = settings
                .map(|s| s.letterhead_right.as_str())
                .unwrap_or_default();
            row.text('A', left);
            if right.is_empty() {
                row.span('A', last, 90);
            } else {
                let (end, start) = match kind {
                    Kind::Expenses => ('F', 'G'),
                    Kind::Budget | Kind::Supplies | Kind::Total => ('C', 'D'),
                    _ => ('D', 'E'),
                };
                row.span('A', end, if matches!(kind, Kind::Group) { 22 } else { 41 });
                row.style(start, 6).text(start, right).wrap(start, 44);
                row.merge(start, last);
            }
        } else if i == if summary { 4 } else { 2 } {
            row.text('A', kind.title());
        } else if (first..first + 3).contains(&i) {
            if i == first {
                row.text('A', "Proyecto");
            }
            row.text(col, &name[i - first])
                .span(col, last, if summary { 85 } else { 101 });
        } else if i == client {
            row.text('A', "Cliente")
                .text(col, &p.client)
                .span(col, last, 90);
        } else if summary {
            match i {
                13 => {
                    row.text('A', "Departamento")
                        .text('C', loc.map_or("", |l| l.department.as_str()));
                }
                14 => {
                    row.text('A', "Provincia")
                        .text('C', loc.map_or("", |l| l.province.as_str()));
                }
                15 => {
                    row.text('A', "Distrito")
                        .text('C', loc.map_or(&p.location, |l| &l.district))
                        .text(cost, "Costo a :")
                        .text(last, &month);
                }
                _ => {}
            }
        } else if i == client + 1 {
            row.text('A', "Ubicación")
                .text(col, &p.location)
                .span(col, (cost as u8 - 1) as char, 56)
                .text(cost, "Costo a :")
                .text(last, &month);
        } else if i == 6 {
            if let Some(k) = index {
                row.text('A', "Sub Presupuesto")
                    .text(
                        col,
                        format!("{:02} - {}", k + 1, ctx.budget.sub_budgets[k].name),
                    )
                    .span(col, last, 86);
            }
        }
    }
}
