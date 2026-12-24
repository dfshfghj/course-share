import { Image, List, signal, Text, View } from "nsh";
import { Button, DataTable, Tree, type DataTableColumn, type TreeItem } from "nsh/base";
import checkIcon from "../assets/icons/check.svg";
import chevronIcon from "../assets/icons/chevron-right.svg";
import downloadIcon from "../assets/icons/download.svg";
import refreshIcon from "../assets/icons/refresh-cw.svg";
import settingsIcon from "../assets/icons/settings.svg";
import type { Course, Replay } from "./api";
import { replayIdentity } from "./api";
import {
  backToCoursesList,
  collapsedTerms,
  courses,
  coursesCollapsed,
  coursesLoading,
  currentFavorite,
  downloadTasks,
  enqueueReplays,
  favoriteCourses,
  favoriteGroups,
  favoritesCollapsed,
  favoritesLoading,
  isStarred,
  loadCourses,
  loadFavorites,
  openPlaza,
  openSettings,
  previewReplay,
  refreshReplays,
  replays,
  replaysLoading,
  replaysLoadingLabel,
  selectCourse,
  selectFavorite,
  selectedCourse,
  selectedFavoriteKey,
  shareCurrentCourse,
  signedIn,
  tab,
  toggleCoursesSection,
  toggleFavoritesSection,
  toggleStar,
  toggleTerm,
  termOrder,
  type FavoriteCourseEntry,
} from "./store";
import {
  C,
  EmptyState,
  GhostButton,
  IconButton,
  LoadingLine,
  SecondaryButton,
  SmallButton,
} from "./ui";

function replayTime(replay: Replay): string {
  return replay.record_time.trim() || "—";
}

function replayRoom(replay: Replay): string {
  return replay.room.trim() || "—";
}

function replayTitle(replay: Replay): string {
  return replay.sub_title || replay.replay_id || "未命名回放";
}

function isReplayDownloaded(replay: Replay): boolean {
  if (replay.downloaded) return true;
  return downloadTasks().some((task) => task.id === replayIdentity(replay) && task.state === "done");
}

function isReplayActive(replay: Replay): boolean {
  if (replay.inProgress) return true;
  return downloadTasks().some(
    (task) =>
      task.id === replayIdentity(replay) &&
      (task.state === "queued" ||
        task.state === "downloading" ||
        task.state === "paused" ||
        task.state === "merging"),
  );
}

function downloadState(replay: Replay): {
  label: string;
  tone: "primary" | "success" | "warn";
  disabled: boolean;
} {
  if (isReplayDownloaded(replay)) {
    return { label: "已下载", tone: "success", disabled: true };
  }
  if (isReplayActive(replay)) {
    return { label: "下载中", tone: "warn", disabled: true };
  }
  if (replay.hasCache) {
    return { label: "继续下载", tone: "primary", disabled: false };
  }
  return { label: "下载", tone: "primary", disabled: false };
}

// ── Desktop table ─────────────────────────────────────────────────────────
const replayColumns: DataTableColumn[] = [
  { key: "title", title: "标题", width: 240, minWidth: 160, maxWidth: 1000, grow: 1 },
  { key: "time", title: "时间", width: 170, minWidth: 120, maxWidth: 600 },
  { key: "room", title: "教室", width: 220, minWidth: 120, maxWidth: 800 },
  {
    key: "actions",
    title: "操作",
    width: 200,
    minWidth: 180,
    maxWidth: 600,
    align: "center",
    selectable: false,
  },
];

const tableClasses = {
  root: "rounded-md bg-white dark:bg-stone-900",
  header: "border-b border-stone-200 dark:border-stone-800",
  headerCell: "px-2",
  row: "bg-white dark:bg-stone-900",
  rowOdd: "bg-stone-50 dark:bg-stone-800/50",
  rowHover: "bg-stone-200 dark:bg-stone-800",
  cell: "px-2 text-stone-900 dark:text-stone-200",
  resizeHandle: "bg-stone-300 dark:bg-stone-600",
  empty: "py-6",
};

