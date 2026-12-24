use anyhow::{anyhow, Result};
use std::process::Command;

type PickResult = Result<Option<String>>;

pub fn pick_folder() -> PickResult {
    #[cfg(target_os = "macos")]
    {
        return pick_macos("POSIX path of (choose folder with prompt \"选择回放下载目录\")");
    }
    #[cfg(target_os = "windows")]
    {
        return pick_windows(
            "Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.FolderBrowserDialog; $d.Description = '选择回放下载目录'; if ($d.ShowDialog() -eq 'OK') { Write-Output $d.SelectedPath }",
        );
    }
    #[cfg(target_os = "linux")]
    {
        let candidates: &[(&str, &[&str])] = &[
            (
                "zenity",
                &["--file-selection", "--directory", "--title=Select download folder"],
            ),
            (
                "yad",
                &["--file-selection", "--directory", "--title=Select download folder"],
            ),
            (
                "kdialog",
                &["--getexistingdirectory", ".", "--title", "Select download folder"],
            ),
        ];
        return pick_linux(candidates);
    }
    #[allow(unreachable_code)]
    Err(anyhow!("当前平台不支持选择文件夹"))
}

pub fn pick_file() -> PickResult {
    #[cfg(target_os = "macos")]
    {
        return pick_macos("POSIX path of (choose file with prompt \"选择 ffmpeg 可执行文件\")");
    }
    #[cfg(target_os = "windows")]
    {
        return pick_windows(
            "Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.OpenFileDialog; $d.Title = '选择 ffmpeg 可执行文件'; if ($d.ShowDialog() -eq 'OK') { Write-Output $d.FileName }",
        );
    }
    #[cfg(target_os = "linux")]
    {
        let candidates: &[(&str, &[&str])] = &[
            ("zenity", &["--file-selection", "--title=Select ffmpeg executable"]),
            ("yad", &["--file-selection", "--title=Select ffmpeg executable"]),
            (
                "kdialog",
                &["--getopenfilename", ".", "--title", "Select ffmpeg executable"],
            ),
        ];
        return pick_linux(candidates);
    }
    #[allow(unreachable_code)]
    Err(anyhow!("当前平台不支持选择文件"))
}

#[cfg(target_os = "linux")]
fn pick_linux(candidates: &[(&str, &[&str])]) -> PickResult {
    for (program, args) in candidates {
        match Command::new(program).args(*args).output() {
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => continue,
            Err(error) => return Err(error.into()),
            Ok(output) => {
                if output.status.success() {
                    let path = String::from_utf8_lossy(&output.stdout).trim().to_string();
                    return Ok(if path.is_empty() { None } else { Some(path) });
                }
                if output.status.code() == Some(1) {
                    return Ok(None);
                }
                return Err(anyhow!(
                    "{program} 退出码 {:?}: {}",
                    output.status.code(),
                    String::from_utf8_lossy(&output.stderr).trim()
                ));
            }
        }
    }
    Err(anyhow!("未找到可用的文件选择器（请安装 zenity 或 kdialog）"))
}

#[cfg(target_os = "macos")]
fn pick_macos(script: &str) -> PickResult {
    let output = Command::new("osascript").arg("-e").arg(script).output()?;
    if output.status.success() {
        let path = String::from_utf8_lossy(&output.stdout).trim().to_string();
        Ok(if path.is_empty() { None } else { Some(path) })
    } else {
        Ok(None)
    }
}

#[cfg(target_os = "windows")]
fn pick_windows(script: &str) -> PickResult {
    let output = Command::new("powershell")
        .args(["-NoProfile", "-STA", "-Command", script])
        .output()?;
    if output.status.success() {
        let path = String::from_utf8_lossy(&output.stdout)
            .trim()
            .trim_start_matches('\u{feff}')
            .to_string();
        Ok(if path.is_empty() { None } else { Some(path) })
    } else {
        let error = String::from_utf8_lossy(&output.stderr).trim().to_string();
        if error.is_empty() {
            Ok(None)
        } else {
            Err(anyhow!("文件选择器失败：{error}"))
        }
    }
}
