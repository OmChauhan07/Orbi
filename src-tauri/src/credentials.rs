use serde::{Deserialize, Serialize};
use std::path::Path;

const KEYRING_SERVICE: &str = "com.orbi.desktop";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ProviderKind {
    Gemini,
    Groq,
}

impl ProviderKind {
    pub fn as_str(self) -> &'static str {
        match self {
            ProviderKind::Gemini => "gemini",
            ProviderKind::Groq => "groq",
        }
    }

    pub fn env_var_name(self) -> &'static str {
        match self {
            ProviderKind::Gemini => "GEMINI_API_KEY",
            ProviderKind::Groq => "GROQ_API_KEY",
        }
    }

    pub fn keyring_account(self) -> &'static str {
        match self {
            ProviderKind::Gemini => "gemini_api_key",
            ProviderKind::Groq => "groq_api_key",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderCredentialStatus {
    pub provider_id: String,
    pub configured: bool,
    pub source: String,
    pub masked_hint: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ResolvedKey {
    pub value: String,
    pub source: &'static str,
}

/// Masks an API key so only the trailing 4 characters are shown in UI hints (never the full secret).
pub fn mask_api_key(key: &str) -> String {
    let trimmed = key.trim();
    let len = trimmed.chars().count();
    if len <= 4 {
        return "••••".to_string();
    }
    let tail: String = trimmed.chars().skip(len - 4).collect();
    format!("••••{tail}")
}

/// Loads `.env` from standard local locations without overwriting existing environment variables.
pub fn load_local_dotenv(app_data_dir: Option<&Path>) {
    let _ = dotenvy::dotenv();
    if let Ok(cwd) = std::env::current_dir() {
        if let Some(parent) = cwd.parent() {
            let parent_env = parent.join(".env");
            if parent_env.is_file() {
                let _ = dotenvy::from_path(parent_env);
            }
        }
    }
    if let Some(dir) = app_data_dir {
        let app_env = dir.join(".env");
        if app_env.is_file() {
            let _ = dotenvy::from_path(app_env);
        }
    }
}

/// Resolves an API key from Windows Credential Manager first, then local `.env` / environment.
pub fn resolve_api_key(
    provider: ProviderKind,
    app_data_dir: Option<&Path>,
) -> Option<ResolvedKey> {
    if let Ok(entry) = keyring::Entry::new(KEYRING_SERVICE, provider.keyring_account()) {
        if let Ok(secret) = entry.get_password() {
            let trimmed = secret.trim().to_string();
            if !trimmed.is_empty() {
                return Some(ResolvedKey {
                    value: trimmed,
                    source: "keyring",
                });
            }
        }
    }

    load_local_dotenv(app_data_dir);
    if let Ok(env_val) = std::env::var(provider.env_var_name()) {
        let trimmed = env_val.trim().to_string();
        if !trimmed.is_empty() {
            return Some(ResolvedKey {
                value: trimmed,
                source: "env",
            });
        }
    }

    None
}

pub fn credential_status(
    provider: ProviderKind,
    app_data_dir: Option<&Path>,
) -> ProviderCredentialStatus {
    match resolve_api_key(provider, app_data_dir) {
        Some(resolved) => ProviderCredentialStatus {
            provider_id: provider.as_str().to_string(),
            configured: true,
            source: resolved.source.to_string(),
            masked_hint: Some(mask_api_key(&resolved.value)),
        },
        None => ProviderCredentialStatus {
            provider_id: provider.as_str().to_string(),
            configured: false,
            source: "none".to_string(),
            masked_hint: None,
        },
    }
}

pub fn save_keyring_key(provider: ProviderKind, api_key: &str) -> Result<(), String> {
    let trimmed = api_key.trim();
    if trimmed.is_empty() {
        return Err("API key must not be empty.".to_string());
    }
    let entry = keyring::Entry::new(KEYRING_SERVICE, provider.keyring_account())
        .map_err(|e| format!("Credential store initialization failed: {e}"))?;
    entry
        .set_password(trimmed)
        .map_err(|e| format!("Failed to store credential securely: {e}"))?;
    Ok(())
}

pub fn delete_keyring_key(provider: ProviderKind) -> Result<(), String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, provider.keyring_account())
        .map_err(|e| format!("Credential store initialization failed: {e}"))?;
    match entry.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(format!("Failed to remove stored credential: {e}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn masks_api_keys_safely() {
        assert_eq!(mask_api_key("AIzaSyDummyKey1234"), "••••1234");
        assert_eq!(mask_api_key("abc"), "••••");
        assert_eq!(mask_api_key("  gsk_secret9876  "), "••••9876");
    }
}
