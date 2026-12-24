import { Native } from "course-share";

export interface AppConfig {
  backend_url: string;
  download_dir: string;
  ffmpeg: string;
  theme: string;
  auto_update: boolean;
  starred_courses: string[];
}

export interface FfmpegInfo {
  path: string;
  source: string;
  exists: boolean;
}

export interface BootInfo {
  version: string;
  config: AppConfig;
  username: string;
  hasCookies: boolean;
  ffmpeg: FfmpegInfo;
}

export interface Course {
  id: string;
  name: string;
  teacher: string;
  term: string;
  url: string;
  key: string;
}

export interface MediaCandidate {
  url: string;
  kind: string;
  label: string;
  quality: number;
  guid: string;
}

export interface Replay {
  course_id: string;
  course_name: string;
  replay_id: string;
  sub_title: string;
  lecturer: string;
  record_time: string;
  page_url: string;
  media: MediaCandidate[];
  guid: string;
  room: string;
  term: string;
  kcwybm: string;
  kcdm: string;
  college: string;
  start_at: string;
  end_at: string;
  duration_secs: number;
  file_size: number;
  resource_id: string;
  sub_status: string;
  playback_status: string;
  downloaded?: boolean;
  inProgress?: boolean;
  hasCache?: boolean;
}

export interface Challenge {
  kind: "captcha" | "sms" | "otp";
  label: string;
  message: string;
  placeholder: string;
}

export interface LoginResult {
  kind: "success" | "verification" | "failed" | "none";
  message?: string;
  via?: string;
  challenge?: Challenge;
  captcha?: string | null;
}

export interface ReplaysResponse {
  replays: Replay[];
  source?: string;
  status?: string;
  warning?: string;
  verification?: LoginResult;
}

export interface FacetOption {
  value: string;
  label: string;
}

export interface CourseFacets {
  terms: string[];
  colleges: string[];
  schedule_types: FacetOption[];
}

export interface CourseGroup {
  key: string;
  course_id: string;
  course_name: string;
  teacher: string;
  term: string;
  count: number;
  downloads: number;
  college: string;
  credits: string;
  course_type: string;
  schedule_type: string;
}

export interface PlazaResponse {
  facets: CourseFacets;
  courses: CourseGroup[];
  total: number;
  hasMore: boolean;
}

export interface PlazaMoreResponse {
  courses: CourseGroup[];
  total: number;
}

export interface Share {
  id: string;
  guid: string;
  m3u8_url: string;
  course_name: string;
  course_id: string;
  replay_title: string;
  teacher: string;
  term: string;
  record_date: string;
  record_time: string;
  room: string;
  college: string;
  duration_secs: number;
  file_size: number;
  downloads: number;
  uploader: string;
  downloaded?: boolean;
  inProgress?: boolean;
}

export interface FavoriteGroup {
  key: string;
  courseName: string;
  term?: string;
  teacher?: string;
  replays: Replay[];
}

export interface EnqueuedTask {
  id: string;
  title: string;
  attempt: number;
  replay: Replay;
}

export interface EnqueueResult {
  tasks: EnqueuedTask[];
  skipped: number;
}

export type DownloadEvent =
  | {
      type: "progress";
      attempt: number;
      id: string;
      title: string;
      downloaded: number;
      total: number;
      detail: string;
      merging: boolean;
    }
  | {
      type: "done";
      attempt: number;
      id: string;
      title: string;
      path: string;
      skipped: boolean;
    }
  | {
      type: "failed";
      attempt: number;
      id: string;
      title: string;
      error: string;
    }
  | { type: "stopped"; attempt: number; id: string; title: string }
  | { type: "paused"; attempt: number; id: string; title: string };

export interface UpdateInfo {
  version: string;
  url: string;
  notes?: string | null;
  canInstall?: boolean;
  shell?: boolean;
}

// Test-only fixtures: when enabled, Native is bypassed so UI tests run with
// deterministic data and never touch the network or a real account.
let mockMode = false;

export function setMockMode(enabled: boolean) {
  mockMode = enabled;
}

