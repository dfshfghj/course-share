import {
  appInfo,
  openUrl,
  platform,
  setColorScheme,
  signal,
  Storage,
} from "nsh";
import {
  checkForUpdate as checkNshUpdate,
  downloadUpdate,
  installAndRestart,
} from "nsh/updater";
import {
  basename,
  errorMessage,
  replayIdentity,
  rpc,
  setMockMode,
  type AppConfig,
  type BootInfo,
  type Course,
  type CourseFacets,
  type CourseGroup,
  type DownloadEvent,
  type EnqueuedTask,
  type EnqueueResult,
  type FavoriteGroup,
  type FfmpegInfo,
  type LoginResult,
  type PlazaMoreResponse,
  type PlazaResponse,
  type Replay,
  type ReplaysResponse,
  type Share,
  type UpdateInfo,
} from "./api";

export type Tab = "courses" | "plaza" | "downloads" | "settings";
export type CoursesSection = "courses" | "favorites";
export type ThemeMode = "auto" | "light" | "dark";
export type ToastKind = "info" | "success" | "error";
export type TaskState =
  | "queued"
  | "downloading"
  | "paused"
  | "merging"
  | "done"
  | "skipped"
  | "failed";

export interface DownloadTask {
  id: string;
  title: string;
  attempt: number;
  state: TaskState;
  downloaded: number;
  total: number;
  detail: string;
  replay: Replay;
}

export interface ToastMessage {
  text: string;
  kind: ToastKind;
}

export interface PlayerState {
  key: string;
  title: string;
  streamUrl: string;
  pageUrl: string;
}

const emptyConfig: AppConfig = {
  backend_url: "http://10.129.241.188:18080",
  download_dir: "",
  ffmpeg: "",
  theme: "auto",
  auto_update: true,
  starred_courses: [],
};

export const booting = signal(true);
export const bootError = signal<string | null>(null);
export const version = signal("0.4.0");
export const config = signal<AppConfig>(emptyConfig);
export const ffmpegInfo = signal<FfmpegInfo>({ path: "", source: "", exists: false });
export const savedUsername = signal("");
export const hasCookies = signal(false);
export const signedIn = signal(false);
export const authBusy = signal(false);
export const authError = signal<string | null>(null);
export const challenge = signal<LoginResult | null>(null);
export const pendingHaoxue = signal(false);
export const statusText = signal("请登录教学网");
export const toast = signal<ToastMessage | null>(null);
export const player = signal<PlayerState | null>(null);
export const themeMode = signal<ThemeMode>("auto");
export const updateInfo = signal<UpdateInfo | null>(null);
export const updateDismissed = signal(false);
export const updateBusy = signal(false);
export const updatePhase = signal<"idle" | "downloading" | "installing">("idle");
export const updateProgress = signal<{ received: number; total: number | null } | null>(null);

let toastTimer: ReturnType<typeof setTimeout> | null = null;
let updateTimer: ReturnType<typeof setTimeout> | null = null;

export function showToast(text: string, kind: ToastKind = "info") {
  toast.set({ text, kind });
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (toast()?.text === text) toast.set(null);
  }, 4200);
}

export function applyTheme(mode: ThemeMode) {
  setColorScheme(mode === "auto" ? "system" : mode);
}

// ── Navigation ────────────────────────────────────────────────────────────
export interface NavState {
  tab: Tab;
  courseKey: string | null;
  plazaKey: string | null;
}

export const tab = signal<Tab>("courses");
export const selectedCourse = signal<Course | null>(null);
export const coursesCollapsed = signal(false);
export const favoritesCollapsed = signal(true);
export const collapsedTerms = signal<string[]>([]);
export const navHistory = signal<NavState[]>([]);
export const navIndex = signal(-1);

export function canGoBack(): boolean {
  return navIndex() > 0;
}

export function canGoForward(): boolean {
  return navIndex() >= 0 && navIndex() + 1 < navHistory().length;
}

function currentNav(): NavState {
  return {
    tab: tab(),
    courseKey: selectedCourse()?.key ?? null,
    plazaKey: plazaSelected()?.key ?? null,
  };
}

function sameNav(a: NavState, b: NavState): boolean {
  return a.tab === b.tab && a.courseKey === b.courseKey && a.plazaKey === b.plazaKey;
}

function navigateTo(next: NavState) {
  const current = currentNav();
  if (sameNav(next, current)) return;
  let history = navHistory();
  let index = navIndex();
  if (history.length === 0) {
    history = [current];
    index = 0;
  }
  history = [...history.slice(0, index + 1), next];
  navHistory.set(history);
  navIndex.set(history.length - 1);
  applyNav(next);
}

function applyNav(state: NavState) {
  tab.set(state.tab);
  if (state.tab === "courses") {
    const course = state.courseKey
      ? courses().find((item) => item.key === state.courseKey) ?? null
      : null;
    if (!course) {
      selectedCourse.set(null);
      replays.set([]);
      return;
    }
    if (selectedCourse()?.key === course.key && replays().length > 0) {
      selectedCourse.set(course);
      return;
    }
    void showCourse(course);
    return;
  }
  if (state.tab === "plaza") {
    if (state.plazaKey !== null) {
      const group = resolvePlazaGroup(state.plazaKey);
      if (!group) {
        clearPlazaSelection();
        return;
      }
      if (plazaSelected()?.key === group.key && (plazaShares().length > 0 || plazaDetailLoading())) {
        return;
      }
      void showPlazaCourse(group);
      return;
    }
    clearPlazaSelection();
    if (plazaCourses().length === 0 && !plazaLoading()) void refreshPlaza();
  }
}

export function goBack() {
  if (!canGoBack()) return;
  const index = navIndex() - 1;
  navIndex.set(index);
  applyNav(navHistory()[index]);
}

