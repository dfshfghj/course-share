use anyhow::{anyhow, Result};
use nsh_core::file_dialog::OpenDialog;
use nsh_core::prelude::pick_paths;

type PickResult = Result<Option<String>>;

pub async fn pick(route: &str) -> Result<String> {
    let path = if route == "/dialog/pick_folder" {
        pick_folder().await?
    } else {
        pick_file().await?
    };
    Ok(serde_json::json!({ "path": path }).to_string())
}

async fn pick_folder() -> PickResult {
    let dialog = OpenDialog::folders()
        .title("选择回放下载目录")
        .button_label("选择文件夹");
    show(dialog).await
}

async fn pick_file() -> PickResult {
    let mut dialog = OpenDialog::files()
        .title("选择 ffmpeg 可执行文件")
        .button_label("选择");
    #[cfg(target_os = "windows")]
    {
        use nsh_core::file_dialog::FileFilter;
        dialog = dialog.filter(FileFilter::new("FFmpeg 可执行文件", ["exe"]));
    }
    show(dialog).await
}

async fn show(dialog: OpenDialog) -> PickResult {
    match pick_paths(dialog).await {
        Ok(Some(paths)) => Ok(paths
            .into_iter()
            .next()
            .map(|path| path.to_string_lossy().into_owned())),
        Ok(None) => Ok(None),
        Err(error) => Err(anyhow!("打开系统选择器失败：{error}")),
    }
}
