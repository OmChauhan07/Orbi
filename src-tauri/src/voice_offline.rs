use base64::Engine;
use std::path::PathBuf;
use std::process::Command;

struct TempWavCleanup {
    path: PathBuf,
}

impl Drop for TempWavCleanup {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.path);
    }
}

/// Transcribes a short WAV audio snippet offline using Windows built-in System.Speech.
/// No user/model text is interpolated into the PowerShell script; the file path is passed via env.
pub fn transcribe_wav_offline(audio_base64: &str) -> Result<String, String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(audio_base64.trim())
        .map_err(|e| format!("Invalid base64 WAV audio: {e}"))?;

    if bytes.len() < 44 || &bytes[..4] != b"RIFF" {
        return Err("Offline Windows speech fallback requires a valid PCM WAV recording.".to_string());
    }

    let wav_path = std::env::temp_dir().join(format!(
        "orbi_voice_{}_{}.wav",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0)
    ));
    std::fs::write(&wav_path, &bytes)
        .map_err(|e| format!("Failed to stage temporary WAV audio: {e}"))?;
    let _cleanup = TempWavCleanup {
        path: wav_path.clone(),
    };

    let script = r#"
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$wav = $env:ORBI_AUDIO_WAV_PATH
$engine = New-Object System.Speech.Recognition.SpeechRecognitionEngine
try {
    $engine.LoadGrammar((New-Object System.Speech.Recognition.DictationGrammar))
    $engine.SetInputToWaveFile($wav)
    $result = $engine.Recognize()
    if ($null -ne $result -and -not [string]::IsNullOrWhiteSpace($result.Text)) {
        [Console]::Out.Write($result.Text.Trim())
    }
} finally {
    $engine.Dispose()
}
"#;

    let output = Command::new("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-Command", script])
        .env("ORBI_AUDIO_WAV_PATH", &wav_path)
        .output()
        .map_err(|e| format!("Failed to run Windows offline speech recognizer: {e}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(if stderr.is_empty() {
            "Windows offline speech recognition failed.".to_string()
        } else {
            format!("Windows offline speech recognition failed: {stderr}")
        });
    }

    let text = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if text.is_empty() {
        return Err("No speech recognized. Speak clearly into your microphone or add a Groq/Gemini key for Whisper transcription.".to_string());
    }

    Ok(text)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_non_wav_payload_cleanly() {
        let fake = base64::engine::general_purpose::STANDARD.encode(b"not-a-wav");
        assert!(transcribe_wav_offline(&fake).is_err());
    }
}
