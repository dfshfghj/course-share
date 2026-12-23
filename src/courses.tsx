import { Image, List, signal, Text, View } from "nsh";
import { Button, Tree, type TreeItem } from "nsh/base";
import chevronIcon from "../assets/icons/chevron-right.svg";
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
  LoadingLine,
  PrimaryButton,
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
function ReplayTable(props: { rows: () => Replay[]; emptyText?: string; loading?: () => boolean }) {
  return (
    <View class="flex-1 min-h-0 mx-2 pt-4">
      <View class="flex-1 min-h-0 overflow-hidden rounded-md bg-white dark:bg-slate-900">
        <View class="h-[42px] flex-none flex-row items-center border-b border-slate-200 dark:border-slate-800">
          <View class="flex-1 min-w-[160px] items-center justify-center px-2">
            <Text class="text-[15px] font-medium text-slate-900 dark:text-slate-200">标题</Text>
          </View>
          <View class="w-[210px] flex-none items-center justify-center px-2">
            <Text class="text-[15px] font-medium text-slate-900 dark:text-slate-200">时间</Text>
          </View>
          <View class="w-[220px] flex-none items-center justify-center px-2">
            <Text class="text-[15px] font-medium text-slate-900 dark:text-slate-200">教室</Text>
          </View>
          <View class="w-[210px] flex-none items-center justify-center px-2">
            <Text class="text-[15px] font-medium text-slate-900 dark:text-slate-200">操作</Text>
          </View>
        </View>
        <If
          when={props.rows().length > 0}
          else={
            <If when={!props.loading?.()}>
              <View class="flex-1 items-center justify-center p-6">
                <Text class="text-sm text-red-600 dark:text-red-400">
                  {props.emptyText ?? "没有解析到回放。"}
                </Text>
              </View>
            </If>
          }
        >
          <List
            each={props.rows()}
            keyExtractor={(item: Replay) => replayIdentity(item)}
            estimatedItemSize={48}
            style={{ flex: 1 }}
          >
            {(item, index) => {
              const replay = item();
              const state = downloadState(replay);
              return (
                <View
                  class={
                    index() % 2 === 1
                      ? "h-12 w-full flex-row items-center bg-slate-50 hover:bg-slate-200 dark:bg-slate-800/50 dark:hover:bg-slate-800"
                      : "h-12 w-full flex-row items-center bg-white hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800"
                  }
                >
                  <View class="flex-1 min-w-0 h-full justify-center px-2">
                    <Text
                      class="text-base text-slate-900 dark:text-slate-200"
                      style={{ numberOfLines: 1 }}
                    >
                      {replayTitle(replay)}
                    </Text>
                  </View>
                  <View class="w-[210px] flex-none h-full justify-center px-2">
                    <Text
                      class="text-sm text-slate-500 dark:text-slate-400"
                      style={{ numberOfLines: 1 }}
                    >
                      {replayTime(replay)}
                    </Text>
                  </View>
                  <View class="w-[220px] flex-none h-full justify-center px-2">
                    <Text
                      class="text-sm text-slate-500 dark:text-slate-400"
                      style={{ numberOfLines: 1 }}
                    >
                      {replayRoom(replay)}
                    </Text>
                  </View>
                  <View class="w-[210px] flex-none h-full flex-row items-center justify-center gap-2 px-2">
                    <SmallButton
                      label="预览"
                      tone="ghost"
                      onPress={() => void previewReplay(replay)}
                    />
                    <SmallButton
                      label={state.label}
                      tone={state.tone}
                      disabled={state.disabled}
                      onPress={() => void enqueueReplays([replay])}
                    />
                  </View>
                </View>
              );
            }}
          </List>
        </If>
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
            ? "h-9 mx-2 mt-2 flex-none flex-row items-center gap-2 rounded-md bg-blue-100 dark:bg-blue-950/50 px-2.5"
            : "h-9 mx-2 mt-2 flex-none flex-row items-center gap-2 rounded-md px-2.5 hover:bg-slate-100 active:bg-slate-100 dark:hover:bg-slate-800 dark:active:bg-slate-800"
        }
      >
        <Text
          class={
            plazaSelected()
              ? "text-sm font-semibold text-blue-600 dark:text-blue-400"
              : "text-sm text-slate-900 dark:text-slate-200"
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
        itemClass="group h-8 rounded-md hover:bg-slate-100 active:bg-slate-200 selected:bg-blue-100 dark:hover:bg-slate-800 dark:active:bg-slate-800 dark:selected:bg-blue-950/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 disabled:opacity-50"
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
                  class="size-4 tint-slate-400 transition-transform dark:tint-slate-500 group-aria-expanded:rotate-90"
                />
              </If>
              <Text
                class={
                  isSection
                    ? "flex-1 text-[13px] font-medium text-slate-500 dark:text-slate-400"
                    : "flex-1 text-sm text-slate-900 dark:text-slate-200 group-selected:font-semibold group-selected:text-blue-600 dark:group-selected:text-blue-400"
                }
                style={{ numberOfLines: 1 }}
              >
                {entry.label}
              </Text>
              <If when={entry.folder}>
                <Text class="text-[11px] text-slate-400 dark:text-slate-500">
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
                : "h-2 w-2 rounded-full bg-slate-500 dark:bg-slate-400"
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
              ? "h-8 w-8 items-center justify-center rounded-md bg-blue-100 dark:bg-blue-950/50"
              : "h-8 w-8 items-center justify-center rounded-md hover:bg-slate-100 active:bg-slate-100 dark:hover:bg-slate-800 dark:active:bg-slate-800"
          }
        >
          <Image
            src={settingsIcon}
            class={
              settingsSelected()
                ? "size-4 tint-blue-600 dark:tint-blue-400"
                : "size-4 tint-slate-500 dark:tint-slate-400"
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
            <Text class="text-xl font-bold text-slate-900 dark:text-slate-200">{heading()}</Text>
            <If when={meta().length > 0}>
              <Text class={`text-sm ${C.muted}`}>{metaText()}</Text>
            </If>
          </View>
          <Text class={`text-sm ${C.muted}`}>{`${list().length} 条回放`}</Text>
        </View>
        <View class="flex-row items-center gap-2">
          <SecondaryButton label="刷新" onPress={() => void loadFavorites()} />
          <PrimaryButton
            label="下载全部"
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
          <Text class="text-xl font-bold text-slate-900 dark:text-slate-200">
            {props.course().name}
          </Text>
          <If when={props.course().term.trim() !== ""}>
            <Text class={`text-sm ${C.muted}`}>{props.course().term}</Text>
          </If>
        </View>
        <View class="flex-row items-center gap-2">
          <SecondaryButton label="刷新" onPress={() => void refreshReplays()} />
          <PrimaryButton
            label="下载全部"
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
      class="flex-row items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 px-3 py-2.5 active:bg-slate-100 dark:active:bg-slate-800"
    >
      <View class="flex-1 gap-0.5">
        <Text
          class="text-sm font-medium text-slate-900 dark:text-slate-200"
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
      <Text class="text-sm text-slate-400 dark:text-slate-500">›</Text>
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
          class="text-sm font-semibold text-slate-900 dark:text-slate-200"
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
        <SmallButton
          label={state.label}
          tone={state.tone}
          disabled={state.disabled}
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
              class="text-base font-semibold text-slate-900 dark:text-slate-200"
              style={{ numberOfLines: 1 }}
            >
              {currentFavorite()?.courseName ?? ""}
            </Text>
            <Text class={`text-xs ${C.muted}`}>{`${list().length} 条回放`}</Text>
          </View>
        </View>
        <View class="flex-row flex-wrap items-center gap-2">
          <SmallButton label="刷新" onPress={() => void loadFavorites()} />
          <SmallButton
            label="下载全部"
            tone="primary"
            disabled={pending().length === 0}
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
              class="text-base font-semibold text-slate-900 dark:text-slate-200"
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
          <SmallButton label="刷新" onPress={() => void refreshReplays()} />
          <SmallButton
            label="下载全部"
            tone="primary"
            disabled={pending().length === 0}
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
              <Text class="text-base font-semibold text-slate-900 dark:text-slate-200">
                我的课程
              </Text>
              <SmallButton label="刷新" onPress={() => void loadCourses()} />
            </View>
          }
          footer={
            <View class="gap-2 pt-3">
              <View class="flex-row items-center justify-between">
                <Text class="text-sm font-semibold text-slate-900 dark:text-slate-200">关注</Text>
                <SmallButton label="刷新" onPress={() => void loadFavorites()} />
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
