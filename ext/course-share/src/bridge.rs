use crate::auth::{self, LoginOutcome, PendingLogin, VerificationKind};
use crate::blackboard::{self, Course, Replay};
use crate::config::{AppConfig, Credentials};
use crate::download::{DownloadControl, DownloadEvent};
use crate::download_manager::DownloadScheduler;
use crate::http::Http;
use crate::media::{self, MediaCandidate};
use crate::share::{CourseFacets, Share, ShareClient};
use anyhow::{anyhow, Context, Result};
use base64::Engine as _;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::mpsc::{channel, Receiver, TryRecvError};
use std::sync::{Arc, Mutex, OnceLock};
use url::Url;

const APP_VERSION: &str = env!("CARGO_PKG_VERSION");
const PLAZA_PAGE_SIZE: usize = 200;

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct CourseDto {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub teacher: String,
    #[serde(default)]
    pub term: String,
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub key: String,
}

impl From<&Course> for CourseDto {
    fn from(course: &Course) -> Self {
        Self {
            id: course.id.clone(),
            name: course.name.clone(),
            teacher: course.teacher.clone(),
            term: course.term.clone(),
            url: course.url.clone(),
            key: course.key(),
        }
    }
}

impl CourseDto {
    fn to_course(&self) -> Course {
        Course {
            id: self.id.clone(),
            name: self.name.clone(),
            teacher: self.teacher.clone(),
            term: self.term.clone(),
            url: self.url.clone(),
        }
    }
}

struct Bridge {
    config: AppConfig,
    cookie_path: PathBuf,
    http: Option<Http>,
    pending: Option<PendingLogin>,
    pending_haoxue_course: Option<Course>,
    scheduler: DownloadScheduler,
    rx: Receiver<DownloadEvent>,
    controls: HashMap<String, Arc<DownloadControl>>,
    active: HashSet<String>,
    attempt: u64,
}

impl Bridge {
    fn new() -> Self {
        let config = AppConfig::load();
        let (tx, rx) = channel::<DownloadEvent>();
        let scheduler = DownloadScheduler::new(tx);
        Self {
            config,
            cookie_path: AppConfig::cookie_path(),
            http: None,
            pending: None,
            pending_haoxue_course: None,
            scheduler,
            rx,
            controls: HashMap::new(),
            active: HashSet::new(),
            attempt: 0,
        }
    }

    fn replay_output_dir(&self, replay: &Replay) -> PathBuf {
        self.config
            .download_path()
            .join(media::sanitize_filename(&replay.course_name))
            .join("_录播回放")
    }
}

static STATE: OnceLock<Mutex<Bridge>> = OnceLock::new();

fn state() -> &'static Mutex<Bridge> {
    STATE.get_or_init(|| Mutex::new(Bridge::new()))
}

pub fn dispatch(route: &str, body: &str) -> Result<String, String> {
    if route == "/dialog/pick_folder" || route == "/dialog/pick_file" {
        let picked = if route == "/dialog/pick_folder" {
            crate::dialog::pick_folder()
        } else {
            crate::dialog::pick_file()
        };
        let response = match picked {
            Ok(path) => json!({ "path": path }),
            Err(error) => return Err(format!("{error:#}")),
        };
        return serde_json::to_string(&response)
            .map_err(|error| format!("encode response: {error}"));
    }
    let value: Value = if body.trim().is_empty() {
        Value::Null
    } else {
        serde_json::from_str(body).map_err(|error| format!("invalid JSON body: {error}"))?
    };
    if route == "/favorites/replays" {
        let (backend, starred) = {
            let st = state()
                .lock()
                .map_err(|_| "native state mutex poisoned".to_string())?;
            (st.config.backend_url.clone(), st.config.starred_courses.clone())
        };
        let groups = fetch_favorite_groups(&backend, &starred)
            .map_err(|error| format!("{error:#}"))?;
        let mut st = state()
            .lock()
            .map_err(|_| "native state mutex poisoned".to_string())?;
        let response = favorite_groups_value(&mut st, groups);
        return serde_json::to_string(&response)
            .map_err(|error| format!("encode response: {error}"));
    }
    let mut st = state()
        .lock()
        .map_err(|_| "native state mutex poisoned".to_string())?;
    let response = handle(&mut st, route, &value).map_err(|error| format!("{error:#}"))?;
    serde_json::to_string(&response).map_err(|error| format!("encode response: {error}"))
}

fn handle(st: &mut Bridge, route: &str, body: &Value) -> Result<Value> {
    match route {
        "/boot" => boot(st),
        "/config/save" => save_settings(st, body),
        "/config/theme" => save_theme(st, body),
        "/auth/restore" => restore_session(st),
        "/auth/login" => login(st, body),
        "/auth/resume" => resume_login(st, body),
        "/auth/captcha" => refresh_captcha(st),
        "/auth/send_sms" => send_sms_code(st),
        "/auth/cancel" => cancel_verification(st),
        "/auth/cookie" => cookie_login(st, body),
        "/auth/logout" => logout(st),
        "/courses/list" => list_courses(st),
        "/courses/replays" => list_replays(st, body),
        "/star/toggle" => toggle_star(st, body),
        "/favorites/replays" => favorite_replays(st),
        "/share/publish" => share_course(st, body),
        "/plaza/refresh" => refresh_plaza(st, body),
        "/plaza/more" => load_more_plaza(st, body),
        "/plaza/detail" => plaza_detail(st, body),
        "/plaza/mark_download" => mark_download(st, body),
        "/downloads/enqueue" => enqueue_downloads(st, body),
        "/downloads/enqueue_shares" => enqueue_shares(st, body),
        "/downloads/poll" => poll_downloads(st),
        "/downloads/pause" => pause_download(st, body),
        "/downloads/stop" => stop_download(st, body),
        "/downloads/library" => download_library(st),
        "/downloads/remove" => remove_download(st, body),
        "/preview/replay" => preview_replay(st, body),
        "/preview/share" => preview_share(st, body),
        "/update/check" => check_update(st),
        other => Err(anyhow!("unknown route: {other}")),
    }
}

