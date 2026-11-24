use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct FormulaDefinition {
    pub name: String,
    pub sub_budget_ids: Vec<String>,
    pub groups: Vec<IndexGroup>,
    pub monomials: Vec<Monomial>,
    pub overhead_profit_index: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct IndexGroup {
    pub representative: String,
    pub members: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Monomial {
    pub symbol: String,
    pub indices: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FormulaResult {
    pub raw: Vec<Incidence>,
    pub grouped: Vec<Incidence>,
    pub monomials: Vec<MonomialResult>,
    pub total_coefficient: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Incidence {
    pub index: String,
    pub amount: String,
    pub percent: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct MonomialResult {
    pub symbol: String,
    pub indices: Vec<String>,
    pub amount: String,
    pub coefficient: String,
}
