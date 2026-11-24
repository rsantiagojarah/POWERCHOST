use std::collections::{HashMap, VecDeque};

use crate::{Node, NodeKind};

pub(crate) struct Hierarchy {
    pub parents: Vec<Option<usize>>,
    pub leaf_first: Vec<usize>,
}

pub(crate) fn index_by_id<'a, T>(
    items: &'a [T],
    id: impl Fn(&'a T) -> &'a str,
    label: &str,
) -> Result<HashMap<&'a str, usize>, String> {
    let mut index = HashMap::with_capacity(items.len());
    for (position, item) in items.iter().enumerate() {
        let key = id(item);
        if key.trim().is_empty() {
            return Err(format!("{label}: falta un identificador."));
        }
        if index.insert(key, position).is_some() {
            return Err(format!("{label}: el identificador «{key}» está duplicado."));
        }
    }
    Ok(index)
}

pub(crate) fn hierarchy<'a, T>(
    items: &'a [T],
    index: &HashMap<&str, usize>,
    parent: impl Fn(&'a T) -> Option<&'a str>,
    label: &str,
) -> Result<Hierarchy, String> {
    let parents = items
        .iter()
        .map(|item| {
            parent(item)
                .map(|id| {
                    index
                        .get(id)
                        .copied()
                        .ok_or_else(|| format!("{label}: no existe el superior «{id}»."))
                })
                .transpose()
        })
        .collect::<Result<Vec<_>, _>>()?;

    let mut children = vec![0; parents.len()];
    for position in parents.iter().flatten() {
        children[*position] += 1;
    }
    let mut ready: VecDeque<_> = children
        .iter()
        .enumerate()
        .filter_map(|(position, count)| (*count == 0).then_some(position))
        .collect();
    let mut leaf_first = Vec::with_capacity(items.len());
    while let Some(position) = ready.pop_front() {
        leaf_first.push(position);
        if let Some(parent) = parents[position] {
            children[parent] -= 1;
            if children[parent] == 0 {
                ready.push_back(parent);
            }
        }
    }
    if leaf_first.len() != items.len() {
        return Err(format!("{label}: la jerarquía contiene un ciclo."));
    }
    Ok(Hierarchy {
        parents,
        leaf_first,
    })
}

pub(crate) fn node_hierarchy(nodes: &[Node]) -> Result<Hierarchy, String> {
    let index = index_by_id(nodes, |node| &node.id, "Partidas")?;
    let layout = hierarchy(nodes, &index, |node| node.parent_id.as_deref(), "Partidas")?;
    for (node, parent) in nodes.iter().zip(&layout.parents) {
        if let Some(parent) = parent {
            if nodes[*parent].kind != NodeKind::Title {
                return Err(format!(
                    "Partida «{}»: el superior debe ser un título.",
                    node.code
                ));
            }
        }
    }
    Ok(layout)
}
