use std::{
    io::{self, BufRead, BufReader, Read, Write},
    process::Child,
    sync::{
        mpsc::{channel, Receiver, RecvTimeoutError, Sender},
        Arc, Mutex,
    },
    thread,
    time::Instant,
};

const MAX_ERROR_BYTES: usize = 8192;
const TIMEOUT_ERROR: &str = "Microsoft Project tardó demasiado. Cierra los diálogos abiertos en Project y vuelve a intentarlo.";

pub(super) type PendingWrite = (Vec<u8>, Sender<io::Result<()>>);
type Pipes = (
    Sender<PendingWrite>,
    Receiver<io::Result<String>>,
    Arc<Mutex<Vec<u8>>>,
);

pub(super) fn connect(child: &mut Child) -> Result<Pipes, String> {
    let stdin = child
        .stdin
        .take()
        .ok_or("La entrada del puente de Project no está disponible.")?;
    let stdout = child
        .stdout
        .take()
        .ok_or("La salida del puente de Project no está disponible.")?;
    let stderr = child
        .stderr
        .take()
        .ok_or("La salida de errores del puente de Project no está disponible.")?;

    let errors = Arc::new(Mutex::new(Vec::new()));
    let captured_errors = Arc::clone(&errors);
    let (send_input, input) = channel();
    let (output, receive_output) = channel();

    start_io(move || forward_lines(stdout, output))?;
    start_io(move || drain_errors(stderr, &captured_errors))?;
    start_io(move || write_requests(stdin, input))?;
    Ok((send_input, receive_output, errors))
}

fn start_io(action: impl FnOnce() + Send + 'static) -> Result<(), String> {
    thread::Builder::new()
        .spawn(action)
        .map_err(|error| format!("No se pudo iniciar la comunicación con Project. {error}"))?;
    Ok(())
}

fn forward_lines(reader: impl Read, output: Sender<io::Result<String>>) {
    for line in BufReader::new(reader).lines() {
        let failed = line.is_err();
        if output.send(line).is_err() || failed {
            break;
        }
    }
}

fn drain_errors(mut stderr: impl Read, captured: &Mutex<Vec<u8>>) {
    let mut buffer = [0; 4096];
    while let Ok(length) = stderr.read(&mut buffer) {
        if length == 0 {
            break;
        }
        if let Ok(mut errors) = captured.lock() {
            let surplus = (errors.len() + length).saturating_sub(MAX_ERROR_BYTES);
            errors.drain(..surplus);
            errors.extend_from_slice(&buffer[..length]);
        }
    }
}

fn write_requests(mut stdin: impl Write, input: Receiver<PendingWrite>) {
    for (bytes, acknowledge) in input {
        let result = stdin.write_all(&bytes).and_then(|()| stdin.flush());
        let failed = result.is_err();
        let _ = acknowledge.send(result);
        if failed {
            break;
        }
    }
}

pub(super) fn receive<T>(
    receiver: &Receiver<io::Result<T>>,
    deadline: Instant,
    disconnected: impl FnOnce() -> String,
) -> Result<T, String> {
    match receiver.recv_timeout(deadline.saturating_duration_since(Instant::now())) {
        Ok(Ok(result)) => Ok(result),
        Ok(Err(error)) => Err(format!("{} {error}", disconnected())),
        Err(RecvTimeoutError::Timeout) => Err(TIMEOUT_ERROR.into()),
        Err(RecvTimeoutError::Disconnected) => Err(disconnected()),
    }
}
