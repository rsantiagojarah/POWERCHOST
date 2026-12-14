use std::{
    fs::File,
    io::{Read, Write},
    path::Path,
};

use powerchost_storage::ProjectArchive;

const MAX_BYTES: u64 = 64 * 1024 * 1024;

fn extension(path: &Path) -> Result<(), String> {
    if !path
        .extension()
        .and_then(|s| s.to_str())
        .is_some_and(|s| s.eq_ignore_ascii_case("powerchost"))
    {
        return Err("Selecciona un archivo con extensión .powerchost.".into());
    }
    Ok(())
}

pub(super) fn read(path: &Path) -> Result<ProjectArchive, String> {
    extension(path)?;
    let file = File::open(path).map_err(|e| format!("No se pudo abrir la obra. {e}"))?;
    if file.metadata().map_err(|e| e.to_string())?.len() > MAX_BYTES {
        return Err("El archivo supera el límite de 64 MiB.".into());
    }
    let mut bytes = Vec::new();
    file.take(MAX_BYTES + 1)
        .read_to_end(&mut bytes)
        .map_err(|e| format!("No se pudo leer la obra. {e}"))?;
    if bytes.len() as u64 > MAX_BYTES {
        return Err("El archivo supera el límite de 64 MiB.".into());
    }
    let archive: ProjectArchive = serde_json::from_slice(&bytes)
        .map_err(|e| format!("Archivo PowerChost inválido o incompleto. {e}"))?;
    archive.validate()?;
    super::validate_modules(&archive)?;
    Ok(archive)
}

pub(super) fn write(path: &Path, archive: &ProjectArchive) -> Result<(), String> {
    extension(path)?;
    archive.validate()?;
    super::validate_modules(archive)?;
    let bytes = serde_json::to_vec(archive).map_err(|e| e.to_string())?;
    if bytes.len() as u64 > MAX_BYTES {
        return Err("La obra supera el límite de 64 MiB por archivo.".into());
    }
    let parent = path
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or(Path::new("."));
    let mut temporary = tempfile::NamedTempFile::new_in(parent)
        .map_err(|e| format!("No se pudo preparar la exportación. {e}"))?;
    temporary
        .write_all(&bytes)
        .and_then(|_| temporary.as_file().sync_all())
        .map_err(|e| format!("No se pudo escribir la obra. {e}"))?;
    temporary
        .persist(path)
        .map_err(|e| format!("No se pudo completar la exportación. {e}"))?;
    Ok(())
}

#[cfg(test)]
mod schedule_tests;
#[cfg(test)]
mod tests;