export function goForward() {
  if (!canGoForward()) return;
  const index = navIndex() + 1;
  navIndex.set(index);
  applyNav(navHistory()[index]);
}

export function switchTab(value: Tab) {
  navigateTo({ ...currentNav(), tab: value });
}

export function backToCoursesList() {
  navigateTo({ tab: "courses", courseKey: null, plazaKey: null });
}

// ── Courses ───────────────────────────────────────────────────────────────
export const courses = signal<Course[]>([]);
export const coursesLoading = signal(false);
export const replays = signal<Replay[]>([]);
export const replaysLoading = signal(false);
export const replaysLoadingLabel = signal("正在加载回放…");
export const starredCourses = signal<string[]>([]);
export interface StarredCourseMeta {
  name: string;
  term: string;
  teacher: string;
}
export const starredMeta = signal<Record<string, StarredCourseMeta>>({});
export const favoriteGroups = signal<FavoriteGroup[]>([]);
export const favoritesLoading = signal(false);

// ── Plaza ─────────────────────────────────────────────────────────────────
const emptyFacets: CourseFacets = { terms: [], colleges: [], schedule_types: [] };
export const plazaFacets = signal<CourseFacets>(emptyFacets);
export const plazaCourses = signal<CourseGroup[]>([]);
export const plazaTotal = signal(0);
export const plazaHasMore = signal(false);
export const plazaLoading = signal(false);
export const plazaLoadingMore = signal(false);
export const plazaQueryInput = signal("");
export const plazaAppliedQuery = signal("");
export const plazaTerm = signal("");
export const plazaCollege = signal("");
export const plazaSchedule = signal("");
export type PlazaViewMode = "cards" | "table";
export const plazaViewMode = signal<PlazaViewMode>("cards");
export const plazaSelected = signal<CourseGroup | null>(null);
export const plazaShares = signal<Share[]>([]);
export const plazaDetailLoading = signal(false);
export const plazaDetailLoadingLabel = signal("正在加载回放…");

// ── Downloads ─────────────────────────────────────────────────────────────
export const downloadTasks = signal<DownloadTask[]>([]);
export const downloadFooterOpen = signal(true);

export function toggleDownloadFooter() {
  downloadFooterOpen.update((open) => !open);
}

const DOWNLOAD_TASKS_KEY = "downloads:tasks";
let tasksRestored = false;
let persistTimer: ReturnType<typeof setTimeout> | null = null;

function persistableTasks(): DownloadTask[] {
  return downloadTasks().filter((task) => task.state !== "done" && task.state !== "skipped");
}

function schedulePersistTasks() {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    const tasks = persistableTasks();
    if (tasks.length === 0) {
      void Storage.removeItem(DOWNLOAD_TASKS_KEY).catch(() => {});
    } else {
      void Storage.setItem(DOWNLOAD_TASKS_KEY, JSON.stringify(tasks)).catch(() => {});
    }
  }, 800);
}

export async function restoreDownloadTasks() {
  if (tasksRestored) return;
  tasksRestored = true;
  let raw: string | null = null;
  try {
    raw = await Storage.getItem(DOWNLOAD_TASKS_KEY);
  } catch {
    return;
  }
  if (!raw) return;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return;
  }
  if (!Array.isArray(parsed)) return;
  const restored: DownloadTask[] = [];
  const resume: Replay[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const task = item as Partial<DownloadTask>;
    const replay = task.replay as Replay | undefined;
    if (typeof task.id !== "string" || !replay || typeof replay !== "object") continue;
    const active =
      task.state === "queued" || task.state === "downloading" || task.state === "merging";
    const state: TaskState = task.state === "failed" ? "failed" : "paused";
    const detail =
      state === "failed"
        ? typeof task.detail === "string" && task.detail
          ? task.detail
          : "下载失败"
        : active
          ? "已暂停（应用重启）"
          : typeof task.detail === "string" && task.detail
            ? task.detail
            : "已暂停";
    restored.push({
      id: task.id,
      title:
        typeof task.title === "string" && task.title ? task.title : replay.sub_title || "回放",
      attempt: typeof task.attempt === "number" ? task.attempt : 0,
      state,
      downloaded: typeof task.downloaded === "number" ? task.downloaded : 0,
      total: typeof task.total === "number" ? task.total : 0,
      detail,
      replay,
    });
    if (active) resume.push(replay);
  }
  if (restored.length === 0) return;
  downloadTasks.update((current) => {
    const existing = new Set(current.map((task) => task.id));
    return [...restored.filter((task) => !existing.has(task.id)), ...current];
  });
  if (resume.length > 0 && signedIn()) {
    void enqueueReplays(resume);
  }
}

function patchTask(
  id: string,
  attempt: number,
  patch: (task: DownloadTask) => DownloadTask,
) {
  downloadTasks.update((tasks) =>
    tasks.map((task) => (task.id === id && task.attempt === attempt ? patch(task) : task)),
  );
  schedulePersistTasks();
}

function addEnqueuedTasks(result: EnqueueResult) {
  if (result.tasks.length > 0) {
    downloadTasks.update((current) => {
      const incoming = new Set(result.tasks.map((task) => task.id));
      const kept = current.filter((task) => !incoming.has(task.id));
      const added: DownloadTask[] = result.tasks.map((task) => ({
        id: task.id,
        title: task.title,
        attempt: task.attempt,
        state: "queued",
        downloaded: 0,
        total: 0,
        detail: "排队中",
        replay: task.replay,
      }));
      return [...added, ...kept];
    });
    schedulePersistTasks();
    const suffix = result.skipped > 0 ? `，跳过 ${result.skipped} 条` : "";
    statusText.set(`已加入下载队列：${result.tasks.length} 条${suffix}`);
    showToast(`已加入下载队列：${result.tasks.length} 条${suffix}`, "success");
  } else if (result.skipped > 0) {
    statusText.set("没有需要下载的回放（已全部下载或正在下载）");
    showToast("没有需要下载的回放（已全部下载或正在下载）", "info");
  }
}