function ReplayTable(props: { rows: () => Replay[]; emptyText?: string; loading?: () => boolean }) {
  const data = () =>
    props.rows().map((replay) => ({
      title: replayTitle(replay),
      time: replayTime(replay),
      room: replayRoom(replay),
      actions: "",
    }));
  const empty = () =>
    props.loading?.() ? (
      <View />
    ) : (
      <Text class="text-sm text-red-600 dark:text-red-500">
        {props.emptyText ?? "没有解析到回放。"}
      </Text>
    );
  const tableHeight = () => {
    const count = props.rows().length;
    return 42 + (count > 0 ? count * 48 : 96);
  };
  return (
    <View class="flex-1 min-h-0 mx-2 pt-4">
      <View
        class="overflow-hidden rounded-md bg-white dark:bg-stone-900"
        style={{ height: tableHeight(), maxHeight: "100%", flexShrink: 1 }}
      >
        <DataTable
          columns={replayColumns}
          data={data()}
          rowHeight={48}
          headerHeight={42}
          stripe
          resizableColumns
          movableColumns={false}
          rowSelectable={false}
          columnSelectable={false}
          rowHeader={false}
          scrollbar
          accessibilityLabel="回放列表"
          empty={empty()}
          class="flex-1 min-h-0"
          classes={tableClasses}
          renderHeaderCell={(header) => (
            <Text class="w-full text-center text-[15px] font-medium text-stone-900 dark:text-stone-200">
              {header.title}
            </Text>
          )}
          renderCell={(cell) => {
            if (cell.key === "actions") {
              const replay = props.rows()[cell.row];
              if (!replay) return <View />;
              const state = downloadState(replay);
              return (
                <View class="h-full flex-row items-center justify-center gap-2">
                  <SmallButton
                    testID={`replay-preview-${cell.row}`}
                    label="预览"
                    tone="ghost"
                    onPress={() => void previewReplay(replay)}
                  />
                  <IconButton
                    testID={`replay-download-${cell.row}`}
                    icon={state.label === "已下载" ? checkIcon : downloadIcon}
                    label={state.label}
                    disabled={state.disabled}
                    onPress={() => void enqueueReplays([replay])}
                  />
                </View>
              );
            }
            if (cell.key === "title") {
              return (
                <Text class="text-base text-stone-900 dark:text-stone-200">{cell.text}</Text>
              );
            }
            return <Text class="text-sm text-stone-500 dark:text-stone-400">{cell.text}</Text>;
          }}
        />
      </View>
    </View>
  );
}

// ── Desktop sidebar ───────────────────────────────────────────────────────
function groupByTerm(entries: { key: string; name: string; term: string }[]) {
  const groups = new Map<string, { key: string; name: string; term: string }[]>();
  for (const entry of entries) {
    const term = entry.term.trim() || "未知学期";
    const list = groups.get(term) ?? [];
    list.push(entry);
    groups.set(term, list);
  }
  return [...groups.entries()].sort((a, b) => {
    const left = termOrder(a[0]);
    const right = termOrder(b[0]);
    if (left[0] !== right[0]) return right[0] - left[0];
    return right[1] - left[1];
  });
}

function buildTreeItems(
  coursesList: { key: string; name: string; term: string }[],
  favoritesList: FavoriteCourseEntry[],
): TreeItem[] {
  const courseGroups = groupByTerm(coursesList);
  const favoriteGroups = groupByTerm(favoritesList);
  return [
    {
      id: "sec:courses",
      label: "我的课程",
      expandable: true,
      children: courseGroups.map(([term, entries]) => ({
        id: `term:courses:${term}`,
        label: term,
        children: entries.map((entry) => ({
          id: `course:${entry.key}`,
          label: entry.name,
        })),
      })),
    },
    {
      id: "sec:favorites",
      label: "关注",
      expandable: true,
      children: favoriteGroups.map(([term, entries]) => ({
        id: `term:favorites:${term}`,
        label: term,
        children: entries.map((entry) => ({
          id: `fav:${entry.key}`,
          label: entry.name,
        })),
      })),
    },
  ];
}

