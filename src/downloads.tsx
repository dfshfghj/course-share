import { Canvas, Image, List, Scroll, Text, View } from "nsh";
import { Button } from "nsh/base";
import downloadIcon from "../assets/icons/download.svg";
import type { DownloadTask } from "./store";
import {
  downloadFooterOpen,
  downloadTasks,
  pauseTask,
  resumeTask,
  stopTask,
  toggleDownloadFooter,
} from "./store";
import { formatBytes } from "./api";
import { C, EmptyState, GhostButton, LoadingLine, SectionTitle, SmallButton } from "./ui";

function stateLabel(task: DownloadTask): string {
  switch (task.state) {
    case "queued":
      return "排队";
    case "downloading":
      return "下载";
    case "paused":
      return "暂停";
    case "merging":
      return "合并";
    case "done":
      return "完成";
    case "skipped":
      return "跳过";
    case "failed":
      return "失败";
  }
}

function stateColor(task: DownloadTask): string {
  switch (task.state) {
    case "queued":
      return "text-stone-500 dark:text-stone-400";
    case "downloading":
      return "text-red-700 dark:text-red-500";
    case "paused":
      return "text-amber-700 dark:text-amber-300";
    case "merging":
      return "text-amber-700 dark:text-amber-300";
    case "done":
      return "text-green-700 dark:text-green-400";
    case "skipped":
      return "text-stone-500 dark:text-stone-400";
    case "failed":
      return "text-red-600 dark:text-red-500";
  }
}

function stateFill(task: DownloadTask): string {
  switch (task.state) {
    case "downloading":
      return "bg-red-700 dark:bg-red-500";
    case "paused":
    case "merging":
      return "bg-amber-700 dark:bg-amber-300";
    case "done":
    case "skipped":
      return "bg-green-700 dark:bg-green-400";
    case "failed":
      return "bg-red-600 dark:bg-red-500";
    default:
      return "bg-stone-500 dark:bg-stone-400";
  }
}

function isActive(task: DownloadTask): boolean {
  return task.state === "queued" || task.state === "downloading" || task.state === "merging";
}

function fraction(task: DownloadTask): number {
  if (task.total > 0) return Math.max(0, Math.min(1, task.downloaded / task.total));
  if (task.state === "done" || task.state === "skipped" || task.state === "merging") return 1;
  return 0;
}

// ── Desktop download footer (old GPUI layout) ─────────────────────────────
export function DownloadFooter() {
  const active = () => downloadTasks().filter(isActive).length;
  const done = () => downloadTasks().filter((task) => task.state === "done").length;
  const skipped = () => downloadTasks().filter((task) => task.state === "skipped").length;
  const failed = () => downloadTasks().filter((task) => task.state === "failed").length;
  const summary = () =>
    active() > 0
      ? `下载中 ${active()} · 新增${done()} / 跳过${skipped()} / 失败${failed()}`
      : `新增${done()} / 跳过${skipped()} / 失败${failed()}`;

  return (
    <View class={`flex-none border-t ${C.border} ${C.panel}`}>
      <View class="flex-row items-center justify-between gap-4 px-5 py-2">
        <Text class={`flex-1 text-sm ${C.muted}`} style={{ numberOfLines: 1 }}>
          下载进度
        </Text>
        <Text class={`text-sm ${C.muted}`}>{summary()}</Text>
      </View>
      <If when={downloadTasks().length > 0}>
        <View class={`h-px w-full ${C.border}`} />
        <Scroll style={{ maxHeight: 170 }}>
          <View>
            <Each of={downloadTasks()} key={(task) => task.id}>
              {(item) => {
                const task = item;
                return (
                  <View class="h-[34px] w-full flex-row items-center gap-3 px-5">
                    <Text
                      class="w-[280px] flex-none text-sm text-stone-900 dark:text-stone-200"
                      style={{ numberOfLines: 1 }}
                    >
                      {task().title}
                    </Text>
                    <Text class={`w-10 flex-none text-sm ${stateColor(task())}`}>
                      {stateLabel(task())}
                    </Text>
                    <View class="w-[130px] flex-none h-1.5 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
                      <View
                        class={`h-full rounded-full ${stateFill(task())}`}
                        style={{ width: `${fraction(task()) * 100}%` }}
                      />
                    </View>
                    <Text
                      class={`flex-1 text-sm ${C.muted}`}
                      style={{ numberOfLines: 1 }}
                    >
                      {task().detail}
                    </Text>
                    <View class="flex-row items-center gap-1">
                      <If when={task().state === "downloading"}>
                        <GhostButton
                          label="❚❚"
                          class="h-7 px-1.5"
                          onPress={() => pauseTask(task().id)}
                        />
                      </If>
                      <If when={task().state === "paused" || task().state === "failed"}>
                        <GhostButton
                          label="▶"
                          class="h-7 px-1.5"
                          onPress={() => resumeTask(task().id)}
                        />
                      </If>
                      <If
                        when={
                          task().state === "queued" ||
                          task().state === "downloading" ||
                          task().state === "paused" ||
                          task().state === "merging"
                        }
                      >
                        <GhostButton
                          label="■"
                          class="h-7 px-1.5"
                          onPress={() => stopTask(task().id)}
                        />
                      </If>
                    </View>
                  </View>
                );
              }}
            </Each>
          </View>
        </Scroll>
      </If>
    </View>
  );
}

function downloadingCount(): number {
  return downloadTasks().filter(
    (task) => task.state === "queued" || task.state === "downloading" || task.state === "merging",
  ).length;
}