export async function enqueueReplays(target: Replay[]) {
  if (target.length === 0) {
    showToast("没有可下载的回放", "info");
    return;
  }
  try {
    const result = await rpc<EnqueueResult>("/downloads/enqueue", { replays: target });
    addEnqueuedTasks(result);
  } catch (error) {
    showToast(errorMessage(error), "error");
  }
}

export async function enqueueShares(shares: Share[]) {
  const usable = shares.filter((share) => !!share.m3u8_url);
  if (usable.length === 0) {
    showToast("没有可下载的回放", "info");
    return;
  }
  try {
    const result = await rpc<EnqueueResult>("/downloads/enqueue_shares", { shares: usable });
    addEnqueuedTasks(result);
  } catch (error) {
    showToast(errorMessage(error), "error");
  }
}

export function pauseTask(id: string) {
  const task = downloadTasks().find((item) => item.id === id);
  if (!task) return;
  rpc<{ ok: boolean }>("/downloads/pause", { id })
    .then(() => {
      patchTask(id, task.attempt, (item) => ({
        ...item,
        state: "paused",
        detail: "已暂停",
      }));
      statusText.set(`已暂停：${task.title}`);
    })
    .catch((error) => showToast(errorMessage(error), "error"));
}

export function resumeTask(id: string) {
  const task = downloadTasks().find((item) => item.id === id);
  if (!task) return;
  if (task.state !== "paused" && task.state !== "failed") return;
  void enqueueReplays([task.replay]);
}

export function stopTask(id: string) {
  const task = downloadTasks().find((item) => item.id === id);
  if (!task) return;
  rpc<{ ok: boolean }>("/downloads/stop", { id })
    .catch(() => {})
    .finally(() => {
      downloadTasks.update((tasks) => tasks.filter((item) => item.id !== id));
      schedulePersistTasks();
      statusText.set(`已停止并移出队列：${task.title}`);
    });
}

function applyDownloadEvent(event: DownloadEvent) {
  switch (event.type) {
    case "progress":
      patchTask(event.id, event.attempt, (task) => {
        if (task.state === "done" || task.state === "skipped" || task.state === "failed") {
          return task;
        }
        if (task.state === "paused") {
          return { ...task, downloaded: event.downloaded, total: event.total, detail: event.detail };
        }
        return {
          ...task,
          state: event.merging ? "merging" : "downloading",
          downloaded: event.downloaded,
          total: event.total,
          detail: event.detail,
        };
      });
      statusText.set(`${event.title}：${event.detail}`);
      break;
    case "done":
      patchTask(event.id, event.attempt, (task) => {
        const total = Math.max(task.total, task.downloaded);
        return {
          ...task,
          state: event.skipped ? "skipped" : "done",
          total,
          downloaded: total,
          detail: event.path,
        };
      });
      if (event.skipped) {
        statusText.set(`已存在，跳过：${event.title}`);
        showToast(`已存在，跳过：${event.title}`, "info");
      } else {
        statusText.set(`已保存：${basename(event.path)}`);
        showToast(`已保存：${basename(event.path)}`, "success");
      }
      break;
    case "failed":
      patchTask(event.id, event.attempt, (task) => ({
        ...task,
        state: "failed",
        detail: event.error,
      }));
      statusText.set(`失败：${event.title}`);
      showToast(`${event.title}：${event.error}`, "error");
      break;
    case "paused":
      patchTask(event.id, event.attempt, (task) => ({
        ...task,
        state: "paused",
        detail: "已暂停",
      }));
      statusText.set(`已暂停：${event.title}`);
      break;
    case "stopped":
      downloadTasks.update((tasks) => tasks.filter((task) => task.id !== event.id));
      schedulePersistTasks();
      statusText.set(`已停止并移出队列：${event.title}`);
      break;
  }
}

export async function pollDownloads() {
  try {
    const events = await rpc<DownloadEvent[]>("/downloads/poll");
    for (const event of events) applyDownloadEvent(event);
  } catch {
    // Polling failures are transient; the next tick retries.
  }
}

// ── Auth & boot ───────────────────────────────────────────────────────────
async function handleLoginResult(result: LoginResult, restoring = false): Promise<boolean> {
  if (result.kind === "success") {
    signedIn.set(true);
    challenge.set(null);
    pendingHaoxue.set(false);
    authError.set(null);
    statusText.set(restoring ? "已恢复登录状态" : "登录成功");
    await loadCourses();
    await restoreDownloadTasks();
    return true;
  }
  if (result.kind === "verification") {
    challenge.set(result);
    authError.set(null);
    const label = result.challenge?.label ?? "验证";
    statusText.set(`需要${label}：${result.challenge?.message ?? ""}`);
    return false;
  }
  if (result.kind === "failed") {
    authError.set(result.message ?? "登录失败");
    statusText.set("登录失败");
    if (!signedIn()) challenge.set(null);
    return false;
  }
  statusText.set("请登录教学网");
  return false;
}

