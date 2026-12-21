use rust_decimal::Decimal;

use crate::decimal::{add, divide, multiply, parse, QUANTITY_SCALE};

pub(crate) fn evaluate_formula(
    formula: &str,
    percent: &str,
    values: &[(String, Decimal)],
    field: &str,
) -> Result<Decimal, String> {
    let tokens = tokenize(formula, field)?;
    let mut parser = Parser {
        tokens,
        index: 0,
        percent,
        values,
        field,
    };
    let value = parser.expression()?;
    if parser.index != parser.tokens.len() {
        return Err(format!("{field}: la fórmula no es válida."));
    }
    Ok(value)
}

#[derive(Debug, Clone, PartialEq)]
enum Token {
    Number(Decimal),
    Name(String),
    Percent,
    Plus,
    Minus,
    Star,
    Slash,
    Open,
    Close,
}

struct Parser<'a> {
    tokens: Vec<Token>,
    index: usize,
    percent: &'a str,
    values: &'a [(String, Decimal)],
    field: &'a str,
}

impl Parser<'_> {
    fn expression(&mut self) -> Result<Decimal, String> {
        let mut value = self.term()?;
        loop {
            match self.peek() {
                Some(Token::Plus) => {
                    self.index += 1;
                    value = add(value, self.term()?, self.field)?;
                }
                Some(Token::Minus) => {
                    self.index += 1;
                    value = value.checked_sub(self.term()?).ok_or_else(|| {
                        format!("{}: el resultado está fuera de rango.", self.field)
                    })?;
                }
                _ => return Ok(value),
            }
        }
    }

    fn term(&mut self) -> Result<Decimal, String> {
        let mut value = self.factor()?;
        loop {
            match self.peek() {
                Some(Token::Star) => {
                    self.index += 1;
                    value = multiply(value, self.factor()?, self.field)?;
                }
                Some(Token::Slash) => {
                    self.index += 1;
                    value = divide(value, self.factor()?, self.field)?;
                }
                _ => return Ok(value),
            }
        }
    }

    fn factor(&mut self) -> Result<Decimal, String> {
        match self.next() {
            Some(Token::Number(value)) => Ok(value),
            Some(Token::Percent) => parse(
                if self.percent.is_empty() {
                    "0"
                } else {
                    self.percent
                },
                QUANTITY_SCALE,
                self.field,
            ),
            Some(Token::Name(name)) => self
                .values
                .iter()
                .find(|(variable, _)| variable.eq_ignore_ascii_case(&name))
                .map(|(_, value)| *value)
                .ok_or_else(|| format!("{}: no existe la variable «{name}».", self.field)),
            Some(Token::Open) => {
                let value = self.expression()?;
                match self.next() {
                    Some(Token::Close) => Ok(value),
                    _ => Err(format!("{}: falta cerrar un paréntesis.", self.field)),
                }
            }
            Some(Token::Minus) => self
                .factor()?
                .checked_mul(Decimal::NEGATIVE_ONE)
                .ok_or_else(|| format!("{}: el resultado está fuera de rango.", self.field)),
            _ => Err(format!("{}: la fórmula no es válida.", self.field)),
        }
    }

    fn peek(&self) -> Option<&Token> {
        self.tokens.get(self.index)
    }

    fn next(&mut self) -> Option<Token> {
        let token = self.tokens.get(self.index).cloned();
        if token.is_some() {
            self.index += 1;
        }
        token
    }
}

fn tokenize(formula: &str, field: &str) -> Result<Vec<Token>, String> {
    let mut tokens = Vec::new();
    let chars: Vec<char> = formula.chars().collect();
    let mut index = 0;
    while index < chars.len() {
        let current = chars[index];
        if current.is_whitespace() {
            index += 1;
            continue;
        }
        let token = match current {
            '+' => Token::Plus,
            '-' => Token::Minus,
            '*' => Token::Star,
            '/' => Token::Slash,
            '(' => Token::Open,
            ')' => Token::Close,
            '%' => Token::Percent,
            value if value.is_ascii_digit() || value == '.' => {
                let start = index;
                index += 1;
                while index < chars.len() && (chars[index].is_ascii_digit() || chars[index] == '.')
                {
                    index += 1;
                }
                let text: String = chars[start..index].iter().collect();
                tokens.push(Token::Number(parse(&text, QUANTITY_SCALE, field)?));
                continue;
            }
            value if value.is_ascii_alphabetic() => {
                let start = index;
                index += 1;
                while index < chars.len() && chars[index].is_ascii_alphanumeric() {
                    index += 1;
                }
                tokens.push(Token::Name(chars[start..index].iter().collect()));
                continue;
            }
            _ => return Err(format!("{field}: la fórmula no es válida.")),
        };
        tokens.push(token);
        index += 1;
    }
    if tokens.is_empty() {
        return Err(format!("{field}: la fórmula está vacía."));
    }
    Ok(tokens)
}
