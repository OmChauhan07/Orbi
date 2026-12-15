use crate::providers::{
    build_cloud_http_client, build_user_prompt, map_http_status_error, parse_json_payload,
    GeneratePlanRequest, ProviderCommandError, ProviderConnectionResult,
};
use serde_json::{json, Value};

const GEMINI_API_BASE: &str = "https://generativelanguage.googleapis.com/v1beta";

/// Builds the Gemini REST responseSchema using uppercase enum types required by the REST API.
pub fn gemini_action_plan_schema() -> Value {
    json!({
        "type": "OBJECT",
        "properties": {
            "summary": { "type": "STRING" },
            "needsClarification": { "type": "BOOLEAN" },
            "clarificationQuestion": { "type": "STRING" },
            "actions": {
                "type": "ARRAY",
                "items": {
                    "type": "OBJECT",
                    "properties": {
                        "id": { "type": "STRING" },
                        "tool": { "type": "STRING", "enum": ["open_tab", "search_web", "close_ORBI_tab", "open_desktop_app", "inspect_page", "click_element", "type_text", "scroll_page"] },
                        "reason": { "type": "STRING" },
                        "args": {
                            "type": "OBJECT",
                            "properties": {
                                "url": { "type": "STRING" },
                                "active": { "type": "BOOLEAN" },
                                "query": { "type": "STRING" },
                                "tabId": { "type": "INTEGER" },
                                "appId": { "type": "STRING", "enum": ["chrome", "vscode", "notepad", "calculator", "terminal", "explorer", "edge"] },
                                "targetText": { "type": "STRING" },
                                "targetField": { "type": "STRING" },
                                "text": { "type": "STRING" },
                                "submit": { "type": "BOOLEAN" },
                                "direction": { "type": "STRING", "enum": ["up", "down", "top", "bottom"] }
                            }
                        }
                    },
                    "required": ["id", "tool", "args", "reason"]
                }
            }
        },
        "required": ["summary", "actions", "needsClarification"]
    })
}

pub fn build_gemini_request_body(req: &GeneratePlanRequest) -> Value {
    json!({
        "systemInstruction": {
            "parts": [{ "text": req.system_instruction }]
        },
        "contents": [{
            "role": "user",
            "parts": [{ "text": build_user_prompt(req) }]
        }],
        "generationConfig": {
            "temperature": 0.1,
            "responseMimeType": "application/json",
            "responseSchema": gemini_action_plan_schema()
        }
    })
}

pub fn extract_gemini_plan_json(response_json: &Value) -> Result<Value, ProviderCommandError> {
    let text = response_json
        .get("candidates")
        .and_then(|c| c.get(0))
        .and_then(|c| c.get("content"))
        .and_then(|c| c.get("parts"))
        .and_then(|p| p.get(0))
        .and_then(|p| p.get("text"))
        .and_then(|t| t.as_str())
        .ok_or_else(|| {
            ProviderCommandError::new(
                "MALFORMED_OUTPUT",
                "Gemini response did not include candidate text content.",
                false,
            )
        })?;

    parse_json_payload(text)
}

pub async fn generate_plan(
    api_key: &str,
    req: &GeneratePlanRequest,
) -> Result<Value, ProviderCommandError> {
    let model = sanitize_model_name(&req.model)?;
    let url = format!("{GEMINI_API_BASE}/models/{model}:generateContent");
    let client = build_cloud_http_client()?;

    let resp = client
        .post(&url)
        .header("x-goog-api-key", api_key)
        .json(&build_gemini_request_body(req))
        .send()
        .await
        .map_err(|e| {
            ProviderCommandError::new(
                "NETWORK_ERROR",
                format!("Failed to reach Gemini API: {e}"),
                true,
            )
        })?;

    let status = resp.status().as_u16();
    if !resp.status().is_success() {
        let text = resp.text().await.unwrap_or_default();
        let snippet: String = text.chars().take(240).collect();
        return Err(map_http_status_error("Gemini", status, &snippet));
    }

    let body: Value = resp.json().await.map_err(|e| {
        ProviderCommandError::new(
            "MALFORMED_OUTPUT",
            format!("Invalid JSON envelope from Gemini: {e}"),
            false,
        )
    })?;

    extract_gemini_plan_json(&body)
}