fn json_string(body: &Value, key: &str) -> String {
    body.get(key)
        .and_then(|value| value.as_str())
        .unwrap_or("")
        .to_string()
}

fn ffmpeg_info(config: &AppConfig) -> Value {
    let located = crate::ffmpeg::locate(&config.ffmpeg);
    let exists = located.path.is_file();
    json!({
        "path": located.path.to_string_lossy(),
        "source": located.source,
        "exists": exists,
    })
}

fn boot(st: &Bridge) -> Result<Value> {
    let credentials = Credentials::load();
    let cookie_count = Http::new(st.cookie_path.clone())
        .map(|http| http.cookie_count())
        .unwrap_or(0);
    Ok(json!({
        "version": APP_VERSION,
        "config": st.config,
        "username": credentials.username,
        "hasCookies": cookie_count > 0,
        "ffmpeg": ffmpeg_info(&st.config),
    }))
}

fn save_settings(st: &mut Bridge, body: &Value) -> Result<Value> {
    let backend = json_string(body, "backendUrl").trim().to_string();
    let download_dir = json_string(body, "downloadDir").trim().to_string();
    let ffmpeg = json_string(body, "ffmpeg").trim().to_string();
    match Url::parse(&backend) {
        Ok(url)
            if (url.scheme() == "http" || url.scheme() == "https") && url.host_str().is_some() => {}
        Ok(_) => return Err(anyhow!("后端地址必须是 http(s)://host[:port]")),
        Err(error) => return Err(anyhow!("后端地址无效：{error}")),
    }
    st.config.backend_url = backend;
    if !download_dir.is_empty() {
        st.config.download_dir = download_dir;
    }
    st.config.ffmpeg = ffmpeg;
    if let Some(enabled) = body.get("autoUpdate").and_then(|value| value.as_bool()) {
        st.config.auto_update = enabled;
    }
    st.config.save().context("保存设置失败")?;
    Ok(json!({
        "config": st.config,
        "ffmpeg": ffmpeg_info(&st.config),
    }))
}

fn save_theme(st: &mut Bridge, body: &Value) -> Result<Value> {
    let theme = json_string(body, "theme");
    let theme = match theme.as_str() {
        "auto" | "light" | "dark" => theme,
        _ => return Err(anyhow!("未知主题：{theme}")),
    };
    st.config.theme = theme;
    st.config.save().context("保存主题失败")?;
    Ok(json!({ "theme": st.config.theme }))
}

fn challenge_kind_name(kind: &VerificationKind) -> &'static str {
    match kind {
        VerificationKind::Captcha => "captcha",
        VerificationKind::Sms => "sms",
        VerificationKind::Otp => "otp",
    }
}

fn fetch_captcha_data(pending: &PendingLogin) -> Result<String> {
    let path = AppConfig::data_dir().join(format!(
        "captcha-{}.jpg",
        chrono::Utc::now().timestamp_millis()
    ));
    auth::fetch_captcha(pending, &path)?;
    let bytes = fs::read(&path).context("读取验证码图片")?;
    let _ = fs::remove_file(&path);
    Ok(format!(
        "data:image/jpeg;base64,{}",
        base64::engine::general_purpose::STANDARD.encode(bytes)
    ))
}

fn challenge_value(pending: &PendingLogin) -> Value {
    let kind = pending.challenge.kind.clone();
    let captcha = if kind == VerificationKind::Captcha {
        fetch_captcha_data(pending).ok()
    } else {
        None
    };
    json!({
        "kind": "verification",
        "challenge": {
            "kind": challenge_kind_name(&kind),
            "label": kind.label(),
            "message": pending.challenge.message,
            "placeholder": kind.placeholder(),
        },
        "captcha": captcha,
    })
}

fn apply_login_outcome(st: &mut Bridge, outcome: Result<LoginOutcome>) -> Value {
    match outcome {
        Ok(LoginOutcome::Success(http)) => {
            st.http = Some(http);
            st.pending = None;
            st.pending_haoxue_course = None;
            json!({ "kind": "success" })
        }
        Ok(LoginOutcome::Verification(pending)) => {
            let value = challenge_value(&pending);
            st.pending = Some(pending);
            value
        }
        Ok(LoginOutcome::Failed(message)) => {
            st.pending = None;
            json!({ "kind": "failed", "message": message })
        }
        Err(error) => {
            st.pending = None;
            json!({ "kind": "failed", "message": format!("{error:#}") })
        }
    }
}

fn restore_session(st: &mut Bridge) -> Result<Value> {
    let http = Http::new(st.cookie_path.clone()).context("初始化 Cookie 存储失败：")?;
    if http.cookie_count() > 0 && auth::validate_blackboard(&http) {
        st.http = Some(http);
        return Ok(json!({ "kind": "success", "via": "cookie" }));
    }
    let credentials = Credentials::load();
    if credentials.username.trim().is_empty() || credentials.password.is_empty() {
        return Ok(json!({ "kind": "none" }));
    }
    let outcome = auth::begin_login(
        &credentials.username,
        &credentials.password,
        st.cookie_path.clone(),
    );
    let value = apply_login_outcome(st, outcome);
    if value.get("kind").and_then(|v| v.as_str()) == Some("success") {
        return Ok(json!({ "kind": "success", "via": "password" }));
    }
    Ok(value)
}

