#[cfg(windows)]
mod windows;
#[cfg(windows)]
pub(crate) use windows::Bridge;

#[cfg(not(windows))]
pub(crate) struct Bridge;

#[cfg(not(windows))]
impl Bridge {
    pub(crate) fn start(_script: &str) -> Result<Self, String> {
        Err("El intercambio con Microsoft Project requiere Windows y Project de escritorio.".into())
    }

    pub(crate) fn request<T: serde::de::DeserializeOwned>(
        &mut self,
        _action: &str,
        _request: &impl serde::Serialize,
    ) -> Result<T, String> {
        Err("El intercambio con Microsoft Project requiere Windows y Project de escritorio.".into())
    }

    pub(crate) fn is_connected(&mut self) -> bool {
        false
    }
}
