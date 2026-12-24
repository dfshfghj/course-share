import { appInfo, Image, openUrl, platform, Scroll, signal, Text, View, type ImageAsset, type JSX } from "nsh";
import { Collapsible, Input, Switch, Toggle, ToggleGroup } from "nsh/base";
import chevronIcon from "../assets/icons/chevron-right.svg";
import fileIcon from "../assets/icons/file.svg";
import folderOpenIcon from "../assets/icons/folder-open.svg";
import refreshIcon from "../assets/icons/refresh-cw.svg";
import themeAutoIcon from "../assets/icons/theme-auto.svg";
import themeDarkIcon from "../assets/icons/theme-dark.svg";
import themeLightIcon from "../assets/icons/theme-light.svg";
import trashIcon from "../assets/icons/trash-2.svg";
import {
  changeTheme,
  checkForUpdate,
  config,
  ffmpegInfo,
  logout,
  previewUpdateReminder,
  saveSettings,
  showToast,
  themeMode,
  toggleAutoUpdate,
  updateBusy,
  version,
} from "./store";
import { errorMessage, formatBytes, rpc } from "./api";
import { Badge, C, DangerButton, GhostButton, IconButton, SmallButton } from "./ui";

const PROJECT_URL = "https://github.com/dfshfghj/course-share";

interface LibraryReplay {
  title: string;
  status: "completed" | "incomplete";
  size: number;
  paths: string[];
}

interface LibraryCourse {
  name: string;
  size: number;
  replays: LibraryReplay[];
}

interface DownloadLibrary {
  root: string;
  totalSize: number;
  courses: LibraryCourse[];
}

function SettingCard(props: { title: string; children?: JSX.Element }) {
  return (
    <View class="gap-2">
      <Text class="px-1 text-sm font-semibold text-stone-500 dark:text-stone-400">
        {props.title}
      </Text>
      <View class={`overflow-hidden rounded-lg border ${C.border} ${C.panel}`}>
        {props.children}
      </View>
    </View>
  );
}

function SettingRow(props: {
  title: string;
  hint?: string;
  hintClass?: string;
  last?: boolean;
  children?: JSX.Element;
}) {
  return (
    <View
      class={
        props.last
          ? "min-h-[56px] flex-row items-center justify-between gap-4 px-4 py-3"
          : `min-h-[56px] flex-row items-center justify-between gap-4 border-b px-4 py-3 ${C.border}`
      }
    >
      <View class="flex-1 min-w-0 gap-0.5">
        <Text class="text-sm font-medium text-stone-900 dark:text-stone-200">
          {props.title}
        </Text>
        {props.hint ? (
          <Text
            class={props.hintClass ?? `text-xs ${C.muted}`}
            style={{ numberOfLines: 2 }}
          >
            {props.hint}
          </Text>
        ) : null}
      </View>
      <View class="flex-none flex-row items-center gap-2">{props.children}</View>
    </View>
  );
}

