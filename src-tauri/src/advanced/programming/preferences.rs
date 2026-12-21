use super::*;
use powerchost_calendar::PlanningOptions;
use std::collections::HashSet;
#[derive(Clone, Default, Deserialize, Serialize)]
pub struct Preferences {
    pub(super) crews: HashMap<String, u32>,
    pub(super) settings: PlanningOptions,
    presentations: Vec<Presentation>,
}

#[derive(Clone, Deserialize, Serialize)]
struct Series {
    id: String,
    name: String,
    settings: PlanningOptions,
}

#[derive(Clone, Deserialize, Serialize)]
struct Presentation {
    #[serde(flatten)]
    layout: Series,
    unit: String,
    series: Vec<Series>,
    #[serde(default)]
    deleted: bool,
}

impl Preferences {
    pub(super) fn validate(&self) -> Result<(), String> {
        self.settings.validate()?;
        if self.crews.values().any(|&n| n == 0) {
            return Err("Nc debe ser un entero positivo.".into());
        }
        let mut ids = HashSet::new();
        for p in &self.presentations {
            if !matches!(p.unit.as_str(), "money" | "HH") || !ids.insert(&p.layout.id) {
                return Err("Presentación duplicada o unidad inválida.".into());
            }
            let mut keys = HashSet::new();
            for (i, s) in std::iter::once(&p.layout).chain(&p.series).enumerate() {
                if s.id.is_empty() || s.name.trim().is_empty() || (i > 0 && !keys.insert(&s.id)) {
                    return Err("Revisa los nombres e identificadores de las curvas.".into());
                }
                s.settings.validate()?;
            }
        }
        Ok(())
    }
}

#[derive(Default, Deserialize, Serialize)]
#[serde(default)]
pub(super) struct Extra {
    pub preferences: Preferences,
    pub linked_crews: HashMap<String, u32>,
    pub horizon: Option<(String, String)>,
    pub awaiting_dates: bool,
}

impl Extra {
    pub fn synced(&self) -> bool {
        self.linked_crews == self.preferences.crews
    }
}

#[derive(Serialize)]
pub(super) struct Timing {
    pub(super) id: String,
    pub(super) quantity: String,
    pub(super) productivity: String,
    pub(super) tu: String,
    pub(super) duration: Option<u32>,
    pub(super) problem: Option<String>,
}

#[derive(Serialize, Deserialize, PartialEq)]
pub struct Reading {
    pub(super) schedule: Schedule,
    pub(super) start: String,
    pub(super) finish: String,
}

#[derive(Serialize)]
pub struct Plan {
    pub(super) version: u64,
    pub(super) preferences: Preferences,
    pub(super) linked: bool,
    pub(super) stale: bool,
    pub(super) awaiting_dates: bool,
    pub(super) times: Vec<Timing>,
    pub(super) reading: Option<Reading>,
}
