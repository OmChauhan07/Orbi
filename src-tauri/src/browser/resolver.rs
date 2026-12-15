use crate::browser::cdp::validate_http_url;
use serde::{Deserialize, Serialize};
use std::time::Duration;
use url::Url;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolvedWebsite {
    pub query: String,
    pub url: String,
    pub method: String,
}

const KNOWN_DOMAINS: &[(&str, &str)] = &[
  ("claude", "https://claude.ai"),
  ("anthropic", "https://www.anthropic.com"),
  ("chatgpt", "https://chatgpt.com"),
  ("openai", "https://platform.openai.com"),
  ("gemini", "https://gemini.google.com"),
  ("perplexity", "https://www.perplexity.ai"),
  ("supabase", "https://supabase.com"),
  ("firebase", "https://firebase.google.com"),
  ("vercel", "https://vercel.com"),
  ("netlify", "https://www.netlify.com"),
  ("render", "https://render.com"),
  ("railway", "https://railway.app"),
  ("notion", "https://www.notion.so"),
  ("linear", "https://linear.app"),
  ("figma", "https://www.figma.com"),
  ("github", "https://github.com"),
  ("gitlab", "https://gitlab.com"),
  ("google", "https://www.google.com"),
  ("youtube", "https://www.youtube.com"),
  ("reddit", "https://www.reddit.com"),
  ("wikipedia", "https://www.wikipedia.org"),
  ("stackoverflow", "https://stackoverflow.com"),
  ("stack overflow", "https://stackoverflow.com"),
  ("leetcode", "https://leetcode.com"),
  ("huggingface", "https://huggingface.co"),
  ("hugging face", "https://huggingface.co"),
  ("kaggle", "https://www.kaggle.com"),
  ("stripe", "https://stripe.com"),
  ("discord", "https://discord.com"),
  ("slack", "https://slack.com"),
  ("spotify", "https://open.spotify.com"),
  ("netflix", "https://www.netflix.com"),
  ("amazon", "https://www.amazon.com"),
  ("linkedin", "https://www.linkedin.com"),
  ("canva", "https://www.canva.com"),
  ("postman", "https://www.postman.com"),
  ("shopify", "https://www.shopify.com"),
  ("clerk", "https://clerk.com"),
  ("auth0", "https://auth0.com"),
  ("upstash", "https://upstash.com"),
  ("turso", "https://turso.tech"),
  ("planetscale", "https://planetscale.com"),
  ("neon", "https://neon.tech"),
  ("neondb", "https://neon.tech"),
  ("neon db", "https://neon.tech"),
  ("mongodb", "https://www.mongodb.com"),
  ("postgresql", "https://www.postgresql.org"),
  ("postgres", "https://www.postgresql.org"),
  ("redis", "https://redis.io"),
  ("docker", "https://www.docker.com"),
  ("npm", "https://www.npmjs.com"),
  ("pypi", "https://pypi.org"),
  ("mdn", "https://developer.mozilla.org"),
  ("fastapi", "https://fastapi.tiangolo.com/"),
  ("langgraph", "https://langchain-ai.github.io/langgraph/"),
  ("tauri", "https://v2.tauri.app/"),
  ("cloudflare", "https://www.cloudflare.com"),
  ("aws", "https://aws.amazon.com"),
  ("azure", "https://azure.microsoft.com"),
  ("cursor", "https://www.cursor.com"),
  ("replit", "https://replit.com"),
  ("n8n", "https://n8n.io"),
  ("zapier", "https://zapier.com"),
  ("lovable", "https://lovable.dev"),
  ("bolt", "https://bolt.new"),
  ("hostinger", "https://www.hostinger.com"),
];

pub fn lookup_known_domain(raw: &str) -> Option<&'static str> {
    let normalized = raw
        .trim()
        .to_ascii_lowercase()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    KNOWN_DOMAINS
        .iter()
        .find(|(k, _)| *k == normalized)
        .map(|(_, url)| *url)
}

pub fn parse_domain_like(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.contains(' ') {
        return None;
    }
    if let Ok(parsed) = validate_http_url(trimmed) {
        return Some(parsed.to_string());
    }
    if trimmed.contains('.') && !trimmed.starts_with('.') && !trimmed.ends_with('.') {
        let candidate = format!("https://{trimmed}");
        if let Ok(parsed) = validate_http_url(&candidate) {
            return Some(parsed.to_string());
        }
    }
    None
}

