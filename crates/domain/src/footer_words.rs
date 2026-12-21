pub fn amount_in_words(amount: &str, currency: &str) -> String {
    let (whole, cents) = split_amount(amount);
    let words = integer_words(whole);
    let unit = currency_name(currency, whole);
    format!("{words} CON {cents:02}/100 {unit}")
}

fn split_amount(amount: &str) -> (u64, u64) {
    let (whole, fraction) = amount.split_once('.').unwrap_or((amount, "0"));
    let whole = whole.parse().unwrap_or(0);
    let cents = format!("{fraction:0<2}")
        .chars()
        .take(2)
        .collect::<String>();
    (whole, cents.parse().unwrap_or(0))
}

fn currency_name(currency: &str, whole: u64) -> &'static str {
    match (currency, whole == 1) {
        ("USD", true) => "DOLAR",
        ("USD", false) => "DOLARES",
        (_, true) => "SOL",
        _ => "SOLES",
    }
}

fn integer_words(value: u64) -> String {
    if value == 0 {
        return "CERO".into();
    }
    let millions = value / 1_000_000;
    let thousands = (value / 1_000) % 1_000;
    let rest = value % 1_000;
    let mut parts = Vec::new();
    if millions > 0 {
        if millions == 1 {
            parts.push("UN MILLON".into());
        } else {
            parts.push(format!("{} MILLONES", group_words(millions)));
        }
    }
    if thousands > 0 {
        if thousands == 1 {
            parts.push("MIL".into());
        } else {
            parts.push(format!("{} MIL", group_words(thousands)));
        }
    }
    if rest > 0 {
        parts.push(group_words(rest));
    }
    parts.join(" ")
}

fn group_words(value: u64) -> String {
    let hundreds = value / 100;
    let rest = value % 100;
    let mut parts = Vec::new();
    if hundreds > 0 {
        parts.push(hundreds_word(hundreds, rest == 0 && value == 100).into());
    }
    if rest > 0 {
        parts.push(tens_words(rest));
    }
    parts.join(" ")
}

fn hundreds_word(value: u64, exact: bool) -> &'static str {
    match (value, exact) {
        (1, true) => "CIEN",
        (1, false) => "CIENTO",
        (2, _) => "DOSCIENTOS",
        (3, _) => "TRESCIENTOS",
        (4, _) => "CUATROCIENTOS",
        (5, _) => "QUINIENTOS",
        (6, _) => "SEISCIENTOS",
        (7, _) => "SETECIENTOS",
        (8, _) => "OCHOCIENTOS",
        _ => "NOVECIENTOS",
    }
}

fn tens_words(value: u64) -> String {
    const UNITS: [&str; 30] = [
        "",
        "UN",
        "DOS",
        "TRES",
        "CUATRO",
        "CINCO",
        "SEIS",
        "SIETE",
        "OCHO",
        "NUEVE",
        "DIEZ",
        "ONCE",
        "DOCE",
        "TRECE",
        "CATORCE",
        "QUINCE",
        "DIECISEIS",
        "DIECISIETE",
        "DIECIOCHO",
        "DIECINUEVE",
        "VEINTE",
        "VEINTIUN",
        "VEINTIDOS",
        "VEINTITRES",
        "VEINTICUATRO",
        "VEINTICINCO",
        "VEINTISEIS",
        "VEINTISIETE",
        "VEINTIOCHO",
        "VEINTINUEVE",
    ];
    if value < 30 {
        return UNITS[value as usize].into();
    }
    let tens = [
        "",
        "",
        "",
        "TREINTA",
        "CUARENTA",
        "CINCUENTA",
        "SESENTA",
        "SETENTA",
        "OCHENTA",
        "NOVENTA",
    ];
    let ten = value / 10;
    let unit = value % 10;
    if unit == 0 {
        tens[ten as usize].into()
    } else {
        format!("{} Y {}", tens[ten as usize], UNITS[unit as usize])
    }
}