const MOCK_COURSES: Course[] = [
  {
    id: "mock-course-1",
    name: "示例课程：数据结构",
    teacher: "张老师",
    term: "25-26学年第1学期",
    url: "",
    key: "id:mock-course-1",
  },
  {
    id: "mock-course-2",
    name: "示例课程：操作系统",
    teacher: "李老师",
    term: "25-26学年第1学期",
    url: "",
    key: "id:mock-course-2",
  },
];

function mockReplay(id: string, title: string, downloaded = false): Replay {
  return {
    course_id: "mock-course-1",
    course_name: "示例课程：数据结构",
    replay_id: id,
    sub_title: title,
    lecturer: "张老师",
    record_time: "2026-09-07 08:00:00",
    page_url: "",
    media: [
      {
        url: "https://resourcese.pku.edu.cn/play/0/harpocrates/2026/09/07/00000000000000000000000000000000/0/master.m3u8",
        kind: "hls",
        label: "mock",
        quality: 100,
        guid: id,
      },
    ],
    guid: id,
    room: "理教 101",
    term: "25-26学年第1学期",
    kcwybm: "",
    kcdm: "",
    college: "信息科学技术学院",
    start_at: "",
    end_at: "",
    duration_secs: 5400,
    file_size: 0,
    resource_id: "",
    sub_status: "",
    playback_status: "",
    downloaded,
    inProgress: false,
    hasCache: false,
  };
}

const MOCK_REPLAYS: Replay[] = [
  mockReplay("mock-1", "第1讲 绪论"),
  mockReplay("mock-2", "第2讲 线性表", true),
  mockReplay("mock-3", "第3讲 栈与队列"),
];

const MOCK_PLAZA_COURSES: CourseGroup[] = [
  {
    key: "id:mock-course-1",
    course_id: "mock-course-1",
    course_name: "示例课程：数据结构",
    teacher: "张老师",
    term: "25-26学年第1学期",
    count: 3,
    downloads: 12,
    college: "信息科学技术学院",
    credits: "3.0",
    course_type: "必修",
    schedule_type: "BKSKB",
  },
  {
    key: "id:mock-course-2",
    course_id: "mock-course-2",
    course_name: "示例课程：操作系统",
    teacher: "李老师",
    term: "25-26学年第1学期",
    count: 2,
    downloads: 5,
    college: "信息科学技术学院",
    credits: "4.0",
    course_type: "必修",
    schedule_type: "BKSKB",
  },
];

const MOCK_SHARES: Share[] = [
  {
    id: "share-1",
    guid: "mock-1",
    m3u8_url: MOCK_REPLAYS[0].media[0].url,
    course_name: "示例课程：数据结构",
    course_id: "mock-course-1",
    replay_title: "第1讲 绪论",
    teacher: "张老师",
    term: "25-26学年第1学期",
    record_date: "2026-09-07",
    record_time: "2026-09-07 08:00:00",
    room: "理教 101",
    college: "信息科学技术学院",
    duration_secs: 5400,
    file_size: 0,
    downloads: 8,
    uploader: "demo",
    downloaded: false,
    inProgress: false,
  },
  {
    id: "share-2",
    guid: "mock-2",
    m3u8_url: MOCK_REPLAYS[1].media[0].url,
    course_name: "示例课程：数据结构",
    course_id: "mock-course-1",
    replay_title: "第2讲 线性表",
    teacher: "张老师",
    term: "25-26学年第1学期",
    record_date: "2026-09-08",
    record_time: "2026-09-08 08:00:00",
    room: "理教 101",
    college: "信息科学技术学院",
    duration_secs: 5400,
    file_size: 0,
    downloads: 4,
    uploader: "demo",
    downloaded: false,
    inProgress: false,
  },
];

const MOCK_CONFIG: AppConfig = {
  backend_url: "http://10.129.241.188:18080",
  download_dir: "/tmp/CourseShare",
  ffmpeg: "",
  theme: "auto",
  auto_update: true,
  starred_courses: [],
};

