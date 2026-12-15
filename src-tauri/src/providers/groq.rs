use crate::providers::{
    build_cloud_http_client, build_user_prompt, map_http_status_error, parse_json_payload,
    GeneratePlanRequest, ProviderCommandError, ProviderConnectionResult,
};
use serde_json::{json, Value};

pub const GROQ_OPENAI_BASE: &str = "https://api.groq.com/openai/v1";

pub fn build_openai_compatible_body(req: &GeneratePlanRequest) -> Value {
    json!({
        "model": req.model.trim(),
        "temperature": 0.1,
        "response_format": { "type": "json_object" },
        "messages": [
            {
                "role": "system",
                "content": format!(
                    "{}\n\nReturn ONLY valid JSON with keys: summary, actions, needsClarification, and optional clarificationQuestion.",
                    req.system_instruction
                )
            },
            {
                "role": "user",
                "content": build_user_prompt(req)
            }
        ]
    })
}

pub fn extract_openai_compatible_json(response_json: &Value) -> Result<Value, ProviderCommandError> {
    let text = response_json
        .get("choices")
        .and_then(|c| c.get(0))
        .and_then(|c| c.get("message"))
        .and_then(|m| m.get("content"))
        .and_then(|c| c.as_str())
        .ok_or_else(|| {
            ProviderCommandError::new(
                "MALFORMED_OUTPUT",
                "Groq response did not include message content.",
                false,
            )
        })?;

    parse_json_payload(text)
}

pub async fn generate_plan_openai_compatible(
    base_url: &str,
    provider_label: &str,
    api_key: &str,
    req: &GeneratePlanRequest,
) -> Result<Value, ProviderCommandError> {
    let url = format!("{}/chat/completions", base_url.trim_end_matches('/'));
    let client = build_cloud_http_client()?;

    let resp = client
        .post(&url)
        .bearer_auth(api_key)
        .json(&build_openai_compatible_body(req))
        .send()
        .await
        .map_err(|e| {
            ProviderCommandError::new(
                "NETWORK_ERROR",
                format!("Failed to reach {provider_label} API: {e}"),
                true,
            )
        })?;

    let status = resp.status().as_u16();
    if !resp.status().is_success() {
        let text = resp.text().await.unwrap_or_default();
        let snippet: String = text.chars().take(240).collect();
        return Err(map_http_status_error(provider_label, status, &snippet));
    }

    let body: Value = resp.json().await.map_err(|e| {
        ProviderCommandError::new(
            "MALFORMED_OUTPUT",
            format!("Invalid JSON envelope from {provider_label}: {e}"),
            false,
        )
    })?;

    extract_openai_compatible_json(&body)
}

use base64::Engine;
use reqwest::multipart::{Form, Part};

pub async fn generate_plan(
    api_key: &str,
    req: &GeneratePlanRequest,
) -> Result<Value, ProviderCommandError> {
    generate_plan_openai_compatible(GROQ_OPENAI_BASE, "Groq", api_key, req).await
}

pub fn audio_extension_for_mime(mime_type: &str) -> &'static str {
    match mime_type {
        "audio/ogg" => "ogg",
        "audio/wav" => "wav",
        "audio/mp4" => "m4a",
        "audio/mpeg" => "mp3",
        _ => "webm",
    }
}

pub async fn transcribe_audio(
    api_key: &str,
    audio_base64: &str,
    mime_type: &str,
) -> Result<String, ProviderCommandError> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(audio_base64.trim())
        .map_err(|e| {
            ProviderCommandError::new(
                "UNKNOWN",
                format!("Invalid base64 audio payload: {e}"),
                false,
            )
        })?;

    let ext = audio_extension_for_mime(mime_type);
    let file_part = Part::bytes(bytes)
        .file_name(format!("voice.{ext}"))
        .mime_str(mime_type)
        .map_err(|e| {
            ProviderCommandError::new("UNKNOWN", format!("Invalid audio MIME header: {e}"), false)
        })?;

    let form = Form::new()
        .part("file", file_part)
        .text("model", "whisper-large-v3-turbo")
        .text("response_format", "json");

    let client = build_cloud_http_client()?;
    let url = format!("{GROQ_OPENAI_BASE}/audio/transcriptions");
    let resp = client
        .post(&url)
        .bearer_auth(api_key)
        .multipart(form)
        .send()
        .await
        .map_err(|e| {
            ProviderCommandError::new(
                "NETWORK_ERROR",
                format!("Failed to reach Groq Whisper API: {e}"),
                true,
            )
        })?;

    let status = resp.status().as_u16();
    if !resp.status().is_success() {
        let text = resp.text().await.unwrap_or_default();
        let snippet: String = text.chars().take(240).collect();
        return Err(map_http_status_error("Groq", status, &snippet));
    }

    let body: Value = resp.json().await.map_err(|e| {
        ProviderCommandError::new(
            "MALFORMED_OUTPUT",
            format!("Invalid JSON response from Groq Whisper: {e}"),
            false,
        )
    })?;

    let text = body
        .get("text")
        .and_then(|t| t.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| {
            ProviderCommandError::new(
                "MALFORMED_OUTPUT",
                "Groq Whisper returned an empty transcription.",
                false,
            )
        })?;

    Ok(text.to_string())
}

pub async fn test_connection(api_key: &str, model: &str) -> ProviderConnectionResult {
    let client = match build_cloud_http_client() {
        Ok(c) => c,
        Err(err) => {
            return ProviderConnectionResult {
                ok: false,
                message: err.message,
            }
        }
    };

    let url = format!("{GROQ_OPENAI_BASE}/models");
    match client.get(&url).bearer_auth(api_key).send().await {
        Ok(resp) if resp.status().is_success() => ProviderConnectionResult {
            ok: true,
            message: format!("Groq API key verified (selected model: {}).", model.trim()),
        },
        Ok(resp) => {
            let status = resp.status().as_u16();
            let err = map_http_status_error("Groq", status, "Connection test failed");
            ProviderConnectionResult {
                ok: false,
                message: err.message,
            }
        }
        Err(e) => ProviderConnectionResult {
            ok: false,
            message: format!("Network error reaching Groq API: {e}"),
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_valid_groq_choice_json() {
        let raw = json!({
            "choices": [{
                "message": {
                    "content": "{\"summary\":\"Search FastAPI\",\"actions\":[{\"id\":\"act-1\",\"tool\":\"search_web\",\"args\":{\"query\":\"FastAPI DI\"},\"reason\":\"Search Google\"}],\"needsClarification\":false}"
                }
            }]
        });

        let parsed = extract_openai_compatible_json(&raw).expect("should parse Groq JSON");
        assert_eq!(parsed["summary"], "Search FastAPI");
        assert_eq!(parsed["actions"][0]["tool"], "search_web");
    }
}
