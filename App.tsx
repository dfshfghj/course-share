import { Image, List, mount, openUrl, Text, View, windowSize } from "nsh";
import { Button, TitleBar } from "nsh/base";
import { Window } from "nsh/desktop";
import arrowLeftIcon from "./assets/icons/arrow-left.svg";
import xIcon from "./assets/icons/x.svg";
import arrowRightIcon from "./assets/icons/arrow-right.svg";
import { LoginScreen, VerificationPanel } from "./src/login";
import { CoursesPane, CoursesScreen, CoursesSidebar } from "./src/courses";
import { PlazaScreen } from "./src/plaza";
import { DownloadFab, DownloadsScreen, DownloadFooter } from "./src/downloads";
import { SettingsScreen } from "./src/settings";
import { PlayerModal } from "./src/player";
import {
  boot,
  bootError,
  booting,
  canGoBack,
  canGoForward,
  challenge,
  dismissUpdate,
  downloadFooterOpen,
  downloadTasks,
  formatVersion,
  goBack,
  goForward,
  installUpdate,
  signedIn,
  statusText,
  switchTab,
  tab,
  toast,
  updateDismissed,
  updateInfo,
  updatePhase,
  updateProgress,
  version,
  type Tab,
} from "./src/store";
import { C, GhostButton, IconButton, PrimaryButton, ToastView } from "./src/ui";
import { formatBytes } from "./src/api";

function navItems(): { value: Tab; label: string; mark: string }[] {
  return [
    { value: "courses", label: "课程", mark: "▤" },
    { value: "plaza", label: "广场", mark: "◎" },
    { value: "downloads", label: "下载", mark: "↓" },
    { value: "settings", label: "设置", mark: "⚙" },
  ];
}

function activeDownloadCount(): number {
  return downloadTasks().filter(
    (task) =>
      task.state === "queued" ||
      task.state === "downloading" ||
      task.state === "paused" ||
      task.state === "merging",
  ).length;
}

function footerVisible(): boolean {
  return downloadTasks().some(
    (task) =>
      task.state === "queued" ||
      task.state === "downloading" ||
      task.state === "merging" ||
      task.state === "paused" ||
      task.state === "failed",
  );
}

function MobileTab(props: { value: Tab; label: string; mark: string; badge?: number }) {
  const active = () => tab() === props.value;
  return (
    <View
      testID={`nav-${props.value}`}
      onPress={() => switchTab(props.value)}
      class="flex-1 items-center justify-center gap-0.5 py-1.5"
    >
      <View class="flex-row items-center gap-1">
        <Text
          class={
            active()
              ? "text-base text-red-700 dark:text-red-500"
              : "text-base text-stone-500 dark:text-stone-400"
          }
        >
          {props.mark}
        </Text>
        <If when={(props.badge ?? 0) > 0}>
          <View class="rounded-full bg-red-700 px-1.5">
            <Text class="text-[10px] font-semibold text-white">{String(props.badge ?? 0)}</Text>
          </View>
        </If>
      </View>
      <Text
        class={
          active()
            ? "text-[11px] font-semibold text-red-700 dark:text-red-500"
            : "text-[11px] font-medium text-stone-500 dark:text-stone-400"
        }
      >
        {props.label}
      </Text>
    </View>
  );
}

const windowTitleBar = { style: "hidden" as const, height: 44 };

function TitleRow() {
  return (
    <TitleBar class={`h-11 flex-none ${C.panel}`}>
      <View class="flex-1 flex-row items-center gap-1 pl-2">
        <Button
          testID="nav-back"
          disabled={!canGoBack()}
          onPress={goBack}
          class={`${C.btnGhost} h-7 w-7 px-0`}
        >
          <Image src={arrowLeftIcon} class="size-4 tint-stone-600 dark:tint-stone-300" />
        </Button>
        <Button
          testID="nav-forward"
          disabled={!canGoForward()}
          onPress={goForward}
          class={`${C.btnGhost} h-7 w-7 px-0`}
        >
          <Image src={arrowRightIcon} class="size-4 tint-stone-600 dark:tint-stone-300" />
        </Button>
        <Text class="pl-2 text-sm font-semibold text-stone-900 dark:text-stone-200">
          Course Share
        </Text>
      </View>
    </TitleBar>
  );
}

function ChallengeModal() {
  return (
    <If when={signedIn() && challenge()}>
      <View class="absolute inset-0 z-30 items-center justify-center bg-stone-100 dark:bg-stone-950 p-4">
        <View
          class={`w-full max-w-[520px] gap-4 rounded-md border p-6 ${C.border} ${C.panel}`}
        >
          <VerificationPanel />
        </View>
      </View>
    </If>
  );
}

type ReleaseNoteLine = {
  id: string;
  kind: "heading" | "item" | "link";
  text: string;
  url?: string;
};

