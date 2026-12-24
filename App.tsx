import { Image, mount, Text, View, windowSize } from "nsh";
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
  goBack,
  goForward,
  openUpdatePage,
  signedIn,
  statusText,
  switchTab,
  tab,
  toast,
  updateBusy,
  updateDismissed,
  updateInfo,
  version,
  type Tab,
} from "./src/store";
import { C, GhostButton, IconButton, PrimaryButton, ToastView } from "./src/ui";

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

function UpdateBanner() {
  const wide = () => windowSize().width >= 820;
  return (
    <If when={!updateDismissed() ? updateInfo() : null}>
      {(info) => (
        <View
          class={
            wide()
              ? "absolute z-20 bottom-6 right-20 w-[340px]"
              : "absolute z-20 bottom-20 left-3 right-3"
          }
        >
          <View class={`gap-2 rounded-md border p-4 shadow-xl ${C.border} ${C.panel}`}>
            <View class="flex-row items-center justify-between gap-2">
              <Text class="font-semibold text-stone-900 dark:text-stone-200">
                {`发现新版本 ${info().version}`}
              </Text>
              <IconButton
                icon={xIcon}
                label="关闭"
                tone="ghost"
                class="h-7 w-7"
                onPress={dismissUpdate}
              />
            </View>
            <Text class={`text-sm ${C.muted}`}>{`当前版本 v${version()}`}</Text>
            <View class="flex-row items-center justify-end gap-2">
              <GhostButton label="跳过" onPress={dismissUpdate} />
              <PrimaryButton
                label={updateBusy() ? "正在更新…" : "前往下载"}
                busy={updateBusy()}
                onPress={() => void openUpdatePage()}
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
    <View class={`flex-1 flex-col ${C.screen}`}>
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
                  <View
                    class={`flex-row items-stretch border-t ${C.border} ${C.panel}`}
                    style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
                  >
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
    minSize={{ width: 900, height: 600 }}
    titleBar={windowTitleBar}
  >
    <App />
  </Window>
));