fn login(st: &mut Bridge, body: &Value) -> Result<Value> {
    let username = json_string(body, "username").trim().to_string();
    let password = json_string(body, "password");
    if username.is_empty() || password.is_empty() {
        return Ok(json!({ "kind": "failed", "message": "请输入学号和密码" }));
    }
    st.pending_haoxue_course = None;
    let outcome = auth::begin_login(&username, &password, st.cookie_path.clone());
    let value = apply_login_outcome(st, outcome);
    if value.get("kind").and_then(|v| v.as_str()) == Some("success") {
        let _ = Credentials { username, password }.save();
    }
    Ok(value)
}

fn resume_login(st: &mut Bridge, body: &Value) -> Result<Value> {
    let code = json_string(body, "code").trim().to_string();
    if code.is_empty() {
        return Ok(json!({ "kind": "failed", "message": "请输入验证码" }));
    }
    let Some(pending) = st.pending.take() else {
        return Ok(json!({ "kind": "failed", "message": "没有待验证的登录" }));
    };
    let outcome = auth::resume_login(pending, code);
    let value = apply_login_outcome(st, outcome);
    Ok(value)
}

fn refresh_captcha(st: &mut Bridge) -> Result<Value> {
    let Some(pending) = st.pending.clone() else {
        return Err(anyhow!("没有待验证的登录"));
    };
    let data_url = fetch_captcha_data(&pending)?;
    Ok(json!({ "dataUrl": data_url }))
}

fn send_sms_code(st: &mut Bridge) -> Result<Value> {
    let Some(pending) = st.pending.clone() else {
        return Err(anyhow!("没有待验证的登录"));
    };
    let mask = auth::send_sms_code(&pending)?;
    Ok(json!({ "mask": mask }))
}

fn cancel_verification(st: &mut Bridge) -> Result<Value> {
    st.pending = None;
    st.pending_haoxue_course = None;
    Ok(json!({ "ok": true }))
}

fn cookie_login(st: &mut Bridge, body: &Value) -> Result<Value> {
    let header = json_string(body, "cookie");
    if header.trim().is_empty() {
        return Ok(json!({ "kind": "failed", "message": "请粘贴教学网 Cookie" }));
    }
    match auth::login_with_cookie(&header, st.cookie_path.clone()) {
        Ok(http) => {
            st.http = Some(http);
            Ok(json!({ "kind": "success" }))
        }
        Err(error) => Ok(json!({ "kind": "failed", "message": format!("{error:#}") })),
    }
}

fn logout(st: &mut Bridge) -> Result<Value> {
    if let Some(http) = &st.http {
        let _ = http.clear_cookies();
    } else if let Ok(http) = Http::new(st.cookie_path.clone()) {
        let _ = http.clear_cookies();
    }
    Credentials::clear();
    st.http = None;
    st.pending = None;
    st.pending_haoxue_course = None;
    Ok(json!({ "ok": true }))
}

fn require_http(st: &Bridge) -> Result<Http> {
    st.http
        .clone()
        .ok_or_else(|| anyhow!("请先登录教学网"))
}

fn list_courses(st: &mut Bridge) -> Result<Value> {
    let http = require_http(st)?;
    let courses = blackboard::list_courses(&http)?;
    let items: Vec<CourseDto> = courses.iter().map(CourseDto::from).collect();
    Ok(json!({ "courses": items }))
}

fn replay_cache_path(course: &Course) -> PathBuf {
    AppConfig::data_dir()
        .join("replay-cache")
        .join(format!("{}.json", media::sanitize_filename(&course.id)))
}

fn load_replay_cache(course: &Course) -> Vec<Replay> {
    let path = replay_cache_path(course);
    fs::read_to_string(&path)
        .ok()
        .and_then(|text| serde_json::from_str::<Vec<Replay>>(&text).ok())
        .map(|mut replays| {
            blackboard::sort_replays(&mut replays);
            replays
        })
        .unwrap_or_default()
}

fn save_replay_cache(course: &Course, replays: &[Replay]) {
    let path = replay_cache_path(course);
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    let Ok(data) = serde_json::to_vec_pretty(replays) else {
        return;
    };
    let temporary = path.with_extension("json.tmp");
    if fs::write(&temporary, data).is_ok() {
        let _ = media::replace_file(&temporary, &path);
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let _ = fs::set_permissions(&path, fs::Permissions::from_mode(0o600));
        }
    }
}

fn merge_replays(cached: Vec<Replay>, fresh: Vec<Replay>) -> Vec<Replay> {
    let mut by_identity: HashMap<String, Replay> = cached
        .into_iter()
        .map(|replay| (replay.identity(), replay))
        .collect();
    let mut merged = Vec::with_capacity(fresh.len());
    for mut replay in fresh {
        if let Some(old) = by_identity.remove(&replay.identity()) {
            if replay.media.is_empty() {
                replay.media = old.media;
            }
            if replay.guid.is_empty() {
                replay.guid = old.guid;
            }
            if replay.record_time.is_empty() {
                replay.record_time = old.record_time;
            }
        }
        merged.push(replay);
    }
    blackboard::sort_replays(&mut merged);
    merged
}

fn replay_value(st: &Bridge, replay: &Replay) -> Value {
    let mut value = serde_json::to_value(replay).unwrap_or_else(|_| json!({}));
    let output_dir = st.replay_output_dir(replay);
    let downloaded =
        media::find_downloaded(&output_dir, &replay.sub_title, &replay.lecturer).is_some();
    let has_cache = media::find_in_progress(&output_dir, &replay.sub_title, &replay.lecturer);
    let in_progress = st.active.contains(&replay.identity());
    if let Some(object) = value.as_object_mut() {
        object.insert("downloaded".into(), json!(downloaded));
        object.insert("inProgress".into(), json!(in_progress));
        object.insert("hasCache".into(), json!(has_cache));
    }
    value
}

