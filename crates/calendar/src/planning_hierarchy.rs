use std::collections::HashMap;

use powerchost_domain::{Node, NodeKind, SubBudget};

pub(crate) fn ordered_nodes(sub: &SubBudget) -> Result<Vec<(&Node, usize)>, String> {
    let mut by_id = HashMap::new();
    let mut children = HashMap::<Option<&str>, Vec<&Node>>::new();
    for node in &sub.nodes {
        if by_id.insert(node.id.as_str(), node.kind).is_some() || node.id.is_empty() {
            return Err(format!(
                "El identificador de «{}» es inválido o está duplicado.",
                node.name
            ));
        }
        children
            .entry(node.parent_id.as_deref())
            .or_default()
            .push(node);
    }
    if children
        .keys()
        .flatten()
        .any(|id| by_id.get(id) != Some(&NodeKind::Title))
    {
        return Err(format!(
            "La jerarquía de «{}» contiene un título superior inválido.",
            sub.name
        ));
    }
    let mut stack = Vec::new();
    let mut ordered = Vec::with_capacity(sub.nodes.len());
    if let Some(roots) = children.remove(&None) {
        stack.extend(roots.into_iter().rev().map(|node| (node, 1)));
    }
    while let Some((node, depth)) = stack.pop() {
        ordered.push((node, depth));
        if let Some(nested) = children.remove(&Some(node.id.as_str())) {
            stack.extend(nested.into_iter().rev().map(|child| (child, depth + 1)));
        }
    }
    if ordered.len() != sub.nodes.len() {
        return Err(format!("La jerarquía de «{}» contiene un ciclo.", sub.name));
    }
    Ok(ordered)
}