export function SettingsScreen() {
  const backend = signal(config().backend_url);
  const downloadDir = signal(config().download_dir);
  const ffmpeg = signal(config().ffmpeg);

  const canPick = platform.os === "windows" || platform.os === "macos" || platform.os === "linux";

  const library = signal<DownloadLibrary>({ root: "", totalSize: 0, courses: [] });
  const libraryLoading = signal(false);
  const libraryOpen = signal(true);
  const expandedCourses = signal<string[]>([]);
  const pendingDelete = signal<string | null>(null);
  const deleting = signal<string | null>(null);

  const libraryDeleteKey = (course: LibraryCourse, replay: LibraryReplay) =>
    `${course.name}::${replay.title}`;

  const loadLibrary = () => {
    libraryLoading.set(true);
    void rpc<DownloadLibrary>("/downloads/library").then(
      (result) => {
        const courses = Array.isArray(result.courses) ? result.courses : [];
        library.set({
          root: result.root ?? "",
          totalSize: result.totalSize ?? 0,
          courses,
        });
        expandedCourses.set(courses.map((course) => course.name));
        libraryLoading.set(false);
      },
      (error) => {
        showToast(`读取下载内容失败：${errorMessage(error)}`, "error");
        library.set({ root: "", totalSize: 0, courses: [] });
        libraryLoading.set(false);
      },
    );
  };
  void loadLibrary();

  const toggleLibrary = () => {
    const next = !libraryOpen();
    libraryOpen.set(next);
    if (next) loadLibrary();
  };

  const toggleCourse = (name: string) => {
    expandedCourses.update((list) =>
      list.includes(name) ? list.filter((value) => value !== name) : [...list, name],
    );
  };

  const confirmDelete = (course: LibraryCourse, replay: LibraryReplay) => {
    const key = libraryDeleteKey(course, replay);
    if (deleting() === key) return;
    deleting.set(key);
    void rpc<{ removed: number }>("/downloads/remove", { paths: replay.paths }).then(
      () => {
        pendingDelete.set(null);
        deleting.set(null);
        showToast("已删除下载内容", "success");
        loadLibrary();
      },
      (error) => {
        deleting.set(null);
        showToast(`删除失败：${errorMessage(error)}`, "error");
      },
    );
  };

  const snapshot = () =>
    JSON.stringify([backend().trim(), downloadDir().trim(), ffmpeg().trim()]);
  let lastSaved = snapshot();

  const saveIfChanged = () => {
    const next = snapshot();
    if (next === lastSaved) return;
    lastSaved = next;
    void saveSettings({
      backendUrl: backend(),
      downloadDir: downloadDir(),
      ffmpeg: ffmpeg(),
      autoUpdate: config().auto_update,
    }).then((ok) => {
      if (!ok) {
        lastSaved = "";
      } else {
        loadLibrary();
      }
    });
  };

  const pickDownloadDir = () => {
    void rpc<{ path: string | null }>("/dialog/pick_folder")
      .then((result) => {
        if (result.path) {
          downloadDir.set(result.path);
          saveIfChanged();
        }
      })
      .catch((error) => showToast(errorMessage(error), "error"));
  };

  const pickFfmpeg = () => {
    void rpc<{ path: string | null }>("/dialog/pick_file")
      .then((result) => {
        if (result.path) {
          ffmpeg.set(result.path);
          saveIfChanged();
        }
      })
      .catch((error) => showToast(errorMessage(error), "error"));
  };

  const openProject = () => {
    void openUrl(PROJECT_URL)
      .then((result) => {
        if (!result.opened) showToast("无法打开浏览器", "error");
      })
      .catch((error) => showToast(String(error), "error"));
  };

  const ffmpegPath = () => {
    const info = ffmpegInfo();
    return info.path || "ffmpeg";
  };
  const ffmpegMissing = () => {
    const info = ffmpegInfo();
    return !info.path || info.source === "未找到";
  };

  const themeToggle = (
    value: "auto" | "light" | "dark",
    label: string,
    icon: ImageAsset,
  ) => {
    return (
      <Toggle
        pressed={themeMode() === value}
        accessibilityLabel={label}
        onChange={({ pressed }) => {
          if (pressed) void changeTheme(value);
        }}
        class="group size-8 items-center justify-center rounded-md hover:bg-stone-100 active:bg-stone-200 aria-pressed:bg-red-100 dark:hover:bg-stone-800 dark:active:bg-stone-700 dark:aria-pressed:bg-red-950/50"
      >
        <Image
          src={icon}
          class="size-4 tint-stone-600 dark:tint-stone-300 group-aria-pressed:tint-red-700 dark:group-aria-pressed:tint-red-500"
        />
      </Toggle>
    );
  };

  return (
    <View class="flex-1 h-full min-w-0">
      <Scroll style={{ flex: 1 }}>
        <View class="mx-auto w-full max-w-[860px] gap-5 p-4 md:p-6">
          <Text class="text-xl font-bold text-stone-900 dark:text-stone-200">设置</Text>

          <SettingCard title="外观">
            <SettingRow title="主题" last>
              <ToggleGroup class="flex-row items-center gap-1" axis="horizontal">
                {themeToggle("auto", "跟随系统", themeAutoIcon)}
                {themeToggle("light", "浅色", themeLightIcon)}
                {themeToggle("dark", "深色", themeDarkIcon)}
              </ToggleGroup>
            </SettingRow>
          </SettingCard>

          <SettingCard title="参数配置">
            <SettingRow title="共享后端地址">
              <View class="w-[200px] md:w-[340px]">
                <Input
                  testID="settings-backend"
                  value={backend()}
                  onChange={({ value }) => backend.set(value)}
                  onBlur={saveIfChanged}
                  onSubmit={saveIfChanged}
                  placeholder="http://10.129.241.188:18080"
                  autoCapitalize="none"
                  autoCorrect={false}
                  class={C.input}
                  style={{ height: 34 }}
                />
              </View>
            </SettingRow>
            <SettingRow title="回放下载目录">
              <View class="w-[200px] md:w-[340px] flex-row items-center gap-2">
                <View class="flex-1 min-w-0">
                  <Input
                    testID="settings-download-dir"
                    value={downloadDir()}
                    onChange={({ value }) => downloadDir.set(value)}
                    onBlur={saveIfChanged}
                    onSubmit={saveIfChanged}
                    placeholder="下载目录"
                    autoCapitalize="none"
                    autoCorrect={false}
                    class={C.input}
                    style={{ height: 34 }}
                  />
                </View>
                {canPick ? (
                  <IconButton
                    testID="settings-pick-download-dir"
                    icon={folderOpenIcon}
                    label="选择下载目录"
                    tone="secondary"
                    class="h-[34px] w-8"
                    onPress={pickDownloadDir}
                  />
                ) : null}
              </View>
            </SettingRow>
            <View class={`border-b ${C.border}`}>
              <Collapsible
                open={libraryOpen()}
                content={
                  <View class={`gap-2 border-t px-4 py-3 ${C.border}`}>
                    <If
                      when={libraryLoading()}
                      else={
                        <If
                          when={library().courses.length > 0}
                          else={
                            <Text class={`text-sm ${C.muted}`}>暂无已下载的回放</Text>
                          }
                        >
                          <Each of={library().courses} key={(course) => course.name}>
                            {(courseItem) => {
                              const course = courseItem;
                              return (
                                <View class={`overflow-hidden rounded-md border ${C.border}`}>
                                  <Collapsible
                                    open={expandedCourses().includes(course().name)}
                                    content={
                                      <View class={`border-t ${C.border}`}>
                                        <Each of={course().replays} key={(replay) => replay.title}>
                                          {(replayItem) => {
                                            const replay = replayItem;
                                            const key = libraryDeleteKey(course(), replay());
                                            return (
                                              <View
                                                class={`min-h-[48px] flex-row items-center justify-between gap-3 border-b px-3 py-2 ${C.border}`}
                                              >
                                                <View class="flex-1 min-w-0 gap-1">
                                                  <Text
                                                    class="text-sm text-stone-900 dark:text-stone-200"
                                                    style={{ numberOfLines: 1 }}
                                                  >
                                                    {replay().title}
                                                  </Text>
                                                  <View class="flex-row items-center gap-2">
                                                    <Badge
                                                      label={
                                                        replay().status === "completed"
                                                          ? "已完成"
                                                          : "未完成"
                                                      }
                                                      tone={
                                                        replay().status === "completed"
                                                          ? "green"
                                                          : "amber"
                                                      }
                                                    />
                                                    <Text class={`text-xs ${C.muted}`}>
                                                      {formatBytes(replay().size)}
                                                    </Text>
                                                  </View>
                                                </View>
                                                <If
                                                  when={pendingDelete() === key}
                                                  else={
                                                    <IconButton
                                                      testID={`library-delete-${key}`}
                                                      icon={trashIcon}
                                                      label="删除"
                                                      tone="ghost"
                                                      class="h-8 w-8"
                                                      onPress={() => pendingDelete.set(key)}
                                                    />
                                                  }
                                                >
                                                  <View class="flex-row items-center gap-1">
                                                    <SmallButton
                                                      label="确认删除"
                                                      tone="danger"
                                                      disabled={deleting() === key}
                                                      onPress={() => confirmDelete(course(), replay())}
                                                    />
                                                    <GhostButton
                                                      label="取消"
                                                      onPress={() => pendingDelete.set(null)}
                                                    />
                                                  </View>
                                                </If>
                                              </View>
                                            );
                                          }}
                                        </Each>
                                      </View>
                                    }
                                  >
                                    <View
                                      role="button"
                                      accessibilityState={{
                                        expanded: expandedCourses().includes(course().name),
                                      }}
                                      onPress={() => toggleCourse(course().name)}
                                      class="flex-row items-center justify-between gap-2 bg-stone-50 px-3 py-2.5 hover:bg-stone-100 dark:bg-stone-800/50 dark:hover:bg-stone-800"
                                    >
                                      <View class="flex-1 min-w-0 flex-row items-center gap-2">
                                        <Text
                                          class="flex-1 text-sm font-medium text-stone-900 dark:text-stone-200"
                                          style={{ numberOfLines: 1 }}
                                        >
                                          {course().name}
                                        </Text>
                                        <Text class={`text-xs ${C.muted}`}>
                                          {`${course().replays.length} 条`}
                                        </Text>
                                        <Text class={`text-xs ${C.muted}`}>
                                          {formatBytes(course().size)}
                                        </Text>
                                      </View>
                                      <Image
                                        src={chevronIcon}
                                        class={`size-4 transition-transform tint-stone-500 dark:tint-stone-400 ${
                                          expandedCourses().includes(course().name)
                                            ? "rotate-90"
                                            : ""
                                        }`}
                                      />
                                    </View>
                                  </Collapsible>
                                </View>
                              );
                            }}
                          </Each>
                        </If>
                      }
                    >
                      <Text class={`text-sm ${C.muted}`}>正在读取下载内容…</Text>
                    </If>
                  </View>
                }
              >
                <View class="flex-row items-center">
                  <View
                    role="button"
                    accessibilityState={{ expanded: libraryOpen() }}
                    onPress={toggleLibrary}
                    class="flex-1 min-w-0 flex-row items-center justify-between gap-3 px-4 py-3 hover:bg-stone-50 dark:hover:bg-stone-800/50"
                  >
                    <View class="flex-1 min-w-0 gap-0.5">
                      <Text class="text-sm font-medium text-stone-900 dark:text-stone-200">
                        已下载内容
                      </Text>
                      <Text class={`text-xs ${C.muted}`}>
                        {libraryLoading()
                          ? "正在读取…"
                          : `${library().courses.length} 门课程 · ${formatBytes(library().totalSize)}`}
                      </Text>
                    </View>
                    <Image
                      src={chevronIcon}
                      class={`size-4 transition-transform tint-stone-500 dark:tint-stone-400 ${
                        libraryOpen() ? "rotate-90" : ""
                      }`}
                    />
                  </View>
                  <View class="pr-3">
                    <IconButton
                      testID="library-refresh"
                      icon={refreshIcon}
                      label="刷新下载内容"
                      tone="ghost"
                      class="h-8 w-8"
                      onPress={loadLibrary}
                    />
                  </View>
                </View>
              </Collapsible>
            </View>
            <SettingRow
              title="ffmpeg 路径"
              hint={`当前使用：${ffmpegPath()}`}
              hintClass={
                ffmpegMissing()
                  ? "text-xs text-red-600 dark:text-red-500"
                  : `text-xs ${C.muted}`
              }
            >
              <View class="w-[200px] md:w-[340px] flex-row items-center gap-2">
                <View class="flex-1 min-w-0">
                  <Input
                    testID="settings-ffmpeg"
                    value={ffmpeg()}
                    onChange={({ value }) => ffmpeg.set(value)}
                    onBlur={saveIfChanged}
                    onSubmit={saveIfChanged}
                    placeholder="留空自动"
                    autoCapitalize="none"
                    autoCorrect={false}
                    class={C.input}
                    style={{ height: 34 }}
                  />
                </View>
                {canPick ? (
                  <IconButton
                    testID="settings-pick-ffmpeg"
                    icon={fileIcon}
                    label="选择 ffmpeg 文件"
                    tone="secondary"
                    class="h-[34px] w-8"
                    onPress={pickFfmpeg}
                  />
                ) : null}
              </View>
            </SettingRow>
          </SettingCard>

          <SettingCard title="关于">
            <SettingRow title="当前版本">
              <Text class="text-sm font-medium">
                {`v${version()}`}
              </Text>
            </SettingRow>
            <SettingRow title="自动更新" hint="启动时自动检查并提示新版本">
              <GhostButton
                testID="settings-check-update"
                label={updateBusy() ? "检查中…" : "检查更新"}
                disabled={updateBusy()}
                onPress={() => void checkForUpdate(true)}
              />
              <Switch
                checked={config().auto_update}
                onChange={() => void toggleAutoUpdate(!config().auto_update)}
                class="flex-row items-center"
                trackClass="h-5 w-9 justify-center rounded-full bg-stone-300 px-0.5 checked:bg-red-700 dark:bg-stone-700 dark:checked:bg-red-500"
                thumbClass="h-4 w-4 rounded-full bg-white shadow transition-transform checked:translate-x-4"
              />
            </SettingRow>
            <If when={appInfo().development}>
              <SettingRow title="更新提醒预览" hint="仅开发模式可见">
                <GhostButton
                  testID="settings-preview-update"
                  label="预览"
                  onPress={previewUpdateReminder}
                />
              </SettingRow>
            </If>
            <SettingRow title="项目地址" hint={PROJECT_URL} last>
              <GhostButton
                label="GitHub"
                textClass="text-red-700 dark:text-red-500"
                onPress={openProject}
              />
            </SettingRow>
          </SettingCard>

          <SettingCard title="账号">
            <SettingRow title="退出登录" hint="清除本机保存的登录状态" last>
              <DangerButton
                testID="settings-logout"
                label="退出登录"
                onPress={() => void logout()}
              />
            </SettingRow>
          </SettingCard>
        </View>
      </Scroll>
    </View>
  );
}