function mockResponse(route: string, body: unknown): unknown {
  switch (route) {
    case "/boot":
      return {
        version: "0.4.0",
        config: MOCK_CONFIG,
        username: "demo",
        hasCookies: false,
        ffmpeg: { path: "/usr/bin/ffmpeg", source: "系统 PATH", exists: true },
      };
    case "/courses/list":
      return { courses: MOCK_COURSES };
    case "/courses/replays":
      return {
        replays: MOCK_REPLAYS,
        source: "blackboard",
        status: `回放 ${MOCK_REPLAYS.length} 条，其中 ${MOCK_REPLAYS.length} 条已解析到媒体地址`,
      };
    case "/plaza/refresh":
      return {
        facets: {
          terms: ["25-26学年第1学期", "24-25学年第2学期"],
          colleges: ["信息科学技术学院", "数学科学学院"],
          schedule_types: [
            { value: "BKSKB", label: "本科生课表" },
            { value: "YJSKB", label: "研究生课表" },
          ],
        },
        courses: MOCK_PLAZA_COURSES,
        total: MOCK_PLAZA_COURSES.length,
        hasMore: false,
      };
    case "/plaza/more":
      return { courses: [], total: MOCK_PLAZA_COURSES.length };
    case "/plaza/detail":
      return { shares: MOCK_SHARES };
    case "/favorites/replays":
      return {
        groups: [
          {
            key: "id:mock-course-1",
            courseName: "示例课程：数据结构",
            replays: MOCK_REPLAYS,
          },
        ],
      };
    case "/star/toggle": {
      const payload = (body ?? {}) as { key?: string; starred?: boolean };
      const key = payload.key ?? "id:mock-course-1";
      const starred = payload.starred ?? true;
      return { starred, starredCourses: starred ? [key] : [] };
    }
    case "/auth/login":
      return { kind: "success" };
    case "/auth/restore":
      return { kind: "none" };
    case "/auth/cookie":
      return { kind: "success" };
    case "/downloads/enqueue":
    case "/downloads/enqueue_shares": {
      return { tasks: [], skipped: 0 };
    }
    case "/downloads/poll":
      return [];
    case "/downloads/pause":
    case "/downloads/stop":
    case "/plaza/mark_download":
    case "/config/theme":
      return { ok: true };
    case "/config/save": {
      const payload = (body ?? {}) as { backendUrl?: string; downloadDir?: string; ffmpeg?: string; autoUpdate?: boolean };
      const next: AppConfig = {
        ...MOCK_CONFIG,
        backend_url: payload.backendUrl ?? MOCK_CONFIG.backend_url,
        download_dir: payload.downloadDir ?? MOCK_CONFIG.download_dir,
        ffmpeg: payload.ffmpeg ?? MOCK_CONFIG.ffmpeg,
        auto_update: payload.autoUpdate ?? MOCK_CONFIG.auto_update,
      };
      return { config: next, ffmpeg: { path: "/usr/bin/ffmpeg", source: "系统 PATH", exists: true } };
    }
    case "/share/publish":
      return { published: 1, errors: [], status: "已发布 1 条回放到广场" };
    case "/preview/replay":
    case "/preview/share":
      return { url: "https://example.com/preview", streamUrl: "https://example.com/preview.m3u8" };
    case "/dialog/pick_folder":
      return { path: "/mock/downloads" };
    case "/dialog/pick_file":
      return { path: "/usr/bin/ffmpeg" };
    case "/downloads/library":
      return { root: "/mock/downloads", totalSize: 0, courses: [] };
    case "/downloads/remove":
      return { removed: 0 };
    case "/update/check":
      return { update: null, current: "0.4.0" };
    default:
      return { ok: true };
  }
}

export async function rpc<T>(route: string, body?: unknown): Promise<T> {
  if (mockMode) {
    return mockResponse(route, body) as T;
  }
  const text = await Native.request(route, body === undefined ? "{}" : JSON.stringify(body));
  return JSON.parse(text) as T;
}

export function replayIdentity(replay: Replay): string {
  if (replay.replay_id) return `blackboard:${replay.course_id}:${replay.replay_id}`;
  if (replay.guid) return `guid:${replay.guid}`;
  return `meta:${replay.course_id}:${replay.sub_title}`;
}

export function formatBytes(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let size = value;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return unit === 0 ? `${Math.round(size)} B` : `${size.toFixed(1)} ${units[unit]}`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${minutes}:${String(secs).padStart(2, "0")}`;
}

export function basename(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || path;
}

export function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}