export function CoursesSidebar() {
  const expandedOverride = signal<string[] | null>(null);
  const defaultExpanded = () => {
    const ids = ["sec:courses"];
    for (const [term] of groupByTerm(
      courses().map((course) => ({ key: course.key, name: course.name, term: course.term })),
    )) {
      ids.push(`term:courses:${term}`);
    }
    return ids;
  };
  const expanded = () => expandedOverride() ?? defaultExpanded();
  const plazaSelected = () => tab() === "plaza";
  const settingsSelected = () => tab() === "settings";
  const loggedIn = () => signedIn();

  const selectedId = () => {
    if (tab() !== "courses") return null;
    const favoriteKey = selectedFavoriteKey();
    if (favoriteKey !== null) return `fav:${favoriteKey}`;
    const course = selectedCourse();
    return course ? `course:${course.key}` : null;
  };

  const countFor = (id: string): string => {
    if (id === "sec:courses") return String(courses().length);
    if (id === "sec:favorites") return String(favoriteCourses().length);
    if (id.startsWith("term:courses:")) {
      const term = id.slice("term:courses:".length);
      return String(courses().filter((course) => (course.term.trim() || "未知学期") === term).length);
    }
    if (id.startsWith("term:favorites:")) {
      const term = id.slice("term:favorites:".length);
      return String(
        favoriteCourses().filter((entry) => (entry.term.trim() || "未知学期") === term).length,
      );
    }
    return "";
  };

  const openId = (id: string) => {
    if (id.startsWith("course:")) {
      const key = id.slice("course:".length);
      const course = courses().find((item) => item.key === key);
      if (course) void selectCourse(course);
    } else if (id.startsWith("fav:")) {
      selectFavorite(id.slice("fav:".length));
    }
  };

  const onExpandedChange = (event: { expanded: string[] }) => {
    expandedOverride.set(event.expanded);
    if (
      event.expanded.includes("sec:favorites") &&
      favoriteGroups().length === 0 &&
      !favoritesLoading()
    ) {
      void loadFavorites();
    }
  };

  return (
    <View class={`w-[300px] h-full flex-none flex-col border-r ${C.border} ${C.panel}`}>
      <View
        testID="sidebar-plaza"
        onPress={() => void openPlaza()}
        class={
          plazaSelected()
            ? "h-9 mx-2 mt-2 flex-none flex-row items-center gap-2 rounded-md bg-red-100 dark:bg-red-950/50 px-2.5"
            : "h-9 mx-2 mt-2 flex-none flex-row items-center gap-2 rounded-md px-2.5 hover:bg-stone-100 active:bg-stone-100 dark:hover:bg-stone-800 dark:active:bg-stone-800"
        }
      >
        <Text
          class={
            plazaSelected()
              ? "text-sm font-semibold text-red-700 dark:text-red-500"
              : "text-sm text-stone-900 dark:text-stone-200"
          }
        >
          广场
        </Text>
      </View>

      <Tree
        items={buildTreeItems(
          courses().map((course) => ({ key: course.key, name: course.name, term: course.term })),
          favoriteCourses(),
        )}
        expanded={expanded()}
        selected={selectedId()}
        onExpandedChange={onExpandedChange}
        onSelectedChange={({ selected }) => {
          if (selected.startsWith("course:") || selected.startsWith("fav:")) openId(selected);
        }}
        onAction={({ id }) => openId(id)}
        accessibilityLabel="课程"
        class="flex-1 min-h-0"
        listClass="p-1"
        itemClass="group h-8 rounded-md hover:bg-stone-100 active:bg-stone-200 selected:bg-red-100 dark:hover:bg-stone-800 dark:active:bg-stone-800 dark:selected:bg-red-950/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-red-700 dark:focus-visible:outline-red-500 disabled:opacity-50"
        renderItem={(entry) => {
          const isSection = entry.depth === 0;
          const paddingLeft = entry.folder ? (isSection ? 8 : 24) : 46;
          return (
            <View
              class="h-8 flex-row items-center gap-1.5"
              style={{ paddingLeft, paddingRight: 8, height: 32 }}
            >
              <If when={entry.folder}>
                <Image
                  src={chevronIcon}
                  class="size-4 tint-stone-400 transition-transform dark:tint-stone-500 group-aria-expanded:rotate-90"
                />
              </If>
              <Text
                class={
                  isSection
                    ? "flex-1 text-[13px] font-medium text-stone-500 dark:text-stone-400"
                    : "flex-1 text-sm text-stone-900 dark:text-stone-200 group-selected:font-semibold group-selected:text-red-700 dark:group-selected:text-red-500"
                }
                style={{ numberOfLines: 1 }}
              >
                {entry.label}
              </Text>
              <If when={entry.folder}>
                <Text class="text-[11px] text-stone-400 dark:text-stone-500">
                  {countFor(entry.id)}
                </Text>
              </If>
            </View>
          );
        }}
      />

      <View
        class={`flex-none flex-row items-center justify-between gap-2 border-t px-4 py-3 ${C.border}`}
      >
        <View class="flex-row items-center gap-2">
          <View
            class={
              loggedIn()
                ? "h-2 w-2 rounded-full bg-green-700 dark:bg-green-400"
                : "h-2 w-2 rounded-full bg-stone-500 dark:bg-stone-400"
            }
          />
          <Text class={`text-sm ${C.muted}`}>{loggedIn() ? "已登录" : "未登录"}</Text>
        </View>
        <Button
          testID="nav-settings"
          accessibilityLabel="设置"
          onPress={openSettings}
          class={
            settingsSelected()
              ? "h-8 w-8 items-center justify-center rounded-md bg-red-100 dark:bg-red-950/50"
              : "h-8 w-8 items-center justify-center rounded-md hover:bg-stone-100 active:bg-stone-100 dark:hover:bg-stone-800 dark:active:bg-stone-800"
          }
        >
          <Image
            src={settingsIcon}
            class={
              settingsSelected()
                ? "size-4 tint-red-700 dark:tint-red-500"
                : "size-4 tint-stone-500 dark:tint-stone-400"
            }
          />
        </Button>
      </View>
    </View>
  );
}