export async function boot() {
  booting.set(true);
  bootError.set(null);
  try {
    const testMode = await Storage.getItem("__test_mode");
    if (testMode === "ui" || testMode === "login") setMockMode(true);
    const info = await rpc<BootInfo>("/boot");
    version.set(info.version);
    config.set(info.config);
    ffmpegInfo.set(info.ffmpeg);
    savedUsername.set(info.username ?? "");
    hasCookies.set(info.hasCookies);
    starredCourses.set(info.config.starred_courses ?? []);
    const mode = (info.config.theme as ThemeMode) || "auto";
    themeMode.set(mode === "light" || mode === "dark" ? mode : "auto");
    applyTheme(themeMode());
    if (testMode === "ui") {
      tasksRestored = true;
      signedIn.set(true);
      statusText.set("已登录");
      booting.set(false);
      await loadCourses();
      return;
    }
    if (testMode === "login") {
      tasksRestored = true;
      signedIn.set(false);
      statusText.set("请登录教学网");
      booting.set(false);
      return;
    }
    signedIn.set(false);
    const restore = await rpc<LoginResult>("/auth/restore");
    if (restore.kind === "success") {
      await handleLoginResult(restore, true);
    } else if (restore.kind === "verification") {
      await handleLoginResult(restore, true);
    } else {
      statusText.set("请登录教学网");
    }
    booting.set(false);
    if (info.config.auto_update && !appInfo().development) {
      void checkForUpdate(false);
    }
  } catch (error) {
    booting.set(false);
    bootError.set(errorMessage(error));
  }
}

export async function login(username: string, password: string) {
  if (authBusy()) return;
  if (username.trim() === "" || password === "") {
    authError.set("请输入学号和密码");
    return;
  }
  authBusy.set(true);
  authError.set(null);
  statusText.set("正在登录 IAAA / 教学网…");
  try {
    const result = await rpc<LoginResult>("/auth/login", { username, password });
    await handleLoginResult(result);
  } catch (error) {
    authError.set(errorMessage(error));
    statusText.set("登录失败");
  } finally {
    authBusy.set(false);
  }
}

export async function resumeVerification(code: string) {
  if (authBusy()) return;
  if (code.trim() === "") {
    authError.set("请输入验证码");
    return;
  }
  const wasHaoxue = pendingHaoxue();
  authBusy.set(true);
  authError.set(null);
  statusText.set("提交验证码…");
  try {
    const result = await rpc<LoginResult>("/auth/resume", { code });
    if (result.kind === "success") {
      challenge.set(null);
      pendingHaoxue.set(false);
      if (wasHaoxue) {
        signedIn.set(true);
        statusText.set("好学登录成功，正在查询回放…");
        const course = selectedCourse();
        if (course) await loadReplays(course);
        void restoreDownloadTasks();
      } else {
        await handleLoginResult(result);
      }
    } else if (result.kind === "verification") {
      challenge.set(result);
      const label = result.challenge?.label ?? "验证";
      statusText.set(`需要${label}：${result.challenge?.message ?? ""}`);
    } else {
      challenge.set(null);
      pendingHaoxue.set(false);
      const message = result.message ?? "验证失败";
      if (wasHaoxue) {
        showToast(message, "error");
        statusText.set("好学查询失败");
      } else {
        authError.set(message);
        statusText.set("验证失败");
      }
    }
  } catch (error) {
    challenge.set(null);
    pendingHaoxue.set(false);
    authError.set(errorMessage(error));
    statusText.set("验证失败");
  } finally {
    authBusy.set(false);
  }
}

export async function refreshCaptcha() {
  try {
    const result = await rpc<{ dataUrl: string }>("/auth/captcha");
    const current = challenge();
    if (current) challenge.set({ ...current, captcha: result.dataUrl });
  } catch (error) {
    showToast(`获取图形验证码失败：${errorMessage(error)}`, "error");
  }
}

export async function sendSmsCode() {
  try {
    const result = await rpc<{ mask: string }>("/auth/send_sms");
    showToast(`验证码已发送至 ${result.mask}`, "success");
    statusText.set(`验证码已发送至 ${result.mask}`);
  } catch (error) {
    showToast(`发送短信验证码失败：${errorMessage(error)}`, "error");
  }
}

export async function cancelVerification() {
  try {
    await rpc("/auth/cancel");
  } catch {
    // ignore
  }
  const wasHaoxue = pendingHaoxue();
  challenge.set(null);
  pendingHaoxue.set(false);
  authError.set(null);
  statusText.set(wasHaoxue ? "已取消好学登录" : "已取消二次验证");
}

export async function cookieLogin(cookie: string) {
  if (authBusy()) return;
  if (cookie.trim() === "") {
    authError.set("请粘贴教学网 Cookie");
    return;
  }
  authBusy.set(true);
  authError.set(null);
  statusText.set("正在验证 Cookie…");
  try {
    const result = await rpc<LoginResult>("/auth/cookie", { cookie });
    await handleLoginResult(result);
  } catch (error) {
    authError.set(errorMessage(error));
    statusText.set("Cookie 无效");
  } finally {
    authBusy.set(false);
  }
}

export async function logout() {
  try {
    await rpc("/auth/logout");
  } catch {
    // Clearing local UI state still signs the user out.
  }
  signedIn.set(false);
  courses.set([]);
  replays.set([]);
  downloadTasks.set([]);
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  void Storage.removeItem(DOWNLOAD_TASKS_KEY).catch(() => {});
  selectedCourse.set(null);
  favoriteGroups.set([]);
  starredMeta.set({});
  plazaCourses.set([]);
  plazaShares.set([]);
  plazaSelected.set(null);
  plazaFacets.set(emptyFacets);
  plazaTotal.set(0);
  plazaHasMore.set(false);
  challenge.set(null);
  pendingHaoxue.set(false);
  authError.set(null);
  player.set(null);
  tab.set("courses");
  coursesCollapsed.set(false);
  favoritesCollapsed.set(true);
  collapsedTerms.set([]);
  navHistory.set([]);
  navIndex.set(-1);
  statusText.set("已退出登录");
  showToast("已退出登录", "info");
}

