import { Clipboard, Image, List, signal, Text, View, windowSize, type ImageAsset, type ListRef } from "nsh";
import {
  Button,
  DataTable,
  Input,
  Select,
  Toggle,
  ToggleGroup,
  type DataTableColumn,
  type DataTableRef,
  type SelectEntry,
} from "nsh/base";
import arrowUpIcon from "../assets/icons/arrow-up.svg";
import chevronIcon from "../assets/icons/chevron-right.svg";
import copyIcon from "../assets/icons/copy.svg";
import downloadIcon from "../assets/icons/download.svg";
import layoutGridIcon from "../assets/icons/layout-grid.svg";
import searchIcon from "../assets/icons/search.svg";
import tableIcon from "../assets/icons/table.svg";
import type { CourseGroup, Share } from "./api";
import {
  ALL_COLLEGE,
  ALL_SCHEDULE,
  ALL_TERM,
  closePlazaCourse,
  downloadPlazaCourse,
  downloadShare,
  isStarred,
  loadMorePlaza,
  openPlazaCourse,
  plazaCollege,
  plazaCourses,
  plazaDetailLoading,
  plazaFacets,
  plazaHasMore,
  plazaLoading,
  plazaLoadingMore,
  plazaQueryInput,
  plazaSchedule,
  plazaSelected,
  plazaShares,
  plazaTerm,
  plazaTotal,
  plazaViewMode,
  previewShare,
  refreshPlaza,
  showToast,
  toggleStar,
} from "./store";
import {
  C,
  IconButton,
  LoadingLine,
  SecondaryButton,
  SmallButton,
  StarButton,
} from "./ui";

function FilterSelect(props: {
  options: { value: string; title: string }[];
  value: string;
  onChange: (value: string) => void;
  searchPlaceholder: string;
  testID?: string;
  menuWidth?: number;
}) {
  const title = () => {
    const found = props.options.find((option) => option.value === props.value);
    return found ? found.title : props.options[0]?.title ?? "";
  };
  return (
    <Select
      testID={props.testID}
      items={props.options}
      value={props.value}
      onChange={({ value }) => props.onChange(value ?? "")}
      searchable
      searchPlaceholder={props.searchPlaceholder}
      offset={6}
      placement="bottom"
      align="start"
      popupStyle={{ width: props.menuWidth ?? 260 }}
      popupClass="rounded-xl bg-white p-1 shadow-2xl dark:bg-stone-800 max-h-150"
      searchClass="h-8 w-full rounded-lg bg-stone-50 px-3 text-sm text-stone-900 placeholder:text-stone-500 dark:bg-stone-900 dark:text-stone-100 dark:placeholder:text-stone-500"
      listClass="mt-1"
      groupClass="px-2.5 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-stone-400 dark:text-stone-500"
      itemClass="group h-9 flex-row items-center justify-between rounded-md px-2.5 text-sm text-stone-900 hover:bg-stone-100 focus:bg-stone-100 selected:bg-red-100 selected:font-medium dark:text-stone-200 dark:hover:bg-stone-700 dark:focus:bg-stone-700 dark:selected:bg-red-950/50"
      trigger={
        <View class="group h-9 flex-row items-center justify-between gap-2 rounded-lg bg-white px-3 hover:bg-stone-50 active:bg-stone-100 dark:bg-stone-900 dark:hover:bg-stone-800 dark:active:bg-stone-700">
          <Text
            class="flex-1 text-sm text-stone-900 dark:text-stone-200"
            style={{ numberOfLines: 1 }}
          >
            {title()}
          </Text>
          <Image
            src={chevronIcon}
            class="size-4 rotate-90 tint-stone-500 transition-transform group-aria-expanded:-rotate-90 dark:tint-stone-400"
          />
        </View>
      }
      renderItem={(item: SelectEntry) => (
        <View class="w-full flex-row items-center justify-between gap-3">
          <Text
            class="flex-1 text-sm text-stone-900 dark:text-stone-200"
            style={{ numberOfLines: 1 }}
          >
            {item.title}
          </Text>
          <If when={item.value !== item.title && !item.value.startsWith("__all")}>
            <Text class="text-xs text-stone-400 dark:text-stone-500">{item.value}</Text>
          </If>
        </View>
      )}
    />
  );
}

