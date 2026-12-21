mod pipes;

use std::{
    env, io,
    os::windows::process::CommandExt,
    path::PathBuf,
    process::{Child, Command, Stdio},
    sync::{mpsc::channel, mpsc::Receiver, mpsc::Sender, Arc, Mutex},
    thread,
    time::{Duration, Instant},
};

use serde::{de::DeserializeOwned, Deserialize, Serialize};

const CREATE_NO_WINDOW: u32 = 0x0800_0000;
const PROJECT_TIMEOUT: Duration = Duration::from_secs(180);
const SHUTDOWN_TIMEOUT: Duration = Duration::from_secs(1);
const BOOTSTRAP_READY: &str = "POWERCHOST:BRIDGE:READY";
// The first stdin line contains the trusted, embedded script. Every later line is request data.
const BOOTSTRAP: &str = r#"
    [Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
    [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
    try {
        $wire = ConvertFrom-Json -InputObject ([Console]::In.ReadLine()) -ErrorAction Stop
        $program = [ScriptBlock]::Create($wire.source)
    } catch {
        [Console]::Error.WriteLine($_.Exception.Message)
        exit 1
    }
    [Console]::Out.WriteLine('POWERCHOST:BRIDGE:READY')
    . $program
"#;

pub(crate) struct Bridge {
    child: Child,
    input: Option<Sender<pipes::PendingWrite>>,
    output: Receiver<io::Result<String>>,
    errors: Arc<Mutex<Vec<u8>>>,
}

impl Bridge {
    pub(crate) fn start(script: &str) -> Result<Self, String> {
        let mut source = serde_json::to_vec(&ScriptSource { source: script })
            .map_err(|error| format!("No se pudo preparar el puente de Project. {error}"))?;
        source.push(b'\n');
        let deadline = Instant::now() + PROJECT_TIMEOUT;
        let windows = env::var_os("SystemRoot").ok_or("No se encontró la carpeta de Windows.")?;
        let powershell =
            PathBuf::from(windows).join(r"System32\WindowsPowerShell\v1.0\powershell.exe");
        let mut child = Command::new(powershell)
            .args([
                "-NoLogo",
                "-NoProfile",
                "-NonInteractive",
                "-Sta",
                "-Command",
                BOOTSTRAP,
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(|error| format!("No se pudo iniciar la conexión con Project. {error}"))?;

        let (input, output, errors) = match pipes::connect(&mut child) {
            Ok(pipes) => pipes,
            Err(error) => {
                stop_child(&mut child);
                return Err(error);
            }
        };
        let mut bridge = Self {
            child,
            input: Some(input),
            output,
            errors,
        };
        let error = match bridge.exchange(source, deadline) {
            Ok(reply) if reply == BOOTSTRAP_READY => return Ok(bridge),
            Ok(_) => "El puente de Project no confirmó el inicio de la sesión.".into(),
            Err(error) => error,
        };
        bridge.stop();
        Err(error)
    }

    pub(crate) fn request<T: DeserializeOwned>(
        &mut self,
        action: &str,
        request: &impl Serialize,
    ) -> Result<T, String> {
        self.request_with_timeout(action, request, PROJECT_TIMEOUT)
    }

    pub(crate) fn request_with_timeout<T: DeserializeOwned>(
        &mut self,
        action: &str,
        request: &impl Serialize,
        timeout: Duration,
    ) -> Result<T, String> {
        let mut bytes = serde_json::to_vec(&Request {
            action,
            data: request,
        })
        .map_err(|error| format!("No se pudieron preparar los datos de Project. {error}"))?;
        bytes.push(b'\n');
        let reply = match self.exchange(bytes, Instant::now() + timeout) {
            Ok(reply) => reply,
            Err(error) => {
                self.stop();
                return Err(error);
            }
        };
        match serde_json::from_str::<Reply<T>>(&reply) {
            Ok(Reply::Ok { result }) => Ok(result),
            Ok(Reply::Error { message }) => Err(message),
            Err(error) => {
                self.stop();
                Err(format!(
                    "Microsoft Project devolvió una respuesta inesperada. {error}"
                ))
            }
        }
    }

    pub(crate) fn is_connected(&mut self) -> bool {
        self.input.is_some() && matches!(self.child.try_wait(), Ok(None))
    }

    fn exchange(&self, bytes: Vec<u8>, deadline: Instant) -> Result<String, String> {
        let (written, acknowledge) = channel();
        self.input
            .as_ref()
            .ok_or_else(|| self.disconnected())?
            .send((bytes, written))
            .map_err(|_| self.disconnected())?;
        pipes::receive(&acknowledge, deadline, || self.disconnected())?;
        pipes::receive(&self.output, deadline, || self.disconnected())
    }

    fn disconnected(&self) -> String {
        let details = self
            .errors
            .lock()
            .ok()
            .map(|bytes| String::from_utf8_lossy(&bytes).trim().to_owned())
            .filter(|text| !text.is_empty());
        match details {
            Some(details) => format!("Se interrumpió la conexión con Project. {details}"),
            None => "Se interrumpió la conexión con Project. Abre de nuevo el cronograma exportado o vuelve a exportar.".into(),
        }
    }

    fn stop(&mut self) {
        if self.input.take().is_some() {
            stop_child(&mut self.child);
        }
    }

    fn shutdown(&mut self) {
        if self.input.take().is_none() {
            return;
        }
        let deadline = Instant::now() + SHUTDOWN_TIMEOUT;
        loop {
            match self.child.try_wait() {
                Ok(Some(_)) => return,
                Ok(None) if Instant::now() < deadline => thread::sleep(Duration::from_millis(10)),
                _ => break,
            }
        }
        stop_child(&mut self.child);
    }
}

impl Drop for Bridge {
    fn drop(&mut self) {
        self.shutdown();
    }
}

fn stop_child(child: &mut Child) {
    // Solo se termina el proceso PowerShell creado por esta aplicación.
    let _ = child.kill();
    let _ = child.try_wait();
}

#[derive(Serialize)]
struct ScriptSource<'a> {
    source: &'a str,
}

#[derive(Serialize)]
struct Request<'a, T> {
    action: &'a str,
    data: &'a T,
}

#[derive(Deserialize)]
#[serde(tag = "status", rename_all = "snake_case")]
enum Reply<T> {
    Ok { result: T },
    Error { message: String },
}

#[cfg(test)]
mod tests;

#[cfg(test)]
#[test]
fn shutdown_allows_powershell_to_exit_on_end_of_input() {
    let script = r#"
        [void][Console]::In.ReadLine()
        [Console]::Out.WriteLine('{"status":"ok","result":null}')
        if ($null -eq [Console]::In.ReadLine()) { exit 42 }
    "#;
    let mut bridge = Bridge::start(script).unwrap();
    bridge.request::<()>("read", &()).unwrap();
    bridge.shutdown();
    assert_eq!(bridge.child.try_wait().unwrap().unwrap().code(), Some(42));
}