pub async fn transcribe_audio(
    api_key: &str,
    audio_base64: &str,
    mime_type: &str,
) -> Result<String, ProviderCommandError> {
    let url = format!("{GEMINI_API_BASE}/models/gemini-2.5-flash:generateContent");
    let client = build_cloud_http_client()?;
    let payload = json!({
        "contents": [{
            "role": "user",
            "parts": [
                {
                    "text": "Transcribe the spoken user command accurately into plain text. Return only the transcription with no commentary."
                },
                {
                    "inlineData": {
                        "mimeType": mime_type,
                        "data": audio_base64
                    }
                }
            ]
        }],
        "generationConfig": {
            "temperature": 0.0
        }
    });

    let resp = client
        .post(&url)
        .header("x-goog-api-key", api_key)
        .json(&payload)
        .send()
        .await
        .map_err(|e| {
            ProviderCommandError::new(
                "NETWORK_ERROR",
                format!("Failed to reach Gemini audio transcription: {e}"),
                true,
            )
        })?;

    let status = resp.status().as_u16();
    if !resp.status().is_success() {
        let text = resp.text().await.unwrap_or_default();
        let snippet: String = text.chars().take(240).collect();
        return Err(map_http_status_error("Gemini", status, &snippet));
    }

    let body: Value = resp.json().await.map_err(|e| {
        ProviderCommandError::new(
            "MALFORMED_OUTPUT",
            format!("Invalid JSON envelope from Gemini transcription: {e}"),
            false,
        )
    })?;

    let text = body
        .get("candidates")
        .and_then(|c| c.get(0))
        .and_then(|c| c.get("content"))
        .and_then(|c| c.get("parts"))
        .and_then(|p| p.get(0))
        .and_then(|p| p.get("text"))
        .and_then(|t| t.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| {
            ProviderCommandError::new(
                "MALFORMED_OUTPUT",
                "Gemini transcription returned empty text.",
                false,
            )
        })?;

    Ok(text.to_string())
}

pub async fn test_connection(api_key: &str, model: &str) -> ProviderConnectionResult {
    let clean_model = match sanitize_model_name(model) {
        Ok(m) => m,
        Err(err) => {
            return ProviderConnectionResult {
                ok: false,
                message: err.message,
            }
        }
    };

    let client = match build_cloud_http_client() {
        Ok(c) => c,
        Err(err) => {
            return ProviderConnectionResult {
                ok: false,
                message: err.message,
            }
        }
    };

    let url = format!("{GEMINI_API_BASE}/models/{clean_model}");
    match client
        .get(&url)
        .header("x-goog-api-key", api_key)
        .send()
        .await
    {
        Ok(resp) if resp.status().is_success() => ProviderConnectionResult {
            ok: true,
            message: format!("Gemini API key and model ({clean_model}) verified."),
        },
        Ok(resp) => {
            let status = resp.status().as_u16();
            let err = map_http_status_error("Gemini", status, "Connection test failed");
            ProviderConnectionResult {
                ok: false,
                message: err.message,
            }
        }
        Err(e) => ProviderConnectionResult {
            ok: false,
            message: format!("Network error reaching Gemini API: {e}"),
        },
    }
}

fn sanitize_model_name(model: &str) -> Result<String, ProviderCommandError> {
    let trimmed = model.trim();
    if trimmed.is_empty()
        || !trimmed
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '.' | '_'))
    {
        return Err(ProviderCommandError::new(
            "UNKNOWN",
            "Invalid Gemini model identifier.",
            false,
        ));
    }
    Ok(trimmed.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_valid_gemini_candidate_json() {
        let raw = json!({
            "candidates": [{
                "content": {
                    "parts": [{
                        "text": "{\"summary\":\"Open Claude\",\"actions\":[{\"id\":\"act-1\",\"tool\":\"open_tab\",\"args\":{\"url\":\"https://claude.ai\"},\"reason\":\"Open Claude\"}],\"needsClarification\":false}"
                    }]
                }
            }]
        });

        let extracted = extract_gemini_plan_json(&raw).expect("should parse Gemini JSON");
        assert_eq!(extracted["summary"], "Open Claude");
        assert_eq!(extracted["actions"][0]["tool"], "open_tab");
    }

    #[test]
    fn rejects_invalid_model_identifiers() {
        assert!(sanitize_model_name("gemini-2.5-flash").is_ok());
        assert!(sanitize_model_name("../evil?key=1").is_err());
    }
}