function scheduleLabel(value: string): string {
  const found = plazaFacets().schedule_types.find((option) => option.value === value);
  return found ? found.label : value;
}

function PlazaCard(props: { course: CourseGroup }) {
  const starred = () => isStarred(props.course.key, props.course.course_name);
  const meta = () =>
    [props.course.term, props.course.teacher].filter((part) => part && part.trim() !== "").join(" · ");
  const details = () =>
    [
      props.course.college,
      props.course.credits ? `${props.course.credits} 学分` : "",
      props.course.course_type,
      scheduleLabel(props.course.schedule_type),
    ]
      .filter((part) => part && part.trim() !== "")
      .join(" · ");

  const open = () => void openPlazaCourse(props.course);

  return (
    <View class="w-full max-w-[300px] h-[144px] flex-none flex-col gap-1 rounded-md border border-stone-200 hover:border-red-700 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-red-500 bg-white p-4">
      <View class="flex-none flex-row items-center justify-between gap-2">
        <View
          testID={`plaza-open-${props.course.course_id}`}
          class="flex-1 min-w-0"
          onPress={open}
        >
          <Text
            class="text-base font-semibold text-stone-900 dark:text-stone-200"
            style={{ numberOfLines: 1 }}
          >
            {props.course.course_name}
          </Text>
        </View>
        <StarButton
          starred={starred}
          class="h-6 w-6"
          onPress={() =>
            void toggleStar(props.course.key, props.course.course_name, {
              term: props.course.term,
              teacher: props.course.teacher,
            })
          }
        />
      </View>
      <View class="flex-1 gap-1" onPress={open}>
        <If when={meta() !== ""}>
          <Text class={`text-sm ${C.muted}`} style={{ numberOfLines: 1 }}>
            {meta()}
          </Text>
        </If>
        <If when={details() !== ""}>
          <Text class={`text-sm ${C.muted}`} style={{ numberOfLines: 1 }}>
            {details()}
          </Text>
        </If>
      </View>
      <View class="flex-none" onPress={open}>
        <Text class={`text-sm ${C.muted}`}>{`${props.course.count} 条回放`}</Text>
      </View>
    </View>
  );
}

const plazaReplayColumns: DataTableColumn[] = [
  { key: "title", title: "标题", width: 240, minWidth: 160, maxWidth: 1000, grow: 1 },
  { key: "time", title: "时间", width: 160, minWidth: 120, maxWidth: 600 },
  { key: "room", title: "教室", width: 180, minWidth: 120, maxWidth: 800 },
  {
    key: "downloads",
    title: "下载",
    width: 70,
    minWidth: 60,
    maxWidth: 200,
    align: "center",
    selectable: false,
  },
  {
    key: "actions",
    title: "操作",
    width: 230,
    minWidth: 200,
    maxWidth: 700,
    align: "center",
    selectable: false,
  },
];