// ── Desktop content ───────────────────────────────────────────────────────
function FavoritePane() {
  const favoriteKey = () => selectedFavoriteKey();
  const list = () => currentFavorite()?.replays ?? [];
  const pending = () =>
    list().filter((replay) => !isReplayDownloaded(replay) && !isReplayActive(replay));
  const meta = () => {
    const favorite = currentFavorite();
    return [favorite?.term ?? "", favorite?.teacher ?? ""].filter((part) => part.trim() !== "");
  };
  const heading = () => {
    const favorite = currentFavorite();
    const key = favoriteKey() ?? "";
    return favorite?.courseName ?? key.replace(/^(id|name):/, "");
  };
  const metaText = () => meta().join(" · ");

  return (
    <View class="flex-1 h-full min-w-0 flex-col">
      <View
        class={`h-20 flex-none flex-row items-center justify-between border-b px-5 py-4 ${C.border}`}
      >
        <View class="flex-row items-center gap-3">
          <View class="flex-row items-center gap-3">
            <Text class="text-xl font-bold text-stone-900 dark:text-stone-200">{heading()}</Text>
            <If when={meta().length > 0}>
              <Text class={`text-sm ${C.muted}`}>{metaText()}</Text>
            </If>
          </View>
          <Text class={`text-sm ${C.muted}`}>{`${list().length} 条回放`}</Text>
        </View>
        <View class="flex-row items-center gap-2">
          <IconButton
            icon={refreshIcon}
            label="刷新"
            tone="secondary"
            onPress={() => void loadFavorites()}
          />
          <IconButton
            testID="download-all"
            icon={downloadIcon}
            label="下载全部"
            tone="primary"
            disabled={pending().length === 0}
            onPress={() => void enqueueReplays(pending())}
          />
        </View>
      </View>
      <ReplayTable rows={list} loading={() => favoritesLoading()} emptyText="该收藏课程暂时没有可下载的回放。" />
      <If when={favoritesLoading()}>
        <LoadingLine label="正在加载收藏回放…" />
      </If>
    </View>
  );
}