// ── Courses ───────────────────────────────────────────────────────────────
export async function loadCourses() {
  coursesLoading.set(true);
  try {
    const result = await rpc<{ courses: Course[] }>("/courses/list");
    courses.set(result.courses);
    statusText.set(`共 ${result.courses.length} 门课程`);
    const current = selectedCourse();
    const stillThere = current && result.courses.some((course) => course.key === current.key);
    if (stillThere && current) {
      await loadReplays(current);
    } else if (result.courses.length > 0) {
      await showCourse(result.courses[0]);
    } else {
      selectedCourse.set(null);
      replays.set([]);
    }
  } catch (error) {
    showToast(errorMessage(error), "error");
    statusText.set("课程加载失败");
  } finally {
    coursesLoading.set(false);
  }
}

export async function loadReplays(course: Course) {
  replaysLoading.set(true);
  replaysLoadingLabel.set("正在加载回放…");
  try {
    const result = await rpc<ReplaysResponse>("/courses/replays", { course });
    const current = selectedCourse();
    if (!current || current.key !== course.key) return;
    replays.set(result.replays);
    if (result.warning) showToast(result.warning, "error");
    if (result.status) statusText.set(result.status);
    if (result.verification) {
      pendingHaoxue.set(true);
      challenge.set(result.verification);
      replaysLoadingLabel.set("正在查询好学…");
    }
  } catch (error) {
    showToast(errorMessage(error), "error");
    statusText.set("回放加载失败");
  } finally {
    replaysLoading.set(false);
  }
}

async function showCourse(course: Course) {
  selectedCourse.set(course);
  replays.set([]);
  await loadReplays(course);
}

export function selectCourse(course: Course) {
  navigateTo({ ...currentNav(), tab: "courses", courseKey: course.key, plazaKey: null });
}

export function openPlaza() {
  navigateTo({ ...currentNav(), tab: "plaza", plazaKey: null });
}

export function openSettings() {
  navigateTo({ ...currentNav(), tab: "settings" });
}

export function toggleCoursesSection() {
  coursesCollapsed.update((value) => !value);
}

export async function toggleFavoritesSection() {
  const next = !favoritesCollapsed();
  favoritesCollapsed.set(next);
  if (!next && favoriteGroups().length === 0 && !favoritesLoading()) {
    await loadFavorites();
  }
}

export function toggleTerm(term: string) {
  collapsedTerms.update((list) =>
    list.includes(term) ? list.filter((value) => value !== term) : [...list, term],
  );
}

export function termOrder(term: string): [number, number] {
  const range = term.match(/(\d{2,4})\s*[-–—~至]\s*(\d{2,4})/);
  const normalize = (value: string) => {
    const year = parseInt(value, 10) || 0;
    return year < 100 ? 2000 + year : year;
  };
  const semester = () => {
    if (term.includes("秋")) return 1;
    if (term.includes("春")) return 2;
    if (term.includes("夏")) return 3;
    const match = term.match(/第\s*([1-3一二三])\s*学期/);
    if (match) {
      const map: Record<string, number> = { "1": 1, "一": 1, "2": 2, "二": 2, "3": 3, "三": 3 };
      return map[match[1]] ?? 0;
    }
    return 0;
  };
  if (range) {
    const start = normalize(range[1]);
    let end = normalize(range[2]);
    if (end <= start) end += 100;
    return [end, semester()];
  }
  const year = term.match(/(?:19|20)\d{2}/);
  if (year) {
    const current = parseInt(year[0], 10);
    return [term.includes("秋") ? current + 1 : current, semester()];
  }
  const short = term.match(/^\s*(\d{2})/);
  if (short) {
    const current = normalize(short[1]);
    return [term.includes("秋") ? current + 1 : current, semester()];
  }
  return [0, 0];
}

export interface FavoriteCourseEntry {
  key: string;
  name: string;
  term: string;
  teacher: string;
}

export function favoriteCourses(): FavoriteCourseEntry[] {
  const entries: FavoriteCourseEntry[] = [];
  const push = (entry: FavoriteCourseEntry) => {
    if (!entries.some((existing) => existing.key === entry.key)) entries.push(entry);
  };
  for (const group of favoriteGroups()) {
    if (!isStarred(group.key, group.courseName)) continue;
    push({
      key: group.key,
      name: group.courseName,
      term: group.term ?? "",
      teacher: group.teacher ?? "",
    });
  }
  for (const course of courses()) {
    if (isStarred(course.key, course.name)) {
      push({ key: course.key, name: course.name, term: course.term, teacher: course.teacher });
    }
  }
  for (const [key, meta] of Object.entries(starredMeta())) {
    if (isStarred(key, meta.name)) {
      push({ key, name: meta.name, term: meta.term, teacher: meta.teacher });
    }
  }
  const idNames = new Set(
    entries.filter((entry) => entry.key.startsWith("id:")).map((entry) => entry.name),
  );
  return entries.filter(
    (entry) => !entry.key.startsWith("name:") || !idNames.has(entry.name),
  );
}

export async function refreshReplays() {
  const course = selectedCourse();
  if (course) await loadReplays(course);
}

export function isStarred(key: string, name: string): boolean {
  const list = starredCourses();
  return list.includes(key) || list.includes(name.trim());
}

interface StarSyncEntry {
  key: string;
  name: string;
  desired: boolean;
  version: number;
  running: boolean;
}

const starSyncs = new Map<string, StarSyncEntry>();
let favoritesRefreshTimer: ReturnType<typeof setTimeout> | null = null;
let favoritesRequestSeq = 0;
let favoritesRefreshQueued = false;