function stripNoteMarkdown(text: string): string {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1");
}

function parseReleaseNotes(raw: string): ReleaseNoteLine[] {
  const lines: ReleaseNoteLine[] = [];
  let index = 0;
  for (const source of raw.split(/\r?\n/)) {
    const line = source.trim();
    if (!line) continue;
    let kind: ReleaseNoteLine["kind"] = "item";
    let text = line;
    let url: string | undefined;
    if (line.startsWith("#")) {
      kind = "heading";
      text = stripNoteMarkdown(line.replace(/^#+\s*/, ""));
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      text = stripNoteMarkdown(line.slice(2).trim());
    } else {
      const link = line.match(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/);
      if (link && /完整变更|Full Changelog/i.test(line)) {
        kind = "link";
        text = "查看完整变更";
        url = link[2];
      } else {
        text = stripNoteMarkdown(line);
      }
    }
    if (!text) continue;
    lines.push({ id: `note-${index}`, kind, text, url });
    index += 1;
  }
  return lines;
}

function noteLineHeight(line: ReleaseNoteLine): number {
  if (line.kind === "heading") return 28;
  if (line.kind === "link") return 32;
  return 24;
}

function openExternalLink(url: string) {
  void openUrl(url).catch(() => {});
}

function ReleaseNoteRow(props: {
  line: () => ReleaseNoteLine;
  onOpenLink: (url: string) => void;
}) {
  const line = () => props.line();
  const breaking = () => line().kind === "heading" && line().text.includes("破坏性");
  return (
    <If
      when={line().kind === "heading"}
      else={
        <If
          when={line().kind === "link"}
          else={
            <View class="flex-row items-start gap-1.5 py-0.5">
              <Text class="text-xs leading-5 text-red-700 dark:text-red-400">•</Text>
              <Text class="flex-1 text-xs leading-5 text-stone-700 dark:text-stone-300">
                {line().text}
              </Text>
            </View>
          }
        >
          <View class="h-8 flex-row items-center">
            <GhostButton
              testID="update-compare-link"
              class="h-7 px-1"
              textClass="text-xs text-red-700 dark:text-red-400"
              label={line().text}
              onPress={() => {
                const url = line().url;
                if (url) props.onOpenLink(url);
              }}
            />
          </View>
        </If>
      }
    >
      <View class="h-7 flex-row items-center">
        <Text
          class={
            breaking()
              ? "text-xs font-semibold text-red-700 dark:text-red-400"
              : "text-xs font-semibold text-stone-900 dark:text-stone-100"
          }
        >
          {line().text}
        </Text>
      </View>
    </If>
  );
}

function ReleaseNotesView(props: { notes: string; onOpenLink: (url: string) => void }) {
  const lines = () => parseReleaseNotes(props.notes);
  const height = () => {
    const total = lines().reduce((sum, line) => sum + noteLineHeight(line), 0);
    return Math.min(200, total + 16);
  };
  return (
    <If when={lines().length > 0}>
      <View
        testID="update-notes"
        class={`overflow-hidden rounded-md border ${C.border} bg-stone-50 dark:bg-stone-900`}
        style={{ height: height() }}
      >
        <List
          each={lines()}
          keyExtractor={(line: ReleaseNoteLine) => line.id}
          estimatedItemSize={24}
          style={{ flex: 1 }}
          contentStyle={{ padding: 8, gap: 0 }}
        >
          {(line) => <ReleaseNoteRow line={line} onOpenLink={props.onOpenLink} />}
        </List>
      </View>
    </If>
  );
}

function UpdateBanner() {
  const wide = () => windowSize().width >= 820;
  const percent = () => {
    const progress = updateProgress();
    if (!progress || !progress.total || progress.total <= 0) return null;
    return Math.max(0, Math.min(100, Math.round((progress.received / progress.total) * 100)));
  };
  const progressText = () => {
    const progress = updateProgress();
    if (!progress) return "";
    const value = percent();
    return value === null ? formatBytes(progress.received) : `${value}%`;
  };
  const busy = () => updatePhase() !== "idle";
  const actionLabel = (canInstall: boolean) => {
    if (updatePhase() === "downloading") return `下载中 ${progressText()}`;
    if (updatePhase() === "installing") return "正在安装…";
    return canInstall ? "下载并更新" : "前往下载";
  };
  return (
    <If when={!updateDismissed() ? updateInfo() : null}>
      {(info) => (
        <View
          class={
            wide()
              ? "absolute z-30 bottom-6 right-20 w-[420px]"
              : "absolute z-30 bottom-20 left-3 right-3"
          }
        >
          <View class={`gap-2.5 rounded-md border p-4 shadow-xl ${C.border} ${C.panel}`}>
            <View class="flex-row items-center justify-between gap-2">
              <Text class="font-semibold text-stone-900 dark:text-stone-200">
                {`发现新版本 ${formatVersion(info().version)}`}
              </Text>
              <IconButton
                icon={xIcon}
                label="关闭"
                tone="ghost"
                class="h-7 w-7"
                disabled={busy()}
                onPress={dismissUpdate}
              />
            </View>
            <Text class={`text-sm ${C.muted}`}>{`当前版本 v${version()}`}</Text>
            <ReleaseNotesView notes={info().notes ?? ""} onOpenLink={openExternalLink} />
            <If when={busy()}>
              <View class="gap-1.5">
                <Text class={`text-xs ${C.muted}`}>
                  {updatePhase() === "downloading"
                    ? `正在下载更新… ${progressText()}`
                    : "正在安装更新，应用即将重启…"}
                </Text>
                <If when={updatePhase() === "downloading"}>
                  <View class="h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700">
                    <View
                      class="h-full rounded-full bg-red-700 dark:bg-red-400"
                      style={{ width: `${percent() ?? 8}%` }}
                    />
                  </View>
                </If>
              </View>
            </If>
            <View class="flex-row items-center justify-end gap-2">
              <GhostButton
                label={info().canInstall ? "稍后" : "跳过"}
                disabled={busy()}
                onPress={dismissUpdate}
              />
              <PrimaryButton
                testID="update-install"
                label={actionLabel(info().canInstall === true)}
                busy={busy()}
                onPress={() => void installUpdate()}
              />
            </View>
          </View>
        </View>
      )}
    </If>
  );
}

function App() {
  void boot();
  const wide = () => windowSize().width >= 820;
  const nav = navItems();

  return (
    <View
      class={`flex-1 flex-col ${C.screen}`}
      style={{
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
        paddingLeft: "env(safe-area-inset-left)",
        paddingRight: "env(safe-area-inset-right)",
      }}
    >
      <TitleRow />

      <View class="relative flex-1 min-h-0">
        <If
          when={booting()}
          else={
            <If when={bootError()}>
              {(error) => (
                <View class="flex-1 items-center justify-center gap-3 p-6">
                  <Text class="text-base font-semibold text-stone-900 dark:text-stone-200">
                    启动失败
                  </Text>
                  <Text class="text-center text-xs text-red-600 dark:text-red-500">
                    {error()}
                  </Text>
                  <PrimaryButton label="重试" onPress={() => void boot()} />
                </View>
              )}
            </If>
          }
        >
          <View class="flex-1 items-center justify-center gap-2">
            <Text class="text-xl font-bold text-stone-900 dark:text-stone-200">Course Share</Text>
            <Text class={`text-sm ${C.muted}`}>正在检查登录状态…</Text>
          </View>
        </If>

        <If when={!booting() && !bootError()}>
          <If
            when={wide()}
            else={
              <View class="flex-1 flex-col">
                <If when={!signedIn()}>
                  <LoginScreen />
                </If>
                <If when={signedIn()}>
                  <View class="flex-1 min-h-0">
                    {tab() === "courses" ? (
                      <CoursesScreen />
                    ) : tab() === "plaza" ? (
                      <PlazaScreen />
                    ) : tab() === "downloads" ? (
                      <DownloadsScreen />
                    ) : (
                      <SettingsScreen />
                    )}
                  </View>
                  <View class={`flex-row items-stretch border-t ${C.border} ${C.panel}`}>
                    <Each of={nav} key={(item) => item.value}>
                      {(item) => (
                        <MobileTab
                          value={item().value}
                          label={item().label}
                          mark={item().mark}
                          badge={item().value === "downloads" ? activeDownloadCount() : 0}
                        />
                      )}
                    </Each>
                  </View>
                </If>
              </View>
            }
          >
            <View class="flex-1 min-h-0 flex-row">
              <CoursesSidebar />
              <View class="flex-1 min-w-0 flex-col">
                <View class="relative flex-1 min-h-0">
                  <If when={!signedIn()}>
                    <LoginScreen />
                  </If>
                  <If when={signedIn()}>
                    {tab() === "plaza" ? (
                      <PlazaScreen />
                    ) : tab() === "settings" ? (
                      <SettingsScreen />
                    ) : (
                      <CoursesPane />
                    )}
                  </If>
                  <If when={signedIn() && footerVisible()}>
                    <DownloadFab />
                  </If>
                </View>
                <If when={signedIn() && footerVisible() && downloadFooterOpen()}>
                  <DownloadFooter />
                </If>
              </View>
            </View>
          </If>
        </If>
        <PlayerModal />
      </View>

      <ToastView toast={toast()} />
      <ChallengeModal />
      <UpdateBanner />
    </View>
  );
}

mount(() => (
  <Window
    id="main"
    title="Course Share"
    defaultSize={{ width: 1400, height: 900 }}
    minSize={{ width: 320, height: 360 }}
    titleBar={windowTitleBar}
  >
    <App />
  </Window>
));
