use powerchost_domain::{BudgetStatus, ComponentMode, MeasurementKind, NodeKind, ResourceKind};
use rusqlite::{types::Type, Row};

pub(crate) trait SqlTag: Sized {
    fn tag(&self) -> &'static str;
    fn from_tag(tag: &str) -> Option<Self>;
}

macro_rules! sql_tags {
    ($kind:ty, $($variant:ident => $text:literal),+ $(,)?) => {
        impl SqlTag for $kind {
            fn tag(&self) -> &'static str {
                match self { $(Self::$variant => $text),+ }
            }

            fn from_tag(tag: &str) -> Option<Self> {
                match tag {
                    $($text => Some(Self::$variant),)+
                    _ => None,
                }
            }
        }
    };
}

sql_tags!(BudgetStatus, Draft => "draft", Closed => "closed");
sql_tags!(NodeKind, Title => "title", Item => "item");
sql_tags!(MeasurementKind, Normal => "normal", Steel => "steel");
sql_tags!(ResourceKind, Labor => "labor", Material => "material", Equipment => "equipment");
sql_tags!(ComponentMode, Quantity => "quantity", Crew => "crew", PercentLabor => "percent_labor");

pub(crate) fn read_tag<E: SqlTag>(row: &Row<'_>, index: usize) -> rusqlite::Result<E> {
    let tag: String = row.get(index)?;
    E::from_tag(&tag).ok_or_else(|| {
        rusqlite::Error::FromSqlConversionFailure(
            index,
            Type::Text,
            format!("Valor no reconocido en la base: {tag}").into(),
        )
    })
}
