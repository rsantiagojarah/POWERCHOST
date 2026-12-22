use powerchost_domain::Node;
use std::collections::HashMap;

pub(super) fn ordered_nodes(nodes: &[Node]) -> Vec<(&Node, usize)> {
    // El motor ya validó la jerarquía antes de exportarla.
    let mut children = HashMap::<Option<&str>, Vec<&Node>>::new();
    for node in nodes {
        children
            .entry(node.parent_id.as_deref())
            .or_default()
            .push(node);
    }
    let mut pending: Vec<_> = children
        .remove(&None)
        .into_iter()
        .flatten()
        .rev()
        .map(|node| (node, 0))
        .collect();
    let mut ordered = Vec::with_capacity(nodes.len());
    while let Some((node, depth)) = pending.pop() {
        ordered.push((node, depth));
        if let Some(nested) = children.remove(&Some(node.id.as_str())) {
            pending.extend(nested.into_iter().rev().map(|child| (child, depth + 1)));
        }
    }
    ordered
}

#[cfg(test)]
mod tests {
    use super::*;
    use powerchost_domain::NodeKind;

    fn node(id: &str, parent: Option<&str>, kind: NodeKind) -> Node {
        Node {
            id: id.into(),
            parent_id: parent.map(str::to_owned),
            kind,
            code: id.into(),
            name: id.into(),
            unit: String::new(),
            quantity: String::new(),
            analysis_id: None,
            measurements: vec![],
        }
    }

    #[test]
    fn prints_each_title_before_its_children_and_preserves_sibling_order() {
        let nodes = [
            node("hijo 1", Some("título"), NodeKind::Item),
            node("título", None, NodeKind::Title),
            node("raíz", None, NodeKind::Item),
            node("subtítulo", Some("título"), NodeKind::Title),
            node("nieto", Some("subtítulo"), NodeKind::Item),
            node("hijo 2", Some("título"), NodeKind::Item),
        ];
        let order: Vec<_> = ordered_nodes(&nodes)
            .into_iter()
            .map(|(node, depth)| (node.id.as_str(), depth))
            .collect();
        assert_eq!(
            order,
            [
                ("título", 0),
                ("hijo 1", 1),
                ("subtítulo", 1),
                ("nieto", 2),
                ("hijo 2", 1),
                ("raíz", 0),
            ]
        );
    }
}
