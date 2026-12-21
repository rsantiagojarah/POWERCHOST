use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Footer {
    pub overhead_percent: String,
    pub profit_percent: String,
    pub tax_percent: String,
    #[serde(default)]
    pub scope: FooterScope,
    #[serde(default)]
    pub lines: Vec<FooterLine>,
    #[serde(default)]
    pub sub_footers: Vec<SubFooter>,
}

impl Footer {
    pub fn classic(overhead_percent: &str, profit_percent: &str, tax_percent: &str) -> Self {
        Self {
            overhead_percent: overhead_percent.into(),
            profit_percent: profit_percent.into(),
            tax_percent: tax_percent.into(),
            scope: FooterScope::Shared,
            lines: Vec::new(),
            sub_footers: Vec::new(),
        }
    }
}

impl Default for Footer {
    fn default() -> Self {
        Self::classic("0", "0", "0")
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum FooterScope {
    SummaryOnly,
    #[default]
    Shared,
    PerSubBudget,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct SubFooter {
    pub sub_budget_id: String,
    pub lines: Vec<FooterLine>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FooterLine {
    pub id: String,
    pub kind: FooterLineKind,
    pub description: String,
    pub variable: String,
    pub percent: String,
    pub formula: String,
    #[serde(default)]
    pub bold: bool,
    #[serde(default)]
    pub indent: u8,
    #[serde(default)]
    pub ignore_in_polynomial: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub breakdown: Option<FooterBreakdown>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum FooterLineKind {
    Calculation,
    Breakdown,
    Separator,
    ThickSeparator,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FooterBreakdown {
    pub rows: Vec<FooterBreakdownRow>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FooterBreakdownRow {
    pub id: String,
    pub kind: FooterBreakdownKind,
    pub code: String,
    pub description: String,
    pub unit: String,
    pub people: String,
    pub time: String,
    pub participation: String,
    pub quantity: String,
    pub price: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub resource_id: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub analysis_id: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum FooterBreakdownKind {
    Title,
    Resource,
    Analysis,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FooterLineTotals {
    pub id: String,
    pub amount: String,
    pub pending: bool,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub details: Vec<FooterDetailTotals>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FooterDetailTotals {
    pub id: String,
    pub quantity: Option<String>,
    pub price: Option<String>,
    pub partial: Option<String>,
}
