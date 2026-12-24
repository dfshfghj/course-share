import { Image, openUrl, platform, Scroll, signal, Text, View, type ImageAsset, type JSX } from "nsh";
import { Input, Switch, Toggle, ToggleGroup } from "nsh/base";
import fileIcon from "../assets/icons/file.svg";
import folderOpenIcon from "../assets/icons/folder-open.svg";
import themeAutoIcon from "../assets/icons/theme-auto.svg";
import themeDarkIcon from "../assets/icons/theme-dark.svg";
import themeLightIcon from "../assets/icons/theme-light.svg";
import {
  changeTheme,
  checkForUpdate,
  config,
  ffmpegInfo,
  logout,
  saveSettings,
  showToast,
  themeMode,
  toggleAutoUpdate,
  updateBusy,
  version,
} from "./store";
import { errorMessage, rpc } from "./api";
import { C, DangerButton, GhostButton, IconButton, WarnButton } from "./ui";

const PROJECT_URL = "https://github.com/dfshfghj/course-share";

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
      if (!ok) lastSaved = "";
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
