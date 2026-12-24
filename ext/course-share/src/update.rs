use anyhow::{Context, Result};
use serde::Deserialize;
use std::time::Duration;

const RELEASES_API: &str =
    "https://api.github.com/repos/dfshfghj/course-share/releases/latest";
const RELEASES_PAGE: &str = "https://github.com/dfshfghj/course-share/releases/latest";
const MANIFEST_URL: &str =
    "https://github.com/dfshfghj/course-share/releases/latest/download/latest.json";

#[derive(Clone, Debug, serde::Serialize)]
pub struct UpdateInfo {
    pub version: String,
    pub url: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
struct Release {
    tag_name: String,
    #[serde(default)]
    html_url: String,
}

#[derive(Debug, Deserialize)]
struct Manifest {
    version: String,
    #[serde(default)]
    notes: Option<String>,
}

pub fn check(current: &str) -> Result<Option<UpdateInfo>> {
    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(10))
        .connect_timeout(Duration::from_secs(5))
        .no_proxy()
        .build()
        .context("build update client")?;
    // Prefer the nsh updater manifest: it carries the CHANGELOG notes and the
    // release tag, so manual-download platforms can show the same reminder.
    if let Ok(response) = client
        .get(MANIFEST_URL)
        .header(reqwest::header::USER_AGENT, "course-share-updater")
        .send()
        .and_then(|response| response.error_for_status())
    {
        if let Ok(manifest) = response.json::<Manifest>() {
            if !version_is_newer(&manifest.version, current) {
                return Ok(None);
            }
            let version = manifest.version.trim().trim_start_matches(['v', 'V']).to_string();
            return Ok(Some(UpdateInfo {
                url: format!(
                    "https://github.com/dfshfghj/course-share/releases/tag/v{version}"
                ),
                version,
                notes: manifest.notes,
            }));
        }
    }
    let response = client
        .get(RELEASES_API)
        .header(reqwest::header::USER_AGENT, "course-share-updater")
        .header(reqwest::header::ACCEPT, "application/vnd.github+json")
        .send()
        .context("GET GitHub latest release")?
        .error_for_status()
        .context("GitHub release request failed")?;
    let release: Release = response.json().context("parse GitHub release")?;
    if !version_is_newer(&release.tag_name, current) {
        return Ok(None);
    }
    Ok(Some(UpdateInfo {
        version: release.tag_name,
        url: if release.html_url.is_empty() {
            RELEASES_PAGE.to_string()
        } else {
            release.html_url
        },
        notes: None,
    }))
}

fn version_is_newer(latest: &str, current: &str) -> bool {
    parse_version(latest) > parse_version(current)
}

fn parse_version(value: &str) -> (u64, u64, u64) {
    let value = value.trim();
    let value = value
        .strip_prefix('v')
        .or_else(|| value.strip_prefix('V'))
        .unwrap_or(value);
    let core = value.split(['-', '+']).next().unwrap_or(value);
    let mut parts = core
        .split('.')
        .map(|part| part.trim().parse::<u64>().unwrap_or(0));
    (
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_release_tags() {
        assert!(version_is_newer("v0.2.0", "0.1.0"));
        assert!(version_is_newer("v0.1.1", "v0.1.0"));
        assert!(version_is_newer("v1.0.0", "0.9.9"));
        assert!(!version_is_newer("v0.1.0", "0.1.0"));
        assert!(!version_is_newer("0.1.0", "v0.2.0"));
        assert!(version_is_newer("v0.2.0-beta.1", "0.1.0"));
    }
}
