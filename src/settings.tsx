import { Image, openUrl, Scroll, signal, Text, View, type ImageAsset } from "nsh";
import { Input, Switch, Toggle, ToggleGroup } from "nsh/base";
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
import { C, GhostButton, PrimaryButton, WarnButton } from "./ui";

const PROJECT_URL = "https://github.com/dfshfghj/course-share";

export function SettingsScreen() {
  const backend = signal(config().backend_url);
  const downloadDir = signal(config().download_dir);
  const ffmpeg = signal(config().ffmpeg);

  const save = () => {
    void saveSettings({
      backendUrl: backend(),
      downloadDir: downloadDir(),
      ffmpeg: ffmpeg(),
      autoUpdate: config().auto_update,
    });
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
        class="group size-8 items-center justify-center rounded-md hover:bg-slate-100 active:bg-slate-200 aria-pressed:bg-blue-100 dark:hover:bg-slate-800 dark:active:bg-slate-700 dark:aria-pressed:bg-blue-950/50"
      >
        <Image
          src={icon}
          class="size-4 tint-slate-600 dark:tint-slate-300 group-aria-pressed:tint-blue-600 dark:group-aria-pressed:tint-blue-400"
        />
      </Toggle>
    );
  };

  return (
    <View class="flex-1 h-full min-w-0">
      <Scroll style={{ flex: 1 }}>
        <View class="gap-4 p-6">
          <Text class="text-xl font-bold text-slate-900 dark:text-slate-200">设置</Text>

          <View class="gap-2">
            <Text class="text-lg font-bold text-slate-900 dark:text-slate-200">主题</Text>
            <ToggleGroup class="flex-row items-center gap-1" axis="horizontal">
              {themeToggle("auto", "跟随系统", themeAutoIcon)}
              {themeToggle("light", "浅色", themeLightIcon)}
              {themeToggle("dark", "深色", themeDarkIcon)}
            </ToggleGroup>
          </View>

          <View class="gap-2">
            <Text class="text-lg font-bold text-slate-900 dark:text-slate-200">参数配置</Text>
            <View class="gap-3 pl-4">
              <View class="gap-2">
                <Text class="text-base text-slate-900 dark:text-slate-200">共享后端地址</Text>
                <Input
                  testID="settings-backend"
                  value={backend()}
                  onChange={({ value }) => backend.set(value)}
                  placeholder="http://10.129.241.188:18080"
                  autoCapitalize="none"
                  autoCorrect={false}
                  class={C.input}
                  style={{ height: 34 }}
                />
              </View>
              <View class="gap-2">
                <Text class="text-base text-slate-900 dark:text-slate-200">回放下载目录</Text>
                <Input
                  testID="settings-download-dir"
                  value={downloadDir()}
                  onChange={({ value }) => downloadDir.set(value)}
                  placeholder="下载目录"
                  autoCapitalize="none"
                  autoCorrect={false}
                  class={C.input}
                  style={{ height: 34 }}
                />
              </View>
              <View class="gap-2">
                <Text class="text-base text-slate-900 dark:text-slate-200">ffmpeg 路径</Text>
                <Input
                  testID="settings-ffmpeg"
                  value={ffmpeg()}
                  onChange={({ value }) => ffmpeg.set(value)}
                  placeholder="留空自动"
                  autoCapitalize="none"
                  autoCorrect={false}
                  class={C.input}
                  style={{ height: 34 }}
                />
                <Text
                  class={
                    ffmpegMissing()
                      ? "text-sm text-red-600 dark:text-red-400"
                      : "text-sm text-slate-500 dark:text-slate-400"
                  }
                >
                  {`当前使用：${ffmpegPath()}`}
                </Text>
              </View>
              <View class="flex-row justify-end">
                <PrimaryButton testID="settings-save" label="保存设置" onPress={save} />
              </View>
            </View>
          </View>

          <View class="gap-2 pb-4">
            <Text class="text-xl font-bold text-slate-900 dark:text-slate-200">关于</Text>
            <View class="gap-2 pl-4">
              <View class="flex-row items-center gap-1">
                <Text class="text-base text-slate-900 dark:text-slate-200">当前版本: </Text>
                <Text class="text-sm text-green-700 dark:text-green-400">{`v ${version()}`}</Text>
              </View>
              <View class="flex-row items-center gap-1">
                <Text class="text-base text-slate-900 dark:text-slate-200">项目地址: </Text>
                <GhostButton
                  label={`GitHub · ${PROJECT_URL}`}
                  textClass="text-blue-600 dark:text-blue-400"
                  onPress={openProject}
                />
              </View>
              <View class="flex-row flex-wrap items-center gap-2 pt-1">
                <Switch
                  checked={config().auto_update}
                  onChange={() => void toggleAutoUpdate(!config().auto_update)}
                  class="flex-row items-center gap-2"
                  trackClass="h-5 w-9 justify-center rounded-full bg-slate-300 px-0.5 checked:bg-blue-600 dark:bg-slate-700 dark:checked:bg-blue-400"
                  thumbClass="h-4 w-4 rounded-full bg-white shadow transition-transform checked:translate-x-4"
                >
                  <Text class="text-base text-slate-900 dark:text-slate-200">自动更新</Text>
                </Switch>
                <GhostButton
                  testID="settings-check-update"
                  label={updateBusy() ? "检查中…" : "检查更新"}
                  disabled={updateBusy()}
                  onPress={() => void checkForUpdate(true)}
                />
              </View>
            </View>
          </View>

          <View class="items-center">
            <WarnButton
              testID="settings-logout"
              label="退出登录"
              class="w-32"
              onPress={() => void logout()}
            />
          </View>
        </View>
      </Scroll>
    </View>
  );
}