function SelectedCoursePane(props: { course: () => Course }) {
  const list = () => replays();
  const pending = () =>
    list().filter((replay) => !isReplayDownloaded(replay) && !isReplayActive(replay));
  return (
    <View class="flex-1 h-full min-w-0 flex-col">
      <View class="h-20 flex-none flex-row items-center justify-between px-5 py-4">
        <View class="flex-col gap-1">
          <Text class="text-xl font-bold text-stone-900 dark:text-stone-200">
            {props.course().name}
          </Text>
          <If when={props.course().term.trim() !== ""}>
            <Text class={`text-sm ${C.muted}`}>{props.course().term}</Text>
          </If>
        </View>
        <View class="flex-row items-center gap-2">
          <IconButton
            icon={refreshIcon}
            label="刷新"
            tone="secondary"
            onPress={() => void refreshReplays()}
          />
          <IconButton
            testID="download-all"
            icon={downloadIcon}
            label="下载全部"
            tone="primary"
            disabled={pending().length === 0}
            onPress={() => void enqueueReplays(pending())}
          />
          <SecondaryButton
            label="发布到广场"
            disabled={list().length === 0}
            onPress={() => void shareCurrentCourse()}
          />
        </View>
      </View>
      <ReplayTable rows={list} loading={() => replaysLoading()} />
      <If when={replaysLoading()}>
        <LoadingLine label={replaysLoadingLabel()} />
      </If>
    </View>
  );
}

export function CoursesPane() {
  return (
    <If
      when={selectedFavoriteKey() !== null}
      else={
        <If
          when={selectedCourse()}
          else={
            <View class="flex-1 h-full items-center justify-center">
              <Text class={`text-sm ${C.muted}`}>请选择左侧课程</Text>
            </View>
          }
        >
          {(course) => <SelectedCoursePane course={course} />}
        </If>
      }
    >
      <FavoritePane />
    </If>
  );
}

// ── Mobile layout ─────────────────────────────────────────────────────────
function MobileCourseRow(props: { name: string; meta?: string; onPress: () => void }) {
  return (
    <View
      onPress={props.onPress}
      class="flex-row items-center gap-2 rounded-lg border border-stone-200 dark:border-stone-800 bg-white hover:bg-stone-100 dark:bg-stone-900 dark:hover:bg-stone-800 px-3 py-2.5 active:bg-stone-100 dark:active:bg-stone-800"
    >
      <View class="flex-1 gap-0.5">
        <Text
          class="text-sm font-medium text-stone-900 dark:text-stone-200"
          style={{ numberOfLines: 1 }}
        >
          {props.name}
        </Text>
        <If when={(props.meta ?? "") !== ""}>
          <Text class={`text-[11px] ${C.muted}`} style={{ numberOfLines: 1 }}>
            {props.meta ?? ""}
          </Text>
        </If>
      </View>
      <Text class="text-sm text-stone-400 dark:text-stone-500">›</Text>
    </View>
  );
}

