use super::fixture;
use crate::Store;
use powerchost_domain::AnalysisOrigin;

#[test]
fn project_exchange_keeps_external_origins_that_exist_in_the_destination() {
    let mut data = fixture::workspace();
    let mut b = data.projects[0].clone();
    b.id = "obra-B".into();
    b.name = "Obra B".into();
    b.budgets[0].id = "revision-B".into();
    b.budgets[0].analyses[0].id = "copy-B".into();
    b.budgets[0].analyses[0].name = "Edición local B".into();
    b.budgets[0].analyses[0].origin = Some(AnalysisOrigin {
        project_id: "obra-1".into(),
        analysis_id: "apu-1".into(),
    });
    b.budgets[0].sub_budgets[0].nodes[0].analysis_id = Some("copy-B".into());
    data.projects.push(b);
    let mut store = Store::open(":memory:").unwrap();
    let saved = store.save(0, &data).unwrap();
    let archive = store.export_project("obra-B", saved.revision).unwrap();
    let (imported, id) = store
        .import_project(saved.revision, &archive, None)
        .unwrap();
    let project = imported.data.projects.iter().find(|p| p.id == id).unwrap();
    assert_eq!(
        project.budgets[0].analyses[0].origin,
        archive.project.budgets[0].analyses[0].origin
    );
    let mut candidate = imported.data.projects[0].budgets[0].analyses[0].clone();
    candidate.id = "retry-from-A".into();
    candidate.origin = project.budgets[0].analyses[0].origin.clone();
    let reused = store
        .register_analysis(
            imported.revision,
            project,
            &project.budgets[0].id,
            &candidate,
        )
        .unwrap();
    assert_eq!(reused, imported);
    assert_eq!(
        reused.data.projects.last().unwrap().budgets[0].analyses[0].name,
        "Edición local B"
    );
}

#[test]
fn project_exchange_rebinds_internal_apu_origins_and_reuses_edited_copies() {
    let mut data = fixture::workspace();
    let mut copy = data.projects[0].budgets[0].clone();
    copy.id = "revision-copy".into();
    let analysis = &mut copy.analyses[0];
    analysis.id = "local-copy".into();
    analysis.name = "Modificado localmente".into();
    analysis.origin = Some(AnalysisOrigin {
        project_id: "obra-1".into(),
        analysis_id: "apu-1".into(),
    });
    for node in &mut copy.sub_budgets[0].nodes {
        if node.analysis_id.is_some() {
            node.analysis_id = Some("local-copy".into());
        }
    }
    data.projects[0].budgets.push(copy);
    let mut source = Store::open(":memory:").unwrap();
    let saved = source.save(0, &data).unwrap();
    let archive = source.export_project("obra-1", saved.revision).unwrap();
    let mut target = Store::open(":memory:").unwrap();
    let (imported, id) = target.import_project(0, &archive, None).unwrap();
    let project = &imported.data.projects[0];
    let copy = &project.budgets[1].analyses[0];
    assert_eq!(
        copy.origin,
        Some(AnalysisOrigin {
            project_id: id.clone(),
            analysis_id: "apu-1".into()
        })
    );
    let mut candidate = project.budgets[0].analyses[0].clone();
    candidate.id = "another-copy".into();
    candidate.origin = copy.origin.clone();
    let reused = target
        .register_analysis(
            imported.revision,
            project,
            &project.budgets[1].id,
            &candidate,
        )
        .unwrap();
    assert_eq!(reused, imported);
    assert_eq!(
        reused.data.projects[0].budgets[1].analyses[0].name,
        "Modificado localmente"
    );
    let mut external = archive;
    external.project.budgets[1].analyses[0]
        .origin
        .as_mut()
        .unwrap()
        .project_id = "outside-project".into();
    let (independent, _) = target
        .import_project(reused.revision, &external, None)
        .unwrap();
    assert!(
        independent.data.projects.last().unwrap().budgets[1].analyses[0]
            .origin
            .is_none()
    );
}