fn slugify_brand(raw: &str) -> String {
    raw.trim()
        .to_ascii_lowercase()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect()
}

pub fn build_google_search_url(query: &str) -> String {
    let mut url = Url::parse("https://www.google.com/search").expect("static URL is valid");
    url.query_pairs_mut().append_pair("q", query.trim());
    url.to_string()
}

/// Resolves a natural-language website/brand name to a direct https URL when possible,
/// falling back to Google search only if no official website can be verified.
pub async fn resolve_website_url(raw_name: &str) -> ResolvedWebsite {
    let clean = raw_name.trim();
    if clean.is_empty() {
        return ResolvedWebsite {
            query: String::new(),
            url: "https://www.google.com".to_string(),
            method: "fallback".to_string(),
        };
    }

    if let Some(domain_url) = parse_domain_like(clean) {
        return ResolvedWebsite {
            query: clean.to_string(),
            url: domain_url,
            method: "domain".to_string(),
        };
    }

    if let Some(known) = lookup_known_domain(clean) {
        return ResolvedWebsite {
            query: clean.to_string(),
            url: known.to_string(),
            method: "curated".to_string(),
        };
    }

    if let Ok(client) = reqwest::Client::builder()
        .timeout(Duration::from_secs(3))
        .redirect(reqwest::redirect::Policy::limited(4))
        .build()
    {
        // 1. Check DuckDuckGo Instant Answer API for an official entity URL.
        let mut ddg = Url::parse("https://api.duckduckgo.com/").expect("static URL");
        ddg.query_pairs_mut()
            .append_pair("q", clean)
            .append_pair("format", "json")
            .append_pair("no_redirect", "1")
            .append_pair("no_html", "1");

        if let Ok(resp) = client.get(ddg).send().await {
            if resp.status().is_success() {
                if let Ok(json) = resp.json::<serde_json::Value>().await {
                    let candidate = json
                        .get("AbstractURL")
                        .and_then(|v| v.as_str())
                        .filter(|s| !s.is_empty())
                        .or_else(|| {
                            json.get("Results")
                                .and_then(|r| r.get(0))
                                .and_then(|r| r.get("FirstURL"))
                                .and_then(|v| v.as_str())
                        });
                    if let Some(url_str) = candidate {
                        if let Ok(valid) = validate_http_url(url_str) {
                            // Prefer direct brand site over Wikipedia article unless user asked for Wikipedia.
                            let host = valid.host_str().unwrap_or("");
                            if !host.contains("wikipedia.org") {
                                return ResolvedWebsite {
                                    query: clean.to_string(),
                                    url: valid.to_string(),
                                    method: "instant_answer".to_string(),
                                };
                            }
                        }
                    }
                }
            }
        }

        // 2. Probe common official TLDs for the slugified brand name.
        let slug = slugify_brand(clean);
        if slug.len() >= 2 && slug.len() <= 32 {
            let candidates = [
                format!("https://www.{slug}.com"),
                format!("https://{slug}.ai"),
                format!("https://{slug}.io"),
                format!("https://{slug}.dev"),
                format!("https://{slug}.org"),
            ];
            for candidate in candidates {
                if let Ok(resp) = client.head(&candidate).send().await {
                    let status = resp.status().as_u16();
                    if (200..400).contains(&status) {
                        let final_url = resp.url().to_string();
                        if validate_http_url(&final_url).is_ok() {
                            return ResolvedWebsite {
                                query: clean.to_string(),
                                url: final_url,
                                method: "tld_probe".to_string(),
                            };
                        }
                    }
                }
            }
        }
    }

    ResolvedWebsite {
        query: clean.to_string(),
        url: build_google_search_url(clean),
        method: "search_fallback".to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_domain_like_and_known_brands() {
        assert_eq!(parse_domain_like("perplexity.ai").as_deref(), Some("https://perplexity.ai/"));
        assert_eq!(lookup_known_domain("  Supabase "), Some("https://supabase.com"));
        assert_eq!(lookup_known_domain("Neon DB"), Some("https://neon.tech"));
        assert_eq!(lookup_known_domain("unknown custom"), None);
    }

    #[test]
    fn rejects_unsafe_domain_schemes() {
        assert_eq!(parse_domain_like("javascript:alert(1)"), None);
        assert_eq!(parse_domain_like("file:///C:/Windows"), None);
        assert_eq!(parse_domain_like("chrome://settings"), None);
        assert_eq!(parse_domain_like("data:text/html,<script>alert(1)</script>"), None);
    }
}