function applyStarredLocally(key: string, name: string, nextStarred: boolean) {
  const trimmed = name.trim();
  let next = starredCourses().filter((entry) => entry !== key && entry !== trimmed);
  if (nextStarred && key) next.push(key);
  next.sort();
  starredCourses.set(next);
  config.update((current) => ({ ...current, starred_courses: next }));
}

function scheduleFavoritesRefresh(delay = 200) {
  if (favoritesRefreshTimer) clearTimeout(favoritesRefreshTimer);
  favoritesRefreshTimer = setTimeout(() => {
    favoritesRefreshTimer = null;
    void loadFavorites();
  }, delay);
}

function enqueueStarSync(key: string, name: string, desired: boolean) {
  const id = key || name;
  const existing = starSyncs.get(id);
  if (existing) {
    existing.key = key;
    existing.name = name;
    existing.desired = desired;
    existing.version += 1;
    return;
  }
  const entry: StarSyncEntry = { key, name, desired, version: 1, running: false };
  starSyncs.set(id, entry);
  void runStarSync(id, entry);
}

async function runStarSync(id: string, entry: StarSyncEntry) {
  entry.running = true;
  try {
    while (true) {
      const version = entry.version;
      const desired = entry.desired;
      try {
        await rpc<{ starred: boolean; starredCourses: string[] }>("/star/toggle", {
          key: entry.key,
          name: entry.name,
          starred: desired,
        });
      } catch (error) {
        if (entry.version !== version) continue;
        applyStarredLocally(entry.key, entry.name, !desired);
        showToast(errorMessage(error), "error");
        break;
      }
      if (entry.version !== version) continue;
      scheduleFavoritesRefresh(120);
      break;
    }
  } finally {
    entry.running = false;
    if (starSyncs.get(id) === entry) starSyncs.delete(id);
  }
}

export function toggleStar(
  key: string,
  name: string,
  meta?: { term?: string; teacher?: string },
) {
  const trimmedName = name.trim();
  const before = starredCourses();
  const wasStarred =
    before.includes(key) || (trimmedName !== "" && before.includes(trimmedName));
  const nextStarred = !wasStarred;
  if (nextStarred && key) {
    const previous = starredMeta()[key];
    starredMeta.update((current) => ({
      ...current,
      [key]: {
        name: trimmedName || previous?.name || "",
        term: meta?.term ?? previous?.term ?? "",
        teacher: meta?.teacher ?? previous?.teacher ?? "",
      },
    }));
  }
  applyStarredLocally(key, trimmedName, nextStarred);
  showToast(nextStarred ? "已收藏课程" : "已取消收藏", "success");
  enqueueStarSync(key, trimmedName, nextStarred);
}

export async function loadFavorites() {
  if (favoritesLoading()) {
    favoritesRefreshQueued = true;
    return;
  }
  const seq = ++favoritesRequestSeq;
  favoritesLoading.set(true);
  try {
    const result = await rpc<{ groups: FavoriteGroup[] }>("/favorites/replays");
    if (seq !== favoritesRequestSeq) return;
    favoriteGroups.set(result.groups);
  } catch (error) {
    if (seq !== favoritesRequestSeq) return;
    showToast(errorMessage(error), "error");
    statusText.set("分享加载失败");
  } finally {
    if (seq === favoritesRequestSeq) favoritesLoading.set(false);
    if (favoritesRefreshQueued) {
      favoritesRefreshQueued = false;
      void loadFavorites();
    }
  }
}

function favoriteCourseGroup(key: string): CourseGroup | null {
  const entry = favoriteCourses().find((item) => item.key === key);
  if (!entry) return null;
  const group = favoriteGroups().find((item) => item.key === key);
  return {
    key,
    course_id: key.startsWith("id:") ? key.slice("id:".length) : "",
    course_name: entry.name,
    teacher: entry.teacher,
    term: entry.term,
    count: group?.replays.length ?? 0,
    downloads: 0,
    college: "",
    credits: "",
    course_type: "",
    schedule_type: "",
  };
}

function resolvePlazaGroup(key: string): CourseGroup | null {
  const selected = plazaSelected();
  if (selected && selected.key === key) return selected;
  return plazaCourses().find((item) => item.key === key) ?? favoriteCourseGroup(key);
}

export function selectFavorite(key: string) {
  const group = favoriteCourseGroup(key);
  if (!group) {
    showToast("该关注课程暂时没有可查看的回放", "info");
    return;
  }
  openPlazaCourse(group);
}

export async function shareCurrentCourse() {
  const course = selectedCourse();
  if (!course) {
    showToast("请先选择课程", "error");
    return;
  }
  if (replays().length === 0) {
    showToast("当前课程没有可发布的回放", "info");
    return;
  }
  statusText.set("正在发布本课程回放到广场…");
  try {
    const result = await rpc<{ published: number; errors: string[]; status: string }>(
      "/share/publish",
      { course, replays: replays() },
    );
    statusText.set(result.status);
    if (result.published > 0) {
      showToast(result.status, result.errors.length > 0 ? "info" : "success");
    } else if (result.errors.length > 0) {
      showToast(result.errors[0], "error");
    } else {
      showToast(result.status, "error");
    }
  } catch (error) {
    showToast(errorMessage(error), "error");
    statusText.set("发布失败");
  }
}