fn replays_value(st: &Bridge, replays: &[Replay]) -> Vec<Value> {
    replays.iter().map(|replay| replay_value(st, replay)).collect()
}

fn list_replays(st: &mut Bridge, body: &Value) -> Result<Value> {
    let course: CourseDto = serde_json::from_value(
        body.get("course")
            .cloned()
            .ok_or_else(|| anyhow!("缺少 course 参数"))?,
    )?;
    let course = course.to_course();
    let cached = load_replay_cache(&course);
    let http = require_http(st)?;

    let fresh = match blackboard::list_replays(&http, &course) {
        Ok(fresh) if fresh.is_empty() => None,
        Ok(fresh) => Some(fresh),
        Err(error) => {
            if cached.is_empty() {
                return Err(anyhow!("{error:#}"));
            }
            return Ok(json!({
                "replays": replays_value(st, &cached),
                "source": "cache",
                "warning": format!("刷新失败，显示本地缓存：{error:#}"),
            }));
        }
    };

    if let Some(fresh) = fresh {
        let merged = merge_replays(cached, fresh);
        save_replay_cache(&course, &merged);
        let with_media = merged.iter().filter(|replay| !replay.media.is_empty()).count();
        return Ok(json!({
            "replays": replays_value(st, &merged),
            "source": "blackboard",
            "status": format!("回放 {} 条，其中 {} 条已解析到媒体地址", merged.len(), with_media),
        }));
    }

    // Blackboard returned no replays: fall back to Haoxue.
    let replays = haoxue_replays(st, &course, cached)?;
    Ok(replays)
}

fn haoxue_replays(st: &mut Bridge, course: &Course, cached: Vec<Replay>) -> Result<Value> {
    let http = require_http(st)?;
    if crate::haoxue::session_valid(&http) {
        crate::haoxue::normalize_cookies(&http);
        match crate::haoxue::list_replays(&http, course) {
            Ok(fresh) => {
                let merged = merge_replays(cached.clone(), fresh);
                save_replay_cache(course, &merged);
                return Ok(json!({
                    "replays": replays_value(st, &merged),
                    "source": "haoxue",
                    "status": if merged.is_empty() { "教学网和好学都没有解析到回放".to_string() } else { format!("好学回放 {} 条", merged.len()) },
                }));
            }
            Err(error) => {
                if cached.is_empty() {
                    return Err(anyhow!("好学查询失败：{error:#}"));
                }
                return Ok(json!({
                    "replays": replays_value(st, &cached),
                    "source": "cache",
                    "warning": format!("好学查询失败，保留本地缓存：{error:#}"),
                }));
            }
        }
    }

    let credentials = Credentials::load();
    if credentials.username.trim().is_empty() || credentials.password.is_empty() {
        return Ok(json!({
            "replays": replays_value(st, &cached),
            "source": "empty",
            "status": "教学网没有解析到回放；需要保存账号密码才能查询好学",
        }));
    }
    let outcome = auth::begin_haoxue_login(
        credentials.username.trim(),
        &credentials.password,
        AppConfig::cookie_path(),
    );
    match outcome {
        Ok(LoginOutcome::Success(haoxue_http)) => {
            crate::haoxue::normalize_cookies(&haoxue_http);
            let fresh = crate::haoxue::list_replays(&haoxue_http, course)?;
            st.http = Some(haoxue_http);
            let merged = merge_replays(cached.clone(), fresh);
            save_replay_cache(course, &merged);
            Ok(json!({
                "replays": replays_value(st, &merged),
                "source": "haoxue",
                "status": if merged.is_empty() { "教学网和好学都没有解析到回放".to_string() } else { format!("好学回放 {} 条", merged.len()) },
            }))
        }
        Ok(LoginOutcome::Verification(pending)) => {
            let verification = challenge_value(&pending);
            st.pending = Some(pending);
            st.pending_haoxue_course = Some(course.clone());
            Ok(json!({
                "replays": replays_value(st, &cached),
                "source": "haoxue-login",
                "verification": verification,
                "status": "好学登录需要二次验证",
            }))
        }
        Ok(LoginOutcome::Failed(message)) => Ok(json!({
            "replays": replays_value(st, &cached),
            "source": "empty",
            "warning": message,
        })),
        Err(error) => Ok(json!({
            "replays": replays_value(st, &cached),
            "source": "empty",
            "warning": format!("好学查询失败：{error:#}"),
        })),
    }
}

fn toggle_star(st: &mut Bridge, body: &Value) -> Result<Value> {
    let key = json_string(body, "key");
    let name = json_string(body, "name");
    if key.is_empty() && name.trim().is_empty() {
        return Err(anyhow!("缺少课程标识"));
    }
    let mut starred: HashSet<String> = st.config.starred_courses.iter().cloned().collect();
    let was_starred = starred.contains(&key) || starred.contains(name.trim());
    let want = body
        .get("starred")
        .and_then(|value| value.as_bool())
        .unwrap_or(!was_starred);
    starred.remove(&key);
    starred.remove(name.trim());
    if want && !key.is_empty() {
        starred.insert(key.clone());
    }
    let now_starred = starred.contains(&key) || starred.contains(name.trim());
    let mut list: Vec<String> = starred.into_iter().collect();
    list.sort();
    st.config.starred_courses = list;
    st.config.save().context("保存收藏失败")?;
    Ok(json!({
        "starred": now_starred,
        "starredCourses": st.config.starred_courses,
    }))
}

