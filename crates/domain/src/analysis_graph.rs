use crate::{Analysis, ComponentMode};
use std::cmp::Reverse;
use std::collections::{BinaryHeap, VecDeque};
use std::collections::{HashMap, HashSet};

pub(crate) fn order(analyses: &[Analysis]) -> Result<Vec<usize>, String> {
    let index: HashMap<_, _> = analyses
        .iter()
        .enumerate()
        .map(|(i, a)| (a.id.as_str(), i))
        .collect();
    let mut state = vec![0_u8; analyses.len()];
    let mut result = Vec::with_capacity(analyses.len());
    for root in 0..analyses.len() {
        if state[root] != 0 {
            continue;
        }
        let mut stack = vec![(root, false)];
        while let Some((current, finish)) = stack.pop() {
            if finish {
                state[current] = 2;
                result.push(current);
                continue;
            }
            if state[current] == 2 {
                continue;
            }
            if state[current] == 1 {
                return Err("Existe un ciclo entre los análisis de subpartidas.".into());
            }
            state[current] = 1;
            stack.push((current, true));
            for component in analyses[current].components.iter().rev() {
                if let Some(id) = &component.sub_analysis_id {
                    if !component.resource_id.is_empty()
                        || component.mode != ComponentMode::Quantity
                    {
                        return Err(
                            "Una subpartida debe tener solo un análisis y cantidad fija.".into(),
                        );
                    }
                    let child = *index
                        .get(id.as_str())
                        .ok_or_else(|| format!("No existe el análisis de subpartida «{id}»."))?;
                    if state[child] == 1 {
                        return Err("Existe un ciclo entre los análisis de subpartidas.".into());
                    }
                    if state[child] == 0 {
                        stack.push((child, false));
                    }
                } else if component.resource_id.is_empty() {
                    return Err("Un aporte debe tener un insumo o una subpartida.".into());
                }
            }
        }
    }
    Ok(result)
}

pub(crate) fn reachable<'a>(
    analyses: &'a [Analysis],
    roots: impl Iterator<Item = &'a str>,
) -> HashSet<&'a str> {
    let index: HashMap<_, _> = analyses.iter().map(|a| (a.id.as_str(), a)).collect();
    let mut found = HashSet::new();
    let mut stack: Vec<_> = roots.collect();
    while let Some(id) = stack.pop() {
        if found.insert(id) {
            if let Some(analysis) = index.get(id) {
                stack.extend(
                    analysis
                        .components
                        .iter()
                        .filter_map(|c| c.sub_analysis_id.as_deref()),
                );
            }
        }
    }
    found
}

/// Parents precede children, with ties resolved by first discovery from the roots.
pub(crate) fn parent_first<'a>(
    analyses: &'a [Analysis],
    roots: &[&'a str],
) -> Result<Vec<&'a str>, String> {
    order(analyses)?;
    let index: HashMap<_, _> = analyses.iter().map(|a| (a.id.as_str(), a)).collect();
    let mut discovered = Vec::new();
    let mut positions = HashMap::new();
    let mut queue: VecDeque<_> = roots.iter().copied().collect();
    while let Some(id) = queue.pop_front() {
        if positions.contains_key(id) {
            continue;
        }
        let analysis = index
            .get(id)
            .ok_or_else(|| format!("No existe el análisis «{id}»."))?;
        positions.insert(id, discovered.len());
        discovered.push(id);
        queue.extend(
            analysis
                .components
                .iter()
                .filter_map(|c| c.sub_analysis_id.as_deref()),
        );
    }
    let mut indegrees = vec![0_usize; discovered.len()];
    for id in &discovered {
        for child in index[id]
            .components
            .iter()
            .filter_map(|c| c.sub_analysis_id.as_deref())
        {
            indegrees[positions[child]] += 1;
        }
    }
    let mut ready = BinaryHeap::new();
    for (position, degree) in indegrees.iter().enumerate() {
        if *degree == 0 {
            ready.push(Reverse(position));
        }
    }
    let mut result = Vec::with_capacity(discovered.len());
    while let Some(Reverse(position)) = ready.pop() {
        let id = discovered[position];
        result.push(id);
        for child in index[id]
            .components
            .iter()
            .filter_map(|c| c.sub_analysis_id.as_deref())
        {
            let child_position = positions[child];
            indegrees[child_position] -= 1;
            if indegrees[child_position] == 0 {
                ready.push(Reverse(child_position));
            }
        }
    }
    Ok(result)
}