// ── Plaza ─────────────────────────────────────────────────────────────────
export async function refreshPlaza() {
  clearPlazaSelection();
  plazaLoadingMore.set(false);
  const query = plazaQueryInput().trim();
  plazaAppliedQuery.set(query);
  const term = plazaTerm();
  const college = plazaCollege();
  const scheduleType = plazaSchedule();
  plazaLoading.set(true);
  statusText.set("加载广场…");
  try {
    const result = await rpc<PlazaResponse>("/plaza/refresh", {
      query,
      term: term === ALL_TERM ? "" : term,
      college: college === ALL_COLLEGE ? "" : college,
      scheduleType: scheduleType === ALL_SCHEDULE ? "" : scheduleType,
      limit: 200,
    });
    plazaFacets.set(result.facets);
    plazaCourses.set(result.courses);
    plazaTotal.set(result.total);
    plazaHasMore.set(result.hasMore);
    statusText.set(`广场 ${result.total} 门课程`);
  } catch (error) {
    plazaCourses.set([]);
    plazaHasMore.set(false);
    showToast(errorMessage(error), "error");
    statusText.set("广场加载失败");
  } finally {
    plazaLoading.set(false);
  }
}

export async function loadMorePlaza() {
  if (plazaLoading() || plazaLoadingMore() || !plazaHasMore()) return;
  const offset = plazaCourses().length;
  plazaLoadingMore.set(true);
  try {
    const result = await rpc<PlazaMoreResponse>("/plaza/more", {
      query: plazaAppliedQuery(),
      term: plazaTerm() === ALL_TERM ? "" : plazaTerm(),
      college: plazaCollege() === ALL_COLLEGE ? "" : plazaCollege(),
      scheduleType: plazaSchedule() === ALL_SCHEDULE ? "" : plazaSchedule(),
      limit: 200,
      offset,
    });
    const seen = new Set(plazaCourses().map((course) => course.key));
    const merged = [...plazaCourses()];
    for (const course of result.courses) {
      if (!seen.has(course.key)) {
        seen.add(course.key);
        merged.push(course);
      }
    }
    plazaCourses.set(merged);
    plazaTotal.set(result.total);
    plazaHasMore.set(merged.length < result.total && merged.length > offset);
    statusText.set(`广场 ${result.total} 门课程`);
  } catch (error) {
    plazaHasMore.set(false);
    showToast(`加载更多失败：${errorMessage(error)}`, "error");
  } finally {
    plazaLoadingMore.set(false);
  }
}

async function showPlazaCourse(group: CourseGroup) {
  plazaSelected.set(group);
  plazaShares.set([]);
  plazaDetailLoadingLabel.set("正在加载回放…");
  plazaDetailLoading.set(true);
  try {
    const result = await rpc<{ shares: Share[] }>("/plaza/detail", {
      courseId: group.course_id,
      courseName: group.course_name,
    });
    const current = plazaSelected();
    if (current && current.key === group.key) {
      if (current.count !== result.shares.length) {
        plazaSelected.set({ ...current, count: result.shares.length });
      }
      plazaShares.set(result.shares);
    }
  } catch (error) {
    showToast(`加载课程回放失败：${errorMessage(error)}`, "error");
  } finally {
    plazaDetailLoading.set(false);
  }
}

export function openPlazaCourse(group: CourseGroup) {
  navigateTo({ ...currentNav(), tab: "plaza", plazaKey: group.key });
}

function clearPlazaSelection() {
  plazaSelected.set(null);
  plazaShares.set([]);
}

export function closePlazaCourse() {
  navigateTo({ ...currentNav(), tab: "plaza", plazaKey: null });
}

export async function markShareDownload(id: string) {
  if (!id) return;
  try {
    await rpc("/plaza/mark_download", { id });
  } catch {
    // Counter update is best-effort.
  }
}

export function downloadShare(share: Share) {
  if (!share.m3u8_url) {
    showToast("这条分享没有媒体地址", "error");
    return;
  }
  void markShareDownload(share.id);
  void enqueueShares([share]);
}

export function downloadPlazaCourse() {
  const shares = plazaShares().filter(
    (share) => !!share.m3u8_url && !share.downloaded && !share.inProgress,
  );
  if (shares.length === 0) {
    showToast("该课程暂时没有可下载的回放", "info");
    return;
  }
  void enqueueShares(shares);
}

// ── Settings & updates ────────────────────────────────────────────────────
export async function saveSettings(params: {
  backendUrl: string;
  downloadDir: string;
  ffmpeg: string;
  autoUpdate?: boolean;
}): Promise<boolean> {
  try {
    const result = await rpc<{ config: AppConfig; ffmpeg: FfmpegInfo }>("/config/save", params);
    if (result.config && result.config.backend_url) {
      config.set(result.config);
      starredCourses.set(result.config.starred_courses ?? []);
    }
    if (result.ffmpeg) ffmpegInfo.set(result.ffmpeg);
    showToast("设置已保存", "success");
    statusText.set("设置已保存");
    return true;
  } catch (error) {
    showToast(errorMessage(error), "error");
    return false;
  }
}

export async function changeTheme(mode: ThemeMode) {
  themeMode.set(mode);
  applyTheme(mode);
  try {
    await rpc("/config/theme", { theme: mode });
    config.update((current) => ({ ...current, theme: mode }));
  } catch (error) {
    showToast(errorMessage(error), "error");
  }
}

export async function toggleAutoUpdate(enabled: boolean) {
  await saveSettings({
    backendUrl: config().backend_url,
    downloadDir: config().download_dir,
    ffmpeg: config().ffmpeg,
    autoUpdate: enabled,
  });
}

export function formatVersion(version: string): string {
  const trimmed = version.trim();
  return /^v/i.test(trimmed) ? trimmed : `v${trimmed}`;
}

function presentUpdate(info: UpdateInfo) {
  updateInfo.set(info);
  updateDismissed.set(false);
  showToast(`发现新版本 ${formatVersion(info.version)}`, "info");
  if (updateTimer) clearTimeout(updateTimer);
  updateTimer = setTimeout(() => {
    if (updateInfo()?.version === info.version && updatePhase() === "idle") {
      updateDismissed.set(true);
    }
  }, 30000);
}