fn replay_from_share(share: &Share, label: &str) -> Replay {
    let kind = media::classify_media_url(&share.m3u8_url).to_string();
    let candidate = MediaCandidate {
        url: share.m3u8_url.clone(),
        kind,
        label: label.to_string(),
        quality: media::score_vod_url(&share.m3u8_url),
        guid: share.guid.clone(),
    };
    Replay {
        course_id: share.course_id.clone(),
        course_name: share.course_name.clone(),
        replay_id: share.guid.clone(),
        sub_title: share.replay_title.clone(),
        lecturer: share.teacher.clone(),
        record_time: if share.record_time.is_empty() {
            share.record_date.clone()
        } else {
            share.record_time.clone()
        },
        page_url: String::new(),
        media: vec![candidate],
        guid: share.guid.clone(),
        ..Default::default()
    }
}

struct FavoriteGroupData {
    key: String,
    course_name: String,
    term: String,
    teacher: String,
    replays: Vec<Replay>,
}

fn fetch_favorite_groups(backend: &str, starred_list: &[String]) -> Result<Vec<FavoriteGroupData>> {
    let starred: HashSet<String> = starred_list.iter().cloned().collect();
    if starred.is_empty() {
        return Ok(Vec::new());
    }
    let client = ShareClient::new(backend)?;
    let mut shares: Vec<Share> = Vec::new();
    let mut seen: HashSet<String> = HashSet::new();
    for entry in starred_list {
        let fetched = if let Some(course_id) = entry.strip_prefix("id:") {
            let id = course_id.trim();
            if id.is_empty() {
                continue;
            }
            client.list_course_shares(id, "")?
        } else {
            let name = entry.strip_prefix("name:").unwrap_or(entry).trim();
            if name.is_empty() {
                continue;
            }
            let mut matched = Vec::new();
            let mut offset = 0usize;
            for _ in 0..100 {
                let (page, total) = client.list_page(name, 500, offset)?;
                let count = page.len();
                for share in page {
                    if share.course_name.trim() == name {
                        matched.push(share);
                    }
                }
                if count < 500 || offset + count >= total {
                    break;
                }
                offset += count;
            }
            matched
        };
        for share in fetched {
            let identity = if !share.id.is_empty() {
                share.id.clone()
            } else if !share.guid.is_empty() {
                share.guid.clone()
            } else {
                share.m3u8_url.clone()
            };
            if seen.insert(identity) {
                shares.push(share);
            }
        }
    }
    let mut groups: BTreeMap<String, FavoriteGroupData> = BTreeMap::new();
    for share in shares {
        let course_key = share.course_key();
        let name = share.course_name.trim().to_string();
        let matched = if starred.contains(&course_key) {
            course_key
        } else if starred.contains(&name) {
            name
        } else {
            continue;
        };
        let replay = replay_from_share(&share, "share");
        let entry = groups.entry(matched.clone()).or_insert_with(|| FavoriteGroupData {
            key: matched.clone(),
            course_name: share.course_name.clone(),
            term: share.term.clone(),
            teacher: share.teacher.clone(),
            replays: Vec::new(),
        });
        if entry.term.is_empty() && !share.term.is_empty() {
            entry.term = share.term.clone();
        }
        if entry.teacher.is_empty() && !share.teacher.is_empty() {
            entry.teacher = share.teacher.clone();
        }
        entry.replays.push(replay);
    }
    Ok(groups.into_values().collect())
}

fn favorite_groups_value(st: &mut Bridge, groups: Vec<FavoriteGroupData>) -> Value {
    let starred: HashSet<String> = st.config.starred_courses.iter().cloned().collect();
    let items: Vec<Value> = groups
        .into_iter()
        .filter(|group| starred.contains(&group.key) || starred.contains(group.course_name.trim()))
        .map(|mut group| {
            blackboard::sort_replays(&mut group.replays);
            json!({
                "key": group.key,
                "courseName": group.course_name,
                "term": group.term,
                "teacher": group.teacher,
                "replays": replays_value(st, &group.replays),
            })
        })
        .collect();
    json!({ "groups": items })
}

fn favorite_replays(st: &mut Bridge) -> Result<Value> {
    let groups = fetch_favorite_groups(&st.config.backend_url, &st.config.starred_courses)?;
    Ok(favorite_groups_value(st, groups))
}

fn share_course(st: &mut Bridge, body: &Value) -> Result<Value> {
    let http = require_http(st)?;
    let course: CourseDto = serde_json::from_value(
        body.get("course")
            .cloned()
            .ok_or_else(|| anyhow!("请先选择课程"))?,
    )?;
    let course = course.to_course();
    let replays: Vec<Replay> = serde_json::from_value(
        body.get("replays")
            .cloned()
            .unwrap_or_else(|| json!([])),
    )
    .context("解析回放列表失败")?;
    if replays.is_empty() {
        return Ok(json!({ "published": 0, "errors": [], "status": "当前课程没有可发布的回放" }));
    }
    let uploader = {
        let name = Credentials::load().username.trim().to_string();
        if name.is_empty() { "anonymous".to_string() } else { name }
    };
    let backend = st.config.backend_url.clone();
    let client = ShareClient::new(&backend)?;
    let mut published = 0usize;
    let mut errors = Vec::new();
    for mut replay in replays {
        if replay.media.is_empty() {
            if let Err(error) = blackboard::resolve_media(&http, &mut replay) {
                errors.push(format!("{}: {error:#}", replay.sub_title));
                continue;
            }
        }
        let Some(share) = Share::from_replay(&course, &replay, &uploader) else {
            errors.push(format!("{}: 没有可分享的媒体地址", replay.sub_title));
            continue;
        };
        match client.publish(&share) {
            Ok(_) => published += 1,
            Err(error) => errors.push(format!("{}: {error:#}", replay.sub_title)),
        }
    }
    let status = if published > 0 {
        if errors.is_empty() {
            format!("已发布 {published} 条回放到广场")
        } else {
            format!("已发布 {published} 条回放，{} 条失败", errors.len())
        }
    } else {
        "发布失败".to_string()
    };
    Ok(json!({ "published": published, "errors": errors, "status": status }))
}

