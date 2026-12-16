use serde::{Deserialize, Serialize};

use crate::{ProjectCatalogs, ProjectSettings};

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Workspace {
    pub folders: Vec<Folder>,
    pub projects: Vec<Project>,
    pub resources: Vec<Resource>,
    #[serde(default)]
    pub catalogs: ProjectCatalogs,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Folder {
    pub id: String,
    pub name: String,
    pub parent_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Project {
    pub id: String,
    #[serde(default)]
    pub group_number: Option<u64>,
    pub name: String,
    pub client: String,
    pub location: String,
    pub folder_id: Option<String>,
    pub budgets: Vec<Budget>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub settings: Option<ProjectSettings>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Budget {
    pub id: String,
    pub name: String,
    pub currency: String,
    pub status: BudgetStatus,
    pub workday_hours: String,
    #[serde(default)]
    pub direct_administration: bool,
    #[serde(default)]
    pub consecutive_items: bool,
    pub sub_budgets: Vec<SubBudget>,
    pub prices: Vec<Price>,
    pub analyses: Vec<Analysis>,
    pub footer: Footer,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum BudgetStatus {
    Draft,
    Closed,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct SubBudget {
    pub id: String,
    pub name: String,
    pub nodes: Vec<Node>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Node {
    pub id: String,
    pub parent_id: Option<String>,
    pub kind: NodeKind,
    pub code: String,
    pub name: String,
    pub unit: String,
    pub quantity: String,
    pub analysis_id: Option<String>,
    pub measurements: Vec<Measurement>,
}

impl Node {
    pub(crate) fn has_pending_quantity(&self) -> bool {
        self.kind == NodeKind::Item && self.measurements.is_empty() && self.quantity.is_empty()
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum NodeKind {
    Title,
    Item,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Measurement {
    pub id: String,
    pub name: String,
    pub kind: MeasurementKind,
    pub count: String,
    pub length: String,
    pub width: Option<String>,
    pub height: Option<String>,
    pub weight_per_meter: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MeasurementKind {
    Normal,
    Steel,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Resource {
    pub id: String,
    pub code: String,
    pub name: String,
    pub unit: String,
    pub kind: ResourceKind,
    pub unified_index: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ResourceKind {
    Labor,
    Material,
    Equipment,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Price {
    pub resource_id: String,
    pub amount: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Analysis {
    pub id: String,
    #[serde(default)]
    pub code: Option<u64>,
    #[serde(default)]
    pub own_code: String,
    #[serde(default)]
    pub origin: Option<AnalysisOrigin>,
    pub name: String,
    pub unit: String,
    pub productivity: String,
    pub components: Vec<Component>,
}

#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub struct AnalysisOrigin {
    pub project_id: String,
    pub analysis_id: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Component {
    pub id: String,
    #[serde(default)]
    pub resource_id: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sub_analysis_id: Option<String>,
    pub mode: ComponentMode,
    /// La cadena vacía indica un aporte pendiente de ingreso.
    pub factor: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ComponentMode {
    Quantity,
    Crew,
    PercentLabor,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Footer {
    pub overhead_percent: String,
    pub profit_percent: String,
    pub tax_percent: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct BudgetPreview {
    pub totals: BudgetTotals,
    pub issues: Vec<BudgetIssue>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AnalysisPreview {
    pub totals: AnalysisTotals,
    pub issues: Vec<BudgetIssue>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct BudgetIssue {
    pub analysis_id: String,
    pub component_id: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub node_id: Option<String>,
    pub kind: BudgetIssueKind,
    pub quantity: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum BudgetIssueKind {
    Factor,
    Price,
    EmptyAnalysis,
    Quantity,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct BudgetTotals {
    pub nodes: Vec<NodeTotals>,
    /// Un análisis sin partidas vinculadas puede omitirse si hay precios pendientes.
    pub analyses: Vec<AnalysisTotals>,
    pub direct_cost: String,
    pub overhead: String,
    pub profit: String,
    pub subtotal: String,
    pub tax: String,
    pub total: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct NodeTotals {
    pub id: String,
    pub quantity: String,
    pub unit_price: String,
    pub partial: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AnalysisTotals {
    pub id: String,
    pub unit_price: String,
    pub components: Vec<ComponentTotals>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ComponentTotals {
    pub id: String,
    pub quantity: String,
    pub unit_price: String,
    pub partial: String,
}