export async function checkForUpdate(manual: boolean) {
  if (updateBusy() || updatePhase() !== "idle") return;
  updateBusy.set(true);
  try {
    if (platform.os === "macos") {
      // macOS 包未签名，nsh/updater 不提供更新归档；只提示并让用户手动下载。
      const result = await rpc<{ update: UpdateInfo | null; current: string }>("/update/check");
      if (result.update) {
        presentUpdate({ ...result.update, canInstall: false });
      } else if (manual) {
        showToast(`已是最新版本 ${formatVersion(result.current)}`, "success");
      }
    } else {
      const update = await checkNshUpdate({ locale: "zh-CN" });
      if (update) {
        presentUpdate({
          version: update.version,
          url: update.url,
          notes: update.notes ?? null,
          canInstall: update.canInstall,
          shell: update.shell,
        });
      } else if (manual) {
        showToast(`已是最新版本 ${formatVersion(version())}`, "success");
      }
    }
  } catch (error) {
    if (manual) showToast(`检查更新失败：${errorMessage(error)}`, "error");
  } finally {
    updateBusy.set(false);
  }
}

export function dismissUpdate() {
  if (updatePhase() !== "idle") return;
  updateDismissed.set(true);
}

export function previewUpdateReminder() {
  presentUpdate({
    version: "0.4.0",
    url: "https://github.com/dfshfghj/course-share/releases/latest",
    canInstall: true,
    notes: `## 破坏性变更

- 移除旧版本地配置格式，首次启动自动迁移到新格式 ([9f8e7d6](https://github.com/dfshfghj/course-share/commit/9f8e7d6))

## 新功能

- 支持应用内自动更新，更新前展示本次版本改动 ([a1b2c3d](https://github.com/dfshfghj/course-share/commit/a1b2c3d))
- 广场与回放列表支持更顺滑的交互 ([b2c3d4e](https://github.com/dfshfghj/course-share/commit/b2c3d4e))
- 新增下载内容管理与断点续传恢复 ([c3d4e5f](https://github.com/dfshfghj/course-share/commit/c3d4e5f))

## 问题修复

- 修复 Windows 选择文件夹时弹出旧式对话框和终端窗口 ([d4e5f60](https://github.com/dfshfghj/course-share/commit/d4e5f60))
- 修复收藏/取消收藏后左侧关注列表不刷新的问题 ([e5f6071](https://github.com/dfshfghj/course-share/commit/e5f6071))
- 修复 Windows 产物中多余的 dxcompiler 组件 ([f607182](https://github.com/dfshfghj/course-share/commit/f607182))

**完整变更**：[v0.3.1...v0.4.0](https://github.com/dfshfghj/course-share/compare/v0.3.1...v0.4.0)`,
  });
}

export async function openUpdatePage() {
  const info = updateInfo();
  if (!info) return;
  try {
    const result = await openUrl(info.url);
    if (!result.opened) showToast("无法打开浏览器", "error");
  } catch (error) {
    showToast(errorMessage(error), "error");
  }
}

export async function installUpdate() {
  const info = updateInfo();
  if (!info) return;
  if (!info.canInstall) {
    await openUpdatePage();
    return;
  }
  if (updatePhase() !== "idle") return;
  if (updateTimer) {
    clearTimeout(updateTimer);
    updateTimer = null;
  }
  updatePhase.set("downloading");
  updateProgress.set({ received: 0, total: null });
  try {
    await downloadUpdate((progress) => {
      updateProgress.set({ received: progress.received, total: progress.total ?? null });
    });
    updatePhase.set("installing");
    await installAndRestart();
    updatePhase.set("idle");
    updateProgress.set(null);
    showToast("更新未生效，请重试或手动下载", "error");
  } catch (error) {
    updatePhase.set("idle");
    updateProgress.set(null);
    showToast(`更新失败：${errorMessage(error)}`, "error");
  }
}

// ── Preview ───────────────────────────────────────────────────────────────
async function openPreview(url: string) {
  try {
    const result = await openUrl(url);
    if (result.opened) {
      showToast("已在系统浏览器打开预览", "success");
      statusText.set("已在系统浏览器打开预览");
    } else {
      showToast("无法打开浏览器预览", "error");
    }
  } catch (error) {
    showToast(`打开预览失败：${errorMessage(error)}`, "error");
  }
}

export function closePlayer() {
  player.set(null);
}

export async function openPlayerInBrowser() {
  const current = player();
  if (!current) return;
  await openPreview(current.pageUrl);
}

export async function previewReplay(replay: Replay) {
  try {
    const result = await rpc<{ url: string; streamUrl: string }>("/preview/replay", { replay });
    player.set({
      key: replayIdentity(replay),
      title: replay.sub_title || replay.replay_id || "回放预览",
      streamUrl: result.streamUrl,
      pageUrl: result.url,
    });
  } catch (error) {
    showToast(`打开预览失败：${errorMessage(error)}`, "error");
  }
}

export async function previewShare(share: Share) {
  try {
    const result = await rpc<{ url: string; streamUrl: string }>("/preview/share", {
      url: share.m3u8_url,
      title: `${share.course_name} · ${share.replay_title}`,
    });
    player.set({
      key: `share:${share.id || share.guid || `${share.course_name}:${share.replay_title}`}`,
      title: `${share.course_name} · ${share.replay_title}`,
      streamUrl: result.streamUrl,
      pageUrl: result.url,
    });
  } catch (error) {
    showToast(`打开预览失败：${errorMessage(error)}`, "error");
  }
}

export const ALL_TERM = "__all_term__";
export const ALL_COLLEGE = "__all_college__";
export const ALL_SCHEDULE = "__all_schedule__";

// Poll the download queue at a steady, low rate.
setInterval(() => {
  if (signedIn()) void pollDownloads();
}, 400);