fn refresh_plaza(st: &mut Bridge, body: &Value) -> Result<Value> {
    let query = json_string(body, "query");
    let term = json_string(body, "term");
    let college = json_string(body, "college");
    let schedule_type = json_string(body, "scheduleType");
    let limit = body
        .get("limit")
        .and_then(|v| v.as_u64())
        .map(|v| v as usize)
        .unwrap_or(PLAZA_PAGE_SIZE);
    let backend = st.config.backend_url.clone();
    let client = ShareClient::new(&backend).context("连接共享后端失败")?;
    let facets: CourseFacets = client.course_facets().unwrap_or_default();
    let (courses, total) = client.list_courses_page(
        &query,
        &term,
        &college,
        &schedule_type,
        limit,
        0,
    )?;
    Ok(json!({
        "facets": facets,
        "courses": courses,
        "total": total,
        "hasMore": courses.len() < total,
    }))
}

fn load_more_plaza(st: &mut Bridge, body: &Value) -> Result<Value> {
    let query = json_string(body, "query");
    let term = json_string(body, "term");
    let college = json_string(body, "college");
    let schedule_type = json_string(body, "scheduleType");
    let limit = body
        .get("limit")
        .and_then(|v| v.as_u64())
        .map(|v| v as usize)
        .unwrap_or(PLAZA_PAGE_SIZE);
    let offset = body
        .get("offset")
        .and_then(|v| v.as_u64())
        .map(|v| v as usize)
        .unwrap_or(0);
    let backend = st.config.backend_url.clone();
    let client = ShareClient::new(&backend)?;
    let (courses, total) = client.list_courses_page(
        &query,
        &term,
        &college,
        &schedule_type,
        limit,
        offset,
    )?;
    Ok(json!({
        "courses": courses,
        "total": total,
    }))
}

fn plaza_detail(st: &mut Bridge, body: &Value) -> Result<Value> {
    let course_id = json_string(body, "courseId");
    let course_name = json_string(body, "courseName");
    let backend = st.config.backend_url.clone();
    let client = ShareClient::new(&backend)?;
    let mut shares = client.list_course_shares(&course_id, &course_name)?;
    shares.sort_by(|a, b| {
        let time = |share: &Share| {
            let raw = if share.record_time.is_empty() {
                share.record_date.as_str()
            } else {
                share.record_time.as_str()
            };
            blackboard::sortable_time(raw)
        };
        time(b)
            .cmp(&time(a))
            .then_with(|| b.replay_title.cmp(&a.replay_title))
    });
    let items: Vec<Value> = shares
        .iter()
        .map(|share| {
            let mut value = serde_json::to_value(share).unwrap_or_else(|_| json!({}));
            if let Some(object) = value.as_object_mut() {
                let replay = replay_from_share(share, "plaza");
                let output_dir = st.replay_output_dir(&replay);
                let downloaded = media::find_downloaded(
                    &output_dir,
                    &replay.sub_title,
                    &replay.lecturer,
                )
                .is_some();
                let in_progress = st.active.contains(&replay.identity());
                object.insert("downloaded".into(), json!(downloaded));
                object.insert("inProgress".into(), json!(in_progress));
            }
            value
        })
        .collect();
    Ok(json!({ "shares": items }))
}

fn mark_download(st: &mut Bridge, body: &Value) -> Result<Value> {
    let id = json_string(body, "id");
    let backend = st.config.backend_url.clone();
    if !id.is_empty() {
        if let Ok(client) = ShareClient::new(&backend) {
            let _ = client.mark_download(&id);
        }
    }
    Ok(json!({ "ok": true }))
}

fn enqueue_replays(st: &mut Bridge, replays: Vec<Replay>) -> Result<Value> {
    let http = require_http(st)?;
    let output = st.config.download_path();
    let ffmpeg = crate::ffmpeg::resolve(&st.config.ffmpeg);
    let mut tasks = Vec::new();
    let mut skipped = 0usize;
    for replay in replays {
        let id = replay.identity();
        let output_dir = st.replay_output_dir(&replay);
        if media::find_downloaded(&output_dir, &replay.sub_title, &replay.lecturer).is_some() {
            skipped += 1;
            continue;
        }
        if st.active.contains(&id) {
            skipped += 1;
            continue;
        }
        st.attempt += 1;
        let attempt = st.attempt;
        let control = DownloadControl::new();
        let title = replay.display_title();
        let replay_json = replay_value(st, &replay);
        st.active.insert(id.clone());
        st.controls.insert(id.clone(), control.clone());
        st.scheduler.enqueue(
            http.clone(),
            replay,
            output.clone(),
            ffmpeg.clone(),
            attempt,
            control,
        );
        tasks.push(json!({
            "id": id,
            "title": title,
            "attempt": attempt,
            "replay": replay_json,
        }));
    }
    Ok(json!({ "tasks": tasks, "skipped": skipped }))
}

fn enqueue_downloads(st: &mut Bridge, body: &Value) -> Result<Value> {
    let replays: Vec<Replay> = serde_json::from_value(
        body.get("replays")
            .cloned()
            .unwrap_or_else(|| json!([])),
    )
    .context("解析回放列表失败")?;
    enqueue_replays(st, replays)
}