function MobileReplayCard(props: { replay: Replay }) {
  const state = downloadState(props.replay);
  const meta = [props.replay.lecturer, replayTime(props.replay), replayRoom(props.replay)]
    .filter((part) => part && part.trim() !== "" && part !== "—")
    .join(" · ");
  return (
    <View class={`gap-2 rounded-lg border p-3 ${C.border} ${C.panel}`}>
      <View class="gap-1">
        <Text
          class="text-sm font-semibold text-stone-900 dark:text-stone-200"
          style={{ numberOfLines: 2 }}
        >
          {replayTitle(props.replay)}
        </Text>
        <If when={meta !== ""}>
          <Text class={`text-xs ${C.muted}`}>{meta}</Text>
        </If>
      </View>
      <View class="flex-row items-center justify-end gap-2">
        <SmallButton label="预览" tone="ghost" onPress={() => void previewReplay(props.replay)} />
        <IconButton
          icon={state.label === "已下载" ? checkIcon : downloadIcon}
          label={state.label}
          disabled={state.disabled}
          class="h-[30px] w-[30px]"
          onPress={() => void enqueueReplays([props.replay])}
        />
      </View>
    </View>
  );
}

function MobileFavoriteDetail() {
  const list = () => currentFavorite()?.replays ?? [];
  const pending = () =>
    list().filter((replay) => !isReplayDownloaded(replay) && !isReplayActive(replay));
  return (
    <View class="flex-1">
      <View class={`gap-2 border-b p-3 ${C.border} ${C.panel}`}>
        <View class="flex-row items-center gap-2">
          <SmallButton label="‹ 课程" onPress={backToCoursesList} />
          <View class="flex-1 gap-0.5">
            <Text
              class="text-base font-semibold text-stone-900 dark:text-stone-200"
              style={{ numberOfLines: 1 }}
            >
              {currentFavorite()?.courseName ?? ""}
            </Text>
            <Text class={`text-xs ${C.muted}`}>{`${list().length} 条回放`}</Text>
          </View>
        </View>
        <View class="flex-row flex-wrap items-center gap-2">
          <IconButton
            icon={refreshIcon}
            label="刷新"
            tone="secondary"
            class="h-[30px] w-[30px]"
            onPress={() => void loadFavorites()}
          />
          <IconButton
            testID="download-all"
            icon={downloadIcon}
            label="下载全部"
            tone="primary"
            disabled={pending().length === 0}
            class="h-[30px] w-[30px]"
            onPress={() => void enqueueReplays(pending())}
          />
        </View>
      </View>
      <If when={!favoritesLoading()} else={<LoadingLine label="正在加载收藏回放…" />}>
        <If
          when={list().length > 0}
          else={<EmptyState title="该收藏课程暂时没有可下载的回放。" />}
        >
          <List
            each={list()}
            keyExtractor={(item: Replay) => replayIdentity(item)}
            estimatedItemSize={110}
            style={{ flex: 1 }}
            contentStyle={{ padding: 12, gap: 8 }}
          >
            {(item) => <MobileReplayCard replay={item()} />}
          </List>
        </If>
      </If>
    </View>
  );
}

