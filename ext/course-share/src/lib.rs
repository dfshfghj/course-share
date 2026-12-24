//! The app's Rust: an nshm of its own (`nsh.json` `"dependencies"`). All
//! network, auth, downloading and sharing logic lives here; the TSX layer
//! talks to it through one typed JSON request module.

mod auth;
mod blackboard;
mod bridge;
mod config;
mod cookies;
mod dialog;
mod download;
mod download_manager;
mod ffmpeg;
mod haoxue;
mod http;
mod media;
mod onlineroomse;
mod preview;
mod share;
mod update;

use nsh_core::prelude::*;

/// Native backend exported to TSX as `Native.request(route, body)`.
#[module]
pub struct Native;

#[module]
impl Native {
    /// Dispatches one JSON request; resolves with a JSON response string.
    pub async fn request(route: String, body: String) -> Result<String, String> {
        if route == "/dialog/pick_folder" || route == "/dialog/pick_file" {
            return crate::dialog::pick(&route)
                .await
                .map_err(|error| format!("{error:#}"));
        }
        match blocking(move || bridge::dispatch(&route, &body)).await {
            Ok(result) => result,
            Err(error) => Err(format!("native task failed: {error}")),
        }
    }
}

#[native_module("course-share")]
fn native(registry: &mut Registry) {
    registry.module::<Native>();
}