fn enqueue_shares(st: &mut Bridge, body: &Value) -> Result<Value> {
    let shares: Vec<Share> = serde_json::from_value(
        body.get("shares")
            .cloned()
            .unwrap_or_else(|| json!([])),
    )
    .context("解析分享列表失败")?;
    let backend = st.config.backend_url.clone();
    let ids: Vec<String> = shares
        .iter()
        .filter(|share| !share.id.is_empty())
        .map(|share| share.id.clone())
        .collect();
    if !ids.is_empty() {
        std::thread::spawn(move || {
            if let Ok(client) = ShareClient::new(&backend) {
                for id in ids {
                    let _ = client.mark_download(&id);
                }
            }
        });
    }
    let replays: Vec<Replay> = shares
        .iter()
        .filter(|share| !share.m3u8_url.is_empty())
        .map(|share| replay_from_share(share, "广场"))
        .collect();
    enqueue_replays(st, replays)
}

fn event_value(event: DownloadEvent) -> Value {
    match event {
        DownloadEvent::Progress {
            attempt,
            id,
            title,
            downloaded,
            total,
            detail,
            merging,
        } => json!({
            "type": "progress",
            "attempt": attempt,
            "id": id,
            "title": title,
            "downloaded": downloaded,
            "total": total,
            "detail": detail,
            "merging": merging,
        }),
        DownloadEvent::Done {
            attempt,
            id,
            title,
            path,
            skipped,
        } => json!({
            "type": "done",
            "attempt": attempt,
            "id": id,
            "title": title,
            "path": path.to_string_lossy(),
            "skipped": skipped,
        }),
        DownloadEvent::Failed {
            attempt,
            id,
            title,
            error,
        } => json!({
            "type": "failed",
            "attempt": attempt,
            "id": id,
            "title": title,
            "error": error,
        }),
        DownloadEvent::Stopped { attempt, id, title } => json!({
            "type": "stopped",
            "attempt": attempt,
            "id": id,
            "title": title,
        }),
        DownloadEvent::Paused { attempt, id, title } => json!({
            "type": "paused",
            "attempt": attempt,
            "id": id,
            "title": title,
        }),
    }
}

fn poll_downloads(st: &mut Bridge) -> Result<Value> {
    let mut events = Vec::new();
    loop {
        match st.rx.try_recv() {
            Ok(event) => {
                let finished = matches!(
                    event,
                    DownloadEvent::Done { .. }
                        | DownloadEvent::Failed { .. }
                        | DownloadEvent::Stopped { .. }
                        | DownloadEvent::Paused { .. }
                );
                let id = match &event {
                    DownloadEvent::Progress { id, .. }
                    | DownloadEvent::Done { id, .. }
                    | DownloadEvent::Failed { id, .. }
                    | DownloadEvent::Stopped { id, .. }
                    | DownloadEvent::Paused { id, .. } => id.clone(),
                };
                if finished {
                    st.active.remove(&id);
                    st.controls.remove(&id);
                }
                events.push(event_value(event));
            }
            Err(TryRecvError::Empty) => break,
            Err(TryRecvError::Disconnected) => break,
        }
    }
    Ok(Value::Array(events))
}

fn pause_download(st: &mut Bridge, body: &Value) -> Result<Value> {
    let id = json_string(body, "id");
    if let Some(control) = st.controls.get(&id) {
        control.pause();
        return Ok(json!({ "ok": true }));
    }
    Err(anyhow!("下载任务不存在或已结束"))
}

fn stop_download(st: &mut Bridge, body: &Value) -> Result<Value> {
    let id = json_string(body, "id");
    if let Some(control) = st.controls.get(&id) {
        control.stop();
        return Ok(json!({ "ok": true }));
    }
    st.active.remove(&id);
    Ok(json!({ "ok": true }))
}

fn directory_size(path: &Path) -> u64 {
    let Ok(entries) = fs::read_dir(path) else {
        return 0;
    };
    let mut total = 0u64;
    for entry in entries.flatten() {
        let path = entry.path();
        let Ok(meta) = fs::symlink_metadata(&path) else {
            continue;
        };
        if meta.is_dir() {
            total += directory_size(&path);
        } else if meta.is_file() {
            total += meta.len();
        }
    }
    total
}