function MobileCourseDetail(props: { course: () => Course }) {
  const list = () => replays();
  const pending = () =>
    list().filter((replay) => !isReplayDownloaded(replay) && !isReplayActive(replay));
  const meta = () =>
    [props.course().teacher, props.course().term].filter(Boolean).join(" · ");
  return (
    <View class="flex-1">
      <View class={`gap-2 border-b p-3 ${C.border} ${C.panel}`}>
        <View class="flex-row items-center gap-2">
          <SmallButton label="‹ 课程" onPress={backToCoursesList} />
          <View class="flex-1 gap-0.5">
            <Text
              class="text-base font-semibold text-stone-900 dark:text-stone-200"
              style={{ numberOfLines: 1 }}
            >
              {props.course().name}
            </Text>
            <Text class={`text-xs ${C.muted}`}>{meta()}</Text>
          </View>
        </View>
        <View class="flex-row flex-wrap items-center gap-2">
          <Text class={`text-xs ${C.muted}`}>{`${list().length} 条回放`}</Text>
          <SmallButton
            label={isStarred(props.course().key, props.course().name) ? "★" : "☆"}
            onPress={() => void toggleStar(props.course().key, props.course().name)}
          />
          <IconButton
            icon={refreshIcon}
            label="刷新"
            tone="secondary"
            class="h-[30px] w-[30px]"
            onPress={() => void refreshReplays()}
          />
          <IconButton
            testID="download-all"
            icon={downloadIcon}
            label="下载全部"
            tone="primary"
            disabled={pending().length === 0}
            class="h-[30px] w-[30px]"
            onPress={() => void enqueueReplays(pending())}
          />
          <SmallButton label="发布到广场" onPress={() => void shareCurrentCourse()} />
        </View>
      </View>
      <If when={!replaysLoading()} else={<LoadingLine label={replaysLoadingLabel()} />}>
        <If when={list().length > 0} else={<EmptyState title="没有解析到回放。" />}>
          <List
            each={list()}
            keyExtractor={(item: Replay) => replayIdentity(item)}
            estimatedItemSize={110}
            style={{ flex: 1 }}
            contentStyle={{ padding: 12, gap: 8 }}
          >
            {(item) => <MobileReplayCard replay={item()} />}
          </List>
        </If>
      </If>
    </View>
  );
}

function MobileCourseList() {
  const favs = () => favoriteCourses();
  return (
    <View class="flex-1">
      <If when={!coursesLoading()} else={<LoadingLine label="加载课程列表…" />}>
        <List
          each={courses()}
          keyExtractor={(item: Course) => item.key}
          estimatedItemSize={62}
          style={{ flex: 1 }}
          contentStyle={{ padding: 12, gap: 8 }}
          empty={<EmptyState title="没有课程" />}
          header={
            <View class="flex-row items-center justify-between px-1 pb-1">
              <Text class="text-base font-semibold text-stone-900 dark:text-stone-200">
                我的课程
              </Text>
              <IconButton
                icon={refreshIcon}
                label="刷新"
                tone="secondary"
                class="h-[30px] w-[30px]"
                onPress={() => void loadCourses()}
              />
            </View>
          }
          footer={
            <View class="gap-2 pt-3">
              <View class="flex-row items-center justify-between">
                <Text class="text-sm font-semibold text-stone-900 dark:text-stone-200">关注</Text>
                <IconButton
                  icon={refreshIcon}
                  label="刷新"
                  tone="secondary"
                  class="h-[30px] w-[30px]"
                  onPress={() => void loadFavorites()}
                />
              </View>
              <If
                when={favs().length > 0}
                else={<Text class={`text-xs ${C.muted}`}>还没有关注课程</Text>}
              >
                <Each of={favs()} key={(entry: FavoriteCourseEntry) => entry.key}>
                  {(entry) => (
                    <MobileCourseRow
                      name={entry().name}
                      meta={[entry().teacher, entry().term].filter(Boolean).join(" · ")}
                      onPress={() => selectFavorite(entry().key)}
                    />
                  )}
                </Each>
              </If>
            </View>
          }
        >
          {(course) => (
            <MobileCourseRow
              name={course().name}
              meta={[course().teacher, course().term].filter(Boolean).join(" · ")}
              onPress={() => void selectCourse(course())}
            />
          )}
        </List>
      </If>
    </View>
  );
}

export function CoursesScreen() {
  return (
    <If
      when={selectedFavoriteKey() !== null}
      else={
        <If
          when={selectedCourse()}
          else={<MobileCourseList />}
        >
          {(course) => <MobileCourseDetail course={course} />}
        </If>
      }
    >
      <MobileFavoriteDetail />
    </If>
  );
}