function overallProgress(): number {
  const measured = downloadTasks().filter((task) => task.total > 0 && task.state !== "failed");
  if (measured.length === 0) return 0;
  const sum = measured.reduce(
    (acc, task) => acc + Math.max(0, Math.min(1, task.downloaded / task.total)),
    0,
  );
  return sum / measured.length;
}

export function DownloadFab() {
  return (
    <View class="absolute bottom-6 right-6 z-30">
      <Button
        testID="download-fab"
        accessibilityLabel={downloadFooterOpen() ? "收起下载进度" : "展开下载进度"}
        onPress={toggleDownloadFooter}
        class="relative h-10 w-10 items-center justify-center rounded-full border border-stone-200 bg-white shadow-lg hover:bg-stone-100 active:bg-stone-200 dark:border-stone-700 dark:bg-stone-900 dark:hover:bg-stone-800 dark:active:bg-stone-700"
      >
        <Canvas
          class="pointer-events-none absolute inset-0"
          style={{ width: 38, height: 38 }}
          draw={(cx, size) => {
            const width = size.width;
            const height = size.height;
            const centerX = width / 2;
            const centerY = height / 2;
            const radius = Math.max(4, Math.min(width, height) / 2 - 1);
            cx.clearRect(0, 0, width, height);
            cx.lineWidth = 3;
            cx.lineCap = "round";
            cx.strokeStyle = "#78716c80";
            cx.beginPath();
            cx.arc(centerX, centerY, radius, 0, Math.PI * 2);
            cx.stroke();
            const progress = overallProgress();
            if (progress > 0.001) {
              cx.strokeStyle = "#c9383d";
              cx.beginPath();
              cx.arc(
                centerX,
                centerY,
                radius,
                -Math.PI / 2,
                -Math.PI / 2 + Math.PI * 2 * Math.min(1, progress),
              );
              cx.stroke();
            }
          }}
        />
        <Image src={downloadIcon} class="pointer-events-none size-5 tint-stone-700 dark:tint-stone-200" />
        <If when={downloadingCount() > 0}>
          <View class="pointer-events-none absolute -right-1 -top-1 h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-700 px-1 dark:bg-red-400">
            <Text class="text-[10px] font-semibold text-white dark:text-stone-950">
              {String(downloadingCount())}
            </Text>
          </View>
        </If>
      </Button>
    </View>
  );
}

// ── Mobile downloads screen ───────────────────────────────────────────────
function TaskCard(props: { task: () => DownloadTask }) {
  const bytes = () => {
    const task = props.task();
    if (task.total > 0) {
      return `${formatBytes(task.downloaded)} / ${formatBytes(task.total)}`;
    }
    if (task.downloaded > 0) return formatBytes(task.downloaded);
    return "";
  };
  return (
    <View class={`gap-2 rounded-lg border p-3.5 ${C.border} ${C.panel}`}>
      <View class="flex-row items-start gap-2">
        <View class="flex-1 gap-1">
          <Text
            class="text-sm font-semibold text-stone-900 dark:text-stone-200"
            style={{ numberOfLines: 2 }}
          >
            {props.task().title}
          </Text>
          <View class="flex-row flex-wrap items-center gap-2">
            <Text class={`text-xs ${stateColor(props.task())}`}>{stateLabel(props.task())}</Text>
            <If when={bytes() !== ""}>
              <Text class={`text-xs ${C.muted}`}>{bytes()}</Text>
            </If>
          </View>
        </View>
        <View class="flex-row flex-wrap items-center justify-end gap-1.5">
          <If when={isActive(props.task())}>
            <SmallButton label="暂停" onPress={() => pauseTask(props.task().id)} />
          </If>
          <If when={props.task().state === "paused" || props.task().state === "failed"}>
            <SmallButton label="继续" tone="primary" onPress={() => resumeTask(props.task().id)} />
          </If>
          <If when={props.task().state !== "done" && props.task().state !== "skipped"}>
            <SmallButton label="停止" onPress={() => stopTask(props.task().id)} />
          </If>
        </View>
      </View>
      <If when={props.task().detail !== ""}>
        <Text class={`text-xs ${C.muted}`} style={{ numberOfLines: 2 }}>
          {props.task().detail}
        </Text>
      </If>
      <View class="h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
        <View
          class={`h-full rounded-full ${stateFill(props.task())}`}
          style={{ width: `${fraction(props.task()) * 100}%` }}
        />
      </View>
    </View>
  );
}

export function DownloadsScreen() {
  const clearFinished = () => {
    downloadTasks.update((tasks) =>
      tasks.filter(
        (task) => task.state !== "done" && task.state !== "skipped" && task.state !== "failed",
      ),
    );
  };
  return (
    <View class="flex-1">
      <View class={`flex-row flex-wrap items-center gap-2 border-b p-3 ${C.border} ${C.panel}`}>
        <View class="flex-1">
          <SectionTitle title="下载任务" subtitle={`共 ${downloadTasks().length} 个任务`} />
        </View>
        <If when={downloadTasks().length > 0}>
          <SmallButton label="清理已完成" onPress={clearFinished} />
        </If>
      </View>
      <If
        when={downloadTasks().length > 0}
        else={<EmptyState title="暂无下载任务" hint="在课程或广场中点击“下载”即可加入队列" />}
      >
        <List
          each={downloadTasks()}
          keyExtractor={(item: DownloadTask) => item.id}
          estimatedItemSize={110}
          style={{ flex: 1 }}
          contentStyle={{ padding: 12, gap: 8 }}
        >
          {(task) => <TaskCard task={task} />}
        </List>
      </If>
    </View>
  );
}

export { LoadingLine };