fn download_library(st: &Bridge) -> Result<Value> {
    let root = st.config.download_path();
    let mut courses = Vec::new();
    let mut total_size = 0u64;
    let Ok(entries) = fs::read_dir(&root) else {
        return Ok(json!({
            "root": root.to_string_lossy(),
            "totalSize": 0,
            "courses": [],
        }));
    };
    for entry in entries.flatten() {
        let course_dir = entry.path();
        if !course_dir.is_dir() {
            continue;
        }
        let replay_dir = course_dir.join("_录播回放");
        if !replay_dir.is_dir() {
            continue;
        }
        let Ok(items) = fs::read_dir(&replay_dir) else {
            continue;
        };
        let mut groups: BTreeMap<String, (bool, Vec<String>, u64)> = BTreeMap::new();
        for item in items.flatten() {
            let path = item.path();
            let name = item.file_name().to_string_lossy().to_string();
            let (base, complete, size) = if path.is_dir() {
                let Some(stripped) = name.strip_suffix(".segments") else {
                    continue;
                };
                let base = Path::new(stripped)
                    .file_stem()
                    .and_then(|value| value.to_str())
                    .unwrap_or(stripped)
                    .to_string();
                (base, false, directory_size(&path))
            } else if path.is_file() {
                let Some(stem) = path.file_stem().and_then(|value| value.to_str()) else {
                    continue;
                };
                if let Some(index) = stem.find(".part") {
                    let size = path.metadata().map(|meta| meta.len()).unwrap_or(0);
                    (stem[..index].to_string(), false, size)
                } else {
                    let extension = path
                        .extension()
                        .and_then(|value| value.to_str())
                        .unwrap_or("")
                        .to_ascii_lowercase();
                    if !["mp4", "mkv", "m4v", "mov", "flv", "webm", "ts"]
                        .contains(&extension.as_str())
                    {
                        continue;
                    }
                    let size = path.metadata().map(|meta| meta.len()).unwrap_or(0);
                    (stem.to_string(), true, size)
                }
            } else {
                continue;
            };
            if base.is_empty() {
                continue;
            }
            let slot = groups
                .entry(base)
                .or_insert_with(|| (false, Vec::new(), 0u64));
            if complete {
                slot.0 = true;
            }
            slot.1.push(path.to_string_lossy().to_string());
            slot.2 += size;
        }
        if groups.is_empty() {
            continue;
        }
        let mut replays: Vec<Value> = groups
            .into_iter()
            .map(|(title, (complete, paths, size))| {
                json!({
                    "title": title,
                    "status": if complete { "completed" } else { "incomplete" },
                    "size": size,
                    "paths": paths,
                })
            })
            .collect();
        replays.reverse();
        let course_size: u64 = replays
            .iter()
            .filter_map(|value| value.get("size").and_then(|size| size.as_u64()))
            .sum();
        total_size += course_size;
        courses.push(json!({
            "name": course_dir
                .file_name()
                .and_then(|name| name.to_str())
                .unwrap_or("未命名课程"),
            "size": course_size,
            "replays": replays,
        }));
    }
    courses.sort_by(|left, right| {
        let left = left.get("name").and_then(|v| v.as_str()).unwrap_or("");
        let right = right.get("name").and_then(|v| v.as_str()).unwrap_or("");
        left.cmp(right)
    });
    Ok(json!({
        "root": root.to_string_lossy(),
        "totalSize": total_size,
        "courses": courses,
    }))
}

fn remove_download(st: &Bridge, body: &Value) -> Result<Value> {
    let values = body
        .get("paths")
        .and_then(|value| value.as_array())
        .cloned()
        .unwrap_or_default();
    if values.is_empty() {
        return Err(anyhow!("缺少要删除的路径"));
    }
    let root = fs::canonicalize(st.config.download_path()).context("打开下载目录失败")?;
    let mut removed = 0usize;
    for value in values {
        let raw = value.as_str().unwrap_or("");
        if raw.is_empty() {
            continue;
        }
        let path = PathBuf::from(raw);
        let meta = match fs::symlink_metadata(&path) {
            Ok(meta) => meta,
            Err(_) => continue,
        };
        let canonical =
            fs::canonicalize(&path).with_context(|| format!("读取路径 {}", path.display()))?;
        let inside = canonical.starts_with(&root)
            && canonical != root
            && canonical
                .components()
                .any(|part| part.as_os_str() == "_录播回放");
        if !inside {
            return Err(anyhow!("拒绝删除下载目录以外的路径"));
        }
        if meta.is_dir() {
            fs::remove_dir_all(&canonical)
                .with_context(|| format!("删除 {}", canonical.display()))?;
        } else {
            fs::remove_file(&canonical)
                .with_context(|| format!("删除 {}", canonical.display()))?;
        }
        removed += 1;
        if let Some(replay_dir) = canonical.parent() {
            if replay_dir.file_name().and_then(|name| name.to_str()) == Some("_录播回放") {
                let empty = fs::read_dir(replay_dir)
                    .map(|mut entries| entries.next().is_none())
                    .unwrap_or(false);
                if empty {
                    let _ = fs::remove_dir(replay_dir);
                    if let Some(course_dir) = replay_dir.parent() {
                        let empty_course = fs::read_dir(course_dir)
                            .map(|mut entries| entries.next().is_none())
                            .unwrap_or(false);
                        if empty_course {
                            let _ = fs::remove_dir(course_dir);
                        }
                    }
                }
            }
        }
    }
    Ok(json!({ "removed": removed }))
}

fn preview_replay(st: &mut Bridge, body: &Value) -> Result<Value> {
    let http = require_http(st)?;
    let mut replay: Replay = serde_json::from_value(
        body.get("replay")
            .cloned()
            .ok_or_else(|| anyhow!("缺少 replay 参数"))?,
    )
    .context("解析回放失败")?;
    if replay.media.is_empty() {
        blackboard::resolve_media(&http, &mut replay)?;
    }
    let Some(candidate) = replay.media.first() else {
        return Err(anyhow!("该回放没有可用媒体地址"));
    };
    let url = candidate.url.clone();
    let title = replay.display_title();
    let opened = crate::preview::open(http, title, url)?;
    Ok(json!({ "url": opened.page_url, "streamUrl": opened.stream_url }))
}

fn preview_share(st: &mut Bridge, body: &Value) -> Result<Value> {
    let url = json_string(body, "url");
    if url.is_empty() {
        return Err(anyhow!("这条分享没有媒体地址"));
    }
    let title = json_string(body, "title");
    let http = match &st.http {
        Some(http) => http.clone(),
        None => Http::new(st.cookie_path.clone())?,
    };
    let opened = crate::preview::open(http, title, url)?;
    Ok(json!({ "url": opened.page_url, "streamUrl": opened.stream_url }))
}

fn check_update(_st: &mut Bridge) -> Result<Value> {
    match crate::update::check(APP_VERSION)? {
        Some(info) => Ok(json!({ "update": info, "current": APP_VERSION })),
        None => Ok(json!({ "update": null, "current": APP_VERSION })),
    }
}