const plazaTableClasses = {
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

function PlazaTable() {
  const rows = () => plazaShares();
  const data = () =>
    rows().map((share) => ({
      title: share.replay_title || share.guid || "未命名回放",
      time: share.record_time.trim() || share.record_date.trim() || "—",
      room: share.room.trim() || "—",
      downloads: String(share.downloads),
      actions: "",
    }));
  const empty = () =>
    plazaDetailLoading() ? (
      <LoadingLine label="正在加载回放…" />
    ) : (
      <Text class={`text-sm ${C.muted}`}>该课程暂时没有可下载的回放。</Text>
    );
  const tableHeight = () => {
    const count = rows().length;
    return 42 + (count > 0 ? count * 48 : 96);
  };
  return (
    <View class="flex-1 min-h-0 flex-col mx-2 pt-4">
      <View
        class="overflow-hidden rounded-md bg-white dark:bg-stone-900"
        style={{ height: tableHeight(), maxHeight: "100%", flexShrink: 1 }}
      >
        <DataTable
          columns={plazaReplayColumns}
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
          accessibilityLabel="广场回放列表"
          empty={empty()}
          class="flex-1 min-h-0"
          classes={plazaTableClasses}
          renderHeaderCell={(header) => (
            <Text class="w-full text-center text-[15px] font-medium text-stone-900 dark:text-stone-200">
              {header.title}
            </Text>
          )}
          renderCell={(cell) => {
            if (cell.key === "downloads") {
              return (
                <Text class="w-full text-center text-sm text-stone-500 dark:text-stone-400">
                  {cell.text}
                </Text>
              );
            }
            if (cell.key === "actions") {
              const share = rows()[cell.row];
              if (!share) return <View />;
              const copyLink = () => {
                if (!share.m3u8_url) {
                  showToast("这条分享没有媒体地址", "error");
                  return;
                }
                void Clipboard.writeText(share.m3u8_url)
                  .then(() => showToast("已复制到剪贴板", "success"))
                  .catch(() => showToast("复制失败", "error"));
              };
              return (
                <View class="h-full flex-row items-center justify-center gap-2">
                  <SmallButton
                    label="预览"
                    tone="ghost"
                    onPress={() => void previewShare(share)}
                  />
                  <IconButton
                    testID={`plaza-download-${cell.row}`}
                    icon={downloadIcon}
                    label="下载"
                    disabled={!share.m3u8_url}
                    onPress={() => downloadShare(share)}
                  />
                  <IconButton
                    testID={`plaza-copy-link-${cell.row}`}
                    icon={copyIcon}
                    label="复制链接"
                    tone="ghost"
                    disabled={!share.m3u8_url}
                    onPress={copyLink}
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

function PlazaDetail() {
  const group = () => plazaSelected();
  const meta = () => {
    const current = group();
    if (!current) return "";
    return [
      current.term,
      current.teacher,
      current.college,
      current.credits ? `${current.credits} 学分` : "",
      current.course_type,
      scheduleLabel(current.schedule_type),
    ]
      .filter((part) => part && part.trim() !== "")
      .join(" · ");
  };

  return (
    <View class="flex-1 h-full min-w-0 flex-col">
      <View class="h-16 flex-none flex-row items-center justify-between px-5 py-4">
        <View class="flex-col gap-1">
          <View class="flex-row items-center gap-3">
            <If when={windowSize().width < 820}>
              <SmallButton label="‹ 广场" onPress={closePlazaCourse} />
            </If>
            <Text class="text-xl font-bold text-stone-900 dark:text-stone-200">
              {group()?.course_name ?? ""}
            </Text>
            <Text class={`text-sm ${C.muted}`}>{`${group()?.count ?? 0} 条回放`}</Text>
          </View>
          <If when={meta() !== ""}>
            <Text class={`text-sm ${C.muted}`} style={{ numberOfLines: 1 }}>
              {meta()}
            </Text>
          </If>
        </View>
        <View class="flex-row items-center gap-2">
          <IconButton
            testID="plaza-download-all"
            icon={downloadIcon}
            label="下载全部"
            tone="primary"
            disabled={plazaShares().length === 0}
            onPress={() => downloadPlazaCourse()}
          />
          <If when={group()}>
            {(value) => (
              <StarButton
                starred={() => isStarred(value().key, value().course_name)}
                onPress={() => {
                  const course = value();
                  void toggleStar(course.key, course.course_name, {
                    term: course.term,
                    teacher: course.teacher,
                  });
                }}
              />
            )}
          </If>
        </View>
      </View>
      <PlazaTable />
    </View>
  );
}

const plazaCourseColumns: DataTableColumn[] = [
  { key: "title", title: "课程", width: 220, minWidth: 180, maxWidth: 1000, grow: 1 },
  { key: "term", title: "学期", width: 160, minWidth: 120, maxWidth: 600 },
  { key: "teacher", title: "教师", width: 130, minWidth: 100, maxWidth: 400 },
  { key: "college", title: "学院", width: 150, minWidth: 100, maxWidth: 600 },
  { key: "credits", title: "学分", width: 65, minWidth: 60, maxWidth: 200, align: "center" },
  { key: "courseType", title: "类型", width: 95, minWidth: 70, maxWidth: 300 },
  { key: "schedule", title: "课表", width: 100, minWidth: 80, maxWidth: 400 },
  { key: "count", title: "回放", width: 70, minWidth: 60, maxWidth: 200, align: "center" },
  {
    key: "actions",
    title: "收藏",
    width: 70,
    minWidth: 60,
    maxWidth: 200,
    align: "center",
    selectable: false,
  },
];

function PlazaCoursesTable() {
  const scrolled = signal(false);
  let tableRef: DataTableRef | null = null;
  const rows = () => plazaCourses();
  const data = () =>
    rows().map((course) => ({
      title: course.course_name,
      term: course.term,
      teacher: course.teacher,
      college: course.college,
      credits: course.credits,
      courseType: course.course_type,
      schedule: scheduleLabel(course.schedule_type),
      count: String(course.count),
      actions: "",
    }));
  const tableHeight = () => {
    const count = rows().length;
    return 42 + (count > 0 ? count * 48 : 96);
  };
  return (
    <View class="relative flex-1 min-h-0 flex-col">
      <View class="flex-1 min-h-0 flex-col mx-2 pt-4">
        <View
          class="overflow-hidden rounded-md bg-white dark:bg-stone-900"
          style={{ height: tableHeight(), maxHeight: "100%", flexShrink: 1 }}
        >
          <DataTable
            columns={plazaCourseColumns}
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
            hasMore={plazaHasMore()}
            loadMoreThreshold={8}
            onLoadMore={() => void loadMorePlaza()}
            accessibilityLabel="广场课程列表"
            empty={
              <Text class={`text-sm ${C.muted}`}>
                广场暂时没有分享。可在“课程”里点击“发布到广场”。
              </Text>
            }
            class="flex-1 min-h-0"
            classes={plazaTableClasses}
            ref={(node) => {
              tableRef = node;
            }}
            onVisibleRowsChange={({ range }) => {
              const next = range.start > 0;
              if (next !== scrolled()) scrolled.set(next);
            }}
            onRowPress={(event) => {
              const course = rows()[event.row];
              if (course) void openPlazaCourse(course);
            }}
            renderHeaderCell={(header) => (
              <Text class="w-full text-center text-[15px] font-medium text-stone-900 dark:text-stone-200">
                {header.title}
              </Text>
            )}
            renderCell={(cell) => {
              if (cell.key === "actions") {
                const course = rows()[cell.row];
                if (!course) return <View />;
                return (
                  <View class="h-full flex-row items-center justify-center">
                    <StarButton
                      starred={() => isStarred(course.key, course.course_name)}
                      class="h-6 w-6"
                      onPress={() =>
                        void toggleStar(course.key, course.course_name, {
                          term: course.term,
                          teacher: course.teacher,
                        })
                      }
                    />
                  </View>
                );
              }
              if (cell.key === "title") {
                return (
                  <Text class="text-base text-stone-900 dark:text-stone-200">{cell.text}</Text>
                );
              }
              if (cell.key === "credits" || cell.key === "count") {
                return (
                  <Text class="w-full text-center text-sm text-stone-500 dark:text-stone-400">
                    {cell.text}
                  </Text>
                );
              }
              return <Text class="text-sm text-stone-500 dark:text-stone-400">{cell.text}</Text>;
            }}
          />
        </View>
      </View>
      <If when={scrolled()}>
        <View class="absolute bottom-20 right-6">
          <Button
            testID="plaza-back-to-top"
            accessibilityLabel="回到顶部"
            onPress={() => tableRef?.scrollToRow(0, true)}
            class="h-10 w-10 items-center justify-center rounded-full bg-red-700 shadow-lg hover:bg-red-800 active:bg-red-800 dark:bg-red-500 dark:hover:bg-red-300 dark:active:bg-red-300"
          >
            <Image src={arrowUpIcon} class="size-5 tint-white dark:tint-stone-950" />
          </Button>
        </View>
      </If>
    </View>
  );
}

function PlazaGrid() {
  const scrolled = signal(false);
  let listRef: ListRef | null = null;
  const columns = () => {
    const width = windowSize().width;
    if (width < 820) return 1;
    const available = Math.max(0, width - 300 - 48 - 16);
    return Math.max(1, Math.floor((available + 16) / 316));
  };
  const termOptions = () => [
    { value: ALL_TERM, title: "全部学期" },
    ...plazaFacets().terms.map((term) => ({ value: term, title: term })),
  ];
  const collegeOptions = () => [
    { value: ALL_COLLEGE, title: "全部学院" },
    ...plazaFacets().colleges.map((college) => ({ value: college, title: college })),
  ];
  const scheduleOptions = () => [
    { value: ALL_SCHEDULE, title: "全部课表" },
    ...plazaFacets().schedule_types.map((option) => ({ value: option.value, title: option.label })),
  ];
  const onTerm = (value: string) => {
    plazaTerm.set(value || ALL_TERM);
    void refreshPlaza();
  };
  const onCollege = (value: string) => {
    plazaCollege.set(value || ALL_COLLEGE);
    void refreshPlaza();
  };
  const onSchedule = (value: string) => {
    plazaSchedule.set(value || ALL_SCHEDULE);
    void refreshPlaza();
  };

  return (
    <View class="relative flex-1 h-full min-w-0 flex-col">
      <View class={`min-h-16 flex-none border-b px-5 py-2 ${C.border}`}>
        <View class="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center md:justify-center">
          <View class="w-full md:w-[172px] md:flex-none">
            <FilterSelect
              testID="plaza-term"
              options={termOptions()}
              value={plazaTerm() || ALL_TERM}
              onChange={onTerm}
              searchPlaceholder="搜索学期…"
              menuWidth={280}
            />
          </View>
          <View class="w-full md:w-[160px] md:flex-none">
            <FilterSelect
              testID="plaza-college"
              options={collegeOptions()}
              value={plazaCollege() || ALL_COLLEGE}
              onChange={onCollege}
              searchPlaceholder="搜索学院…"
              menuWidth={260}
            />
          </View>
          <View class="w-full md:w-[150px] md:flex-none">
            <FilterSelect
              testID="plaza-schedule"
              options={scheduleOptions()}
              value={plazaSchedule() || ALL_SCHEDULE}
              onChange={onSchedule}
              searchPlaceholder="搜索课表…"
              menuWidth={230}
            />
          </View>
          <View class="relative w-full md:w-[300px] md:flex-none">
            <Input
              testID="plaza-search"
              value={plazaQueryInput()}
              onChange={({ value }) => plazaQueryInput.set(value)}
              onSubmit={() => void refreshPlaza()}
              placeholder="搜索课程或教师"
              returnKeyType="search"
              class={`${C.input} pr-10`}
              style={{ height: 32 }}
            />
            <IconButton
              testID="plaza-search-submit"
              icon={searchIcon}
              label="搜索"
              tone="primary"
              class="absolute right-[2px] top-[2px] h-7 w-7 px-0"
              onPress={() => void refreshPlaza()}
            />
          </View>
          <View class="flex-row items-center">
            <ToggleGroup class="flex-row items-center gap-1" axis="horizontal">
              <Toggle
                testID="plaza-view-cards"
                pressed={plazaViewMode() === "cards"}
                accessibilityLabel="卡片视图"
                onChange={({ pressed }) => {
                  if (pressed) plazaViewMode.set("cards");
                }}
                class="group h-8 w-8 items-center justify-center rounded-md hover:bg-stone-100 active:bg-stone-200 aria-pressed:bg-red-100 dark:hover:bg-stone-800 dark:active:bg-stone-700 dark:aria-pressed:bg-red-950/50"
              >
                <Image
                  src={layoutGridIcon}
                  class="size-4 tint-stone-600 dark:tint-stone-300 group-aria-pressed:tint-red-700 dark:group-aria-pressed:tint-red-500"
                />
              </Toggle>
              <Toggle
                testID="plaza-view-table"
                pressed={plazaViewMode() === "table"}
                accessibilityLabel="列表视图"
                onChange={({ pressed }) => {
                  if (pressed) plazaViewMode.set("table");
                }}
                class="group h-8 w-8 items-center justify-center rounded-md hover:bg-stone-100 active:bg-stone-200 aria-pressed:bg-red-100 dark:hover:bg-stone-800 dark:active:bg-stone-700 dark:aria-pressed:bg-red-950/50"
              >
                <Image
                  src={tableIcon}
                  class="size-4 tint-stone-600 dark:tint-stone-300 group-aria-pressed:tint-red-700 dark:group-aria-pressed:tint-red-500"
                />
              </Toggle>
            </ToggleGroup>
          </View>
        </View>
      </View>
      <If when={!plazaLoading()} else={<LoadingLine label="加载广场…" />}>
        <If
          when={plazaCourses().length > 0}
          else={
            <View class="flex-1 items-center justify-center">
              <Text class={`text-sm ${C.muted}`}>
                广场暂时没有分享。可在“课程”里点击“发布到广场”。
              </Text>
            </View>
          }
        >
          <If
            when={plazaViewMode() === "table"}
            else={
              <List
                each={plazaCourses()}
                keyExtractor={(item: CourseGroup) => item.key}
            numColumns={columns()}
            estimatedItemSize={160}
            style={{ flex: 1 }}
            ref={(node) => {
              listRef = node;
            }}
            onScroll={(event) => {
              const next = event.offset.y > 4;
              if (next !== scrolled()) scrolled.set(next);
            }}
            contentStyle={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 8, gap: 16 }}
            onLoadMore={() => void loadMorePlaza()}
            footer={
              <View class="h-11 w-full items-center justify-center">
                <If
                  when={plazaLoadingMore()}
                  else={
                    <If
                      when={plazaHasMore()}
                      else={
                        <Text class={`text-sm ${C.muted}`}>
                          {`已加载全部 ${plazaTotal()} 门课程`}
                        </Text>
                      }
                    >
                      <SecondaryButton label="加载更多" onPress={() => void loadMorePlaza()} />
                    </If>
                  }
                >
                  <Text class={`text-sm ${C.muted}`}>加载更多…</Text>
                </If>
              </View>
            }
              >
                {(item) => (
                  <View class="w-full items-center">
                    <PlazaCard course={item()} />
                  </View>
                )}
              </List>
            }
          >
            <PlazaCoursesTable />
          </If>
        </If>
      </If>
      <If when={plazaViewMode() !== "table" && scrolled()}>
        <View class="absolute bottom-20 right-6">
          <Button
            testID="plaza-back-to-top"
            accessibilityLabel="回到顶部"
            onPress={() => listRef?.scrollToOffset({ offset: 0, animated: true })}
            class="h-10 w-10 items-center justify-center rounded-full bg-red-700 shadow-lg hover:bg-red-800 active:bg-red-800 dark:bg-red-500 dark:hover:bg-red-300 dark:active:bg-red-300"
          >
            <Image src={arrowUpIcon} class="size-5 tint-white dark:tint-stone-950" />
          </Button>
        </View>
      </If>
    </View>
  );
}

export function PlazaScreen() {
  if (plazaCourses().length === 0 && !plazaSelected() && !plazaLoading()) {
    void refreshPlaza();
  }
  return (
    <If when={plazaSelected()} else={<PlazaGrid />}>
      <PlazaDetail />
    </If>
  );
}
