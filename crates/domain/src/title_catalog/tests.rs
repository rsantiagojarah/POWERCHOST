use super::*;

fn create(id: &str, name: &str) -> TitleCatalogAction {
    TitleCatalogAction::Create {
        id: id.into(),
        name: name.into(),
    }
}

#[test]
fn creates_unique_codes_and_keeps_them_after_edits_and_deletes() {
    let mut catalog = TitleCatalog::default();
    assert_eq!(
        apply_title_catalog(&mut catalog, create("a", "  Movimiento de tierras  ")).unwrap(),
        Some("a".into())
    );
    assert_eq!(catalog.entries[0].code, "00001");
    assert_eq!(catalog.entries[0].name, "Movimiento de tierras");
    apply_title_catalog(&mut catalog, create("b", "Movimiento de tierras")).unwrap();
    apply_title_catalog(
        &mut catalog,
        TitleCatalogAction::Update {
            id: "a".into(),
            name: "Excavaciones".into(),
        },
    )
    .unwrap();
    assert_eq!(catalog.entries[0].code, "00001");
    assert_eq!(catalog.entries[0].name, "Excavaciones");
    assert_eq!(
        apply_title_catalog(&mut catalog, TitleCatalogAction::Remove { id: "b".into() }).unwrap(),
        None
    );
    apply_title_catalog(&mut catalog, create("c", "Concreto")).unwrap();
    assert_eq!(catalog.entries[1].code, "00003");
    assert_eq!(catalog.next_code, 4);
}

#[test]
fn invalid_actions_do_not_partially_mutate_the_catalog() {
    let mut catalog = TitleCatalog::default();
    apply_title_catalog(&mut catalog, create("a", "Obras preliminares")).unwrap();
    let before = catalog.clone();
    for action in [
        create("a", "Duplicado"),
        create("", "Nombre"),
        create("b", " \t "),
        TitleCatalogAction::Update {
            id: "missing".into(),
            name: "Nombre".into(),
        },
        TitleCatalogAction::Update {
            id: "a".into(),
            name: " ".into(),
        },
        TitleCatalogAction::Remove {
            id: "missing".into(),
        },
    ] {
        assert!(apply_title_catalog(&mut catalog, action).is_err());
        assert_eq!(catalog, before);
    }
}

#[test]
fn validates_id_code_name_and_sequence() {
    let template = TitleTemplate {
        id: "a".into(),
        code: "00001".into(),
        name: "Título".into(),
    };
    let valid = TitleCatalog {
        entries: vec![template.clone()],
        next_code: 2,
    };
    assert!(validate_title_catalog(&valid).is_ok());
    for other in [
        TitleTemplate {
            id: "".into(),
            ..template.clone()
        },
        TitleTemplate {
            code: "invalid".into(),
            ..template.clone()
        },
        TitleTemplate {
            code: "00000".into(),
            ..template.clone()
        },
        TitleTemplate {
            name: " ".into(),
            ..template.clone()
        },
    ] {
        assert!(validate_title_catalog(&TitleCatalog {
            entries: vec![other],
            next_code: 2
        })
        .is_err());
    }
    assert!(validate_title_catalog(&TitleCatalog {
        entries: vec![template.clone(), template.clone()],
        next_code: 2
    })
    .is_err());
    assert!(validate_title_catalog(&TitleCatalog {
        entries: vec![
            template.clone(),
            TitleTemplate {
                id: "b".into(),
                ..template
            }
        ],
        next_code: 2
    })
    .is_err());
    assert!(validate_title_catalog(&TitleCatalog {
        entries: valid.entries,
        next_code: 1
    })
    .is_err());
}

#[test]
fn sequence_exhaustion_does_not_add_a_partial_entry() {
    let mut catalog = TitleCatalog {
        next_code: u64::MAX,
        ..Default::default()
    };
    let before = catalog.clone();
    assert!(apply_title_catalog(&mut catalog, create("a", "Último")).is_err());
    assert_eq!(catalog, before);
}
