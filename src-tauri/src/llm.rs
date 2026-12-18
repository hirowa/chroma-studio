use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::time::Duration;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LlmRequestConfig {
    pub provider: String,
    pub base_url: String,
    pub api_key: String,
    pub model: String,
    pub system_prompt: String,
    pub user_prompt: String,
    pub temperature: Option<f32>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LlmResponse {
    pub raw_text: String,
    pub model_used: String,
}

fn build_client() -> Result<Client, String> {
    Client::builder()
        .timeout(Duration::from_secs(90))
        .build()
        .map_err(|e| format!("Failed to initialize HTTP client: {e}"))
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LlmModelsRequest {
    pub provider: String,
    pub base_url: String,
    pub api_key: String,
}

#[tauri::command]
pub async fn llm_list_models(config: LlmModelsRequest) -> Result<Vec<String>, String> {
    let client = build_client()?;
    let base = config.base_url.trim_end_matches('/');

    match config.provider.as_str() {
        "ollama" => {
            let url = format!("{base}/api/tags");
            let resp = client
                .get(&url)
                .send()
                .await
                .map_err(|e| format!("Failed to reach Ollama ({url}): {e}"))?;
            let status = resp.status();
            let payload: Value = resp
                .json()
                .await
                .map_err(|e| format!("Invalid JSON from Ollama: {e}"))?;
            if !status.is_success() {
                return Err(format!("Ollama error ({status}): {payload}"));
            }
            let models = payload["models"]
                .as_array()
                .map(|arr| {
                    arr.iter()
                        .filter_map(|m| m["name"].as_str().map(String::from))
                        .collect::<Vec<_>>()
                })
                .unwrap_or_default();
            Ok(models)
        }
        "gemini" => {
            if config.api_key.trim().is_empty() {
                return Err("Gemini API key is required to list models.".to_string());
            }
            let url = format!("{base}/models?key={}", config.api_key.trim());
            let resp = client
                .get(&url)
                .send()
                .await
                .map_err(|e| format!("Failed to reach Gemini: {e}"))?;
            let status = resp.status();
            let payload: Value = resp
                .json()
                .await
                .map_err(|e| format!("Invalid JSON from Gemini: {e}"))?;
            if !status.is_success() {
                return Err(format!("Gemini error ({status}): {payload}"));
            }
            let models = payload["models"]
                .as_array()
                .map(|arr| {
                    arr.iter()
                        .filter_map(|m| {
                            m["name"]
                                .as_str()
                                .map(|s| s.strip_prefix("models/").unwrap_or(s).to_string())
                        })
                        .collect::<Vec<_>>()
                })
                .unwrap_or_default();
            Ok(models)
        }
        "anthropic" => {
            if config.api_key.trim().is_empty() {
                return Err("Anthropic API key is required to list models.".to_string());
            }
            let url = format!("{base}/models");
            let resp = client
                .get(&url)
                .header("x-api-key", config.api_key.trim())
                .header("anthropic-version", "2023-06-01")
                .send()
                .await
                .map_err(|e| format!("Failed to reach Anthropic: {e}"))?;
            let status = resp.status();
            let payload: Value = resp
                .json()
                .await
                .map_err(|e| format!("Invalid JSON from Anthropic: {e}"))?;
            if !status.is_success() {
                return Err(format!("Anthropic error ({status}): {payload}"));
            }
            let models = payload["data"]
                .as_array()
                .map(|arr| {
                    arr.iter()
                        .filter_map(|m| m["id"].as_str().map(String::from))
                        .collect::<Vec<_>>()
                })
                .unwrap_or_default();
            Ok(models)
        }
        _ => {
            let url = if base.ends_with("/v1") {
                format!("{base}/models")
            } else {
                format!("{base}/v1/models")
            };
            let mut req = client.get(&url);
            if !config.api_key.trim().is_empty() {
                req = req.header("Authorization", format!("Bearer {}", config.api_key.trim()));
            }
            let resp = req
                .send()
                .await
                .map_err(|e| format!("Failed to fetch models ({url}): {e}"))?;
            let status = resp.status();
            let payload: Value = resp
                .json()
                .await
                .map_err(|e| format!("Invalid JSON from models endpoint: {e}"))?;
            if !status.is_success() {
                return Err(format!("Models API error ({status}): {payload}"));
            }
            let models = payload["data"]
                .as_array()
                .map(|arr| {
                    arr.iter()
                        .filter_map(|m| m["id"].as_str().map(String::from))
                        .collect::<Vec<_>>()
                })
                .unwrap_or_default();
            Ok(models)
        }
    }
}

#[tauri::command]
pub async fn llm_generate_preset(config: LlmRequestConfig) -> Result<LlmResponse, String> {
    let client = build_client()?;
    let temperature = config.temperature.unwrap_or(0.4);
    let base = config.base_url.trim_end_matches('/');

    match config.provider.as_str() {
        "anthropic" => {
            if config.api_key.trim().is_empty() {
                return Err("Anthropic API key is required.".to_string());
            }
            let url = format!("{base}/messages");
            let body = json!({
                "model": config.model,
                "max_tokens": 2048,
                "temperature": temperature,
                "system": config.system_prompt,
                "messages": [
                    { "role": "user", "content": config.user_prompt }
                ]
            });

            let resp = client
                .post(&url)
                .header("x-api-key", config.api_key.trim())
                .header("anthropic-version", "2023-06-01")
                .header("content-type", "application/json")
                .json(&body)
                .send()
                .await
                .map_err(|e| format!("Anthropic request failed: {e}"))?;

            let status = resp.status();
            let payload: Value = resp
                .json()
                .await
                .map_err(|e| format!("Invalid JSON from Anthropic: {e}"))?;

            if !status.is_success() {
                return Err(format!("Anthropic error ({status}): {payload}"));
            }

            let text = payload["content"][0]["text"]
                .as_str()
                .ok_or_else(|| format!("Unexpected Anthropic response shape: {payload}"))?
                .to_string();

            Ok(LlmResponse {
                raw_text: text,
                model_used: config.model,
            })
        }
        "gemini" => {
            if config.api_key.trim().is_empty() {
                return Err("Gemini API key is required.".to_string());
            }
            let url = format!(
                "{base}/models/{}:generateContent?key={}",
                config.model.trim(),
                config.api_key.trim()
            );
            let body = json!({
                "systemInstruction": {
                    "parts": [{ "text": config.system_prompt }]
                },
                "contents": [
                    {
                        "role": "user",
                        "parts": [{ "text": config.user_prompt }]
                    }
                ],
                "generationConfig": {
                    "temperature": temperature,
                    "responseMimeType": "application/json"
                }
            });

            let resp = client
                .post(&url)
                .header("content-type", "application/json")
                .json(&body)
                .send()
                .await
                .map_err(|e| format!("Gemini request failed: {e}"))?;

            let status = resp.status();
            let payload: Value = resp
                .json()
                .await
                .map_err(|e| format!("Invalid JSON from Gemini: {e}"))?;

            if !status.is_success() {
                return Err(format!("Gemini error ({status}): {payload}"));
            }

            let text = payload["candidates"][0]["content"]["parts"][0]["text"]
                .as_str()
                .ok_or_else(|| format!("Unexpected Gemini response shape: {payload}"))?
                .to_string();

            Ok(LlmResponse {
                raw_text: text,
                model_used: config.model,
            })
        }
        "ollama" => {
            let url = format!("{base}/api/chat");
            let body = json!({
                "model": config.model,
                "stream": false,
                "format": "json",
                "options": { "temperature": temperature },
                "messages": [
                    { "role": "system", "content": config.system_prompt },
                    { "role": "user", "content": config.user_prompt }
                ]
            });

            let resp = client
                .post(&url)
                .header("content-type", "application/json")
                .json(&body)
                .send()
                .await
                .map_err(|e| format!("Ollama request failed ({url}): {e}"))?;

            let status = resp.status();
            let payload: Value = resp
                .json()
                .await
                .map_err(|e| format!("Invalid JSON from Ollama: {e}"))?;

            if !status.is_success() {
                return Err(format!("Ollama error ({status}): {payload}"));
            }

            let text = payload["message"]["content"]
                .as_str()
                .ok_or_else(|| format!("Unexpected Ollama response shape: {payload}"))?
                .to_string();

            Ok(LlmResponse {
                raw_text: text,
                model_used: config.model,
            })
        }
        // OpenAI, OpenRouter, Groq, LM Studio, llama.cpp, or any OpenAI-compatible server
        _ => {
            let url = if base.ends_with("/v1") {
                format!("{base}/chat/completions")
            } else {
                format!("{base}/v1/chat/completions")
            };

            let body = json!({
                "model": config.model,
                "temperature": temperature,
                "messages": [
                    { "role": "system", "content": config.system_prompt },
                    { "role": "user", "content": config.user_prompt }
                ]
            });

            let mut req = client
                .post(&url)
                .header("content-type", "application/json")
                .json(&body);

            if !config.api_key.trim().is_empty() {
                req = req.header("Authorization", format!("Bearer {}", config.api_key.trim()));
            }

            let resp = req
                .send()
                .await
                .map_err(|e| format!("LLM request failed ({url}): {e}"))?;

            let status = resp.status();
            let payload: Value = resp
                .json()
                .await
                .map_err(|e| format!("Invalid JSON from LLM endpoint: {e}"))?;

            if !status.is_success() {
                return Err(format!("LLM API error ({status}): {payload}"));
            }

            let text = payload["choices"][0]["message"]["content"]
                .as_str()
                .ok_or_else(|| format!("Unexpected OpenAI-compatible response shape: {payload}"))?
                .to_string();

            Ok(LlmResponse {
                raw_text: text,
                model_used: config.model,
            })
        }
    }
}
