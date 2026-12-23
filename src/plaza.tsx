import { Clipboard, Image, List, signal, Text, View, windowSize, type ListRef } from "nsh";
import { Button, Input, Select, type SelectEntry } from "nsh/base";
import arrowUpIcon from "../assets/icons/arrow-up.svg";
import chevronIcon from "../assets/icons/chevron-right.svg";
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
  previewShare,
  refreshPlaza,
  showToast,
  toggleStar,
} from "./store";
import {
  C,
  GhostButton,
  LoadingLine,
  PrimaryButton,
  SecondaryButton,
  SmallButton,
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
      popupClass="rounded-xl bg-white p-1 shadow-2xl dark:bg-slate-800 max-h-150"
      searchClass="h-8 w-full rounded-lg bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-500 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
      listClass="mt-1"
      groupClass="px-2.5 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500"
      itemClass="group h-9 flex-row items-center justify-between rounded-md px-2.5 text-sm text-slate-900 hover:bg-slate-100 focus:bg-slate-100 selected:bg-blue-100 selected:font-medium dark:text-slate-200 dark:hover:bg-slate-700 dark:focus:bg-slate-700 dark:selected:bg-blue-950/50"
      trigger={
        <View class="group h-9 flex-row items-center justify-between gap-2 rounded-lg bg-white px-3 hover:bg-slate-50 active:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 dark:active:bg-slate-700">
          <Text
            class="flex-1 text-sm text-slate-900 dark:text-slate-200"
            style={{ numberOfLines: 1 }}
          >
            {title()}
          </Text>
          <Image
            src={chevronIcon}
            class="size-4 rotate-90 tint-slate-500 transition-transform group-aria-expanded:-rotate-90 dark:tint-slate-400"
          />
        </View>
      }
      renderItem={(item: SelectEntry) => (
        <View class="w-full flex-row items-center justify-between gap-3">
          <Text
            class="flex-1 text-sm text-slate-900 dark:text-slate-200"
            style={{ numberOfLines: 1 }}
          >
            {item.title}
          </Text>
          <If when={item.value !== item.title && !item.value.startsWith("__all")}>
            <Text class="text-xs text-slate-400 dark:text-slate-500">{item.value}</Text>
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
    <View class="w-full max-w-[300px] h-[144px] flex-none flex-col gap-1 rounded-md border border-slate-200 hover:border-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-400 bg-white p-4">
      <View class="flex-none flex-row items-center justify-between gap-2">
        <View
          testID={`plaza-open-${props.course.course_id}`}
          class="flex-1 min-w-0"
          onPress={open}
        >
          <Text
            class="text-base font-semibold text-slate-900 dark:text-slate-200"
            style={{ numberOfLines: 1 }}
          >
            {props.course.course_name}
          </Text>
        </View>
        <GhostButton
          label={starred() ? "★" : "☆"}
          class="h-6 px-1.5"
          onPress={() => void toggleStar(props.course.key, props.course.course_name)}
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

function PlazaTable() {
  const rows = () => plazaShares();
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
          <View class="w-[360px] flex-none items-center justify-center px-2">
            <Text class="text-[15px] font-medium text-slate-900 dark:text-slate-200">操作</Text>
          </View>
        </View>
        <If
          when={rows().length > 0}
          else={
            <If
              when={!plazaDetailLoading()}
              else={<LoadingLine label="正在加载回放…" />}
            >
              <View class="h-11 items-center justify-center">
                <Text class={`text-sm ${C.muted}`}>该课程暂时没有可下载的回放。</Text>
              </View>
            </If>
          }
        >
          <List
            each={rows()}
            keyExtractor={(item: Share) => item.id || item.guid}
            estimatedItemSize={48}
            style={{ flex: 1 }}
          >
            {(item, index) => {
              const share = item();
              const copyLink = () => {
                if (!share.m3u8_url) {
                  showToast("这条分享没有媒体地址", "error");
                  return;
                }
                void Clipboard.writeText(share.m3u8_url)
                  .then(() => showToast("已复制到剪贴板", "success"))
                  .catch(() => showToast("复制失败", "error"));
              };
              const time = share.record_time.trim() || share.record_date.trim() || "—";
              const room = share.room.trim() || "—";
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
                      {share.replay_title || share.guid || "未命名回放"}
                    </Text>
                  </View>
                  <View class="w-[210px] flex-none h-full justify-center px-2">
                    <Text
                      class="text-sm text-slate-500 dark:text-slate-400"
                      style={{ numberOfLines: 1 }}
                    >
                      {time}
                    </Text>
                  </View>
                  <View class="w-[220px] flex-none h-full justify-center px-2">
                    <Text
                      class="text-sm text-slate-500 dark:text-slate-400"
                      style={{ numberOfLines: 1 }}
                    >
                      {room}
                    </Text>
                  </View>
                  <View class="w-[360px] flex-none h-full flex-row items-center justify-center gap-2 px-2">
                    <Text class={`text-sm ${C.muted}`}>{`下载 ${share.downloads}`}</Text>
                    <SmallButton
                      label="预览"
                      tone="ghost"
                      onPress={() => void previewShare(share)}
                    />
                    <SmallButton
                      label="下载"
                      tone="secondary"
                      disabled={!share.m3u8_url}
                      onPress={() => downloadShare(share)}
                    />
                    <SmallButton
                      label="复制链接"
                      tone="ghost"
                      disabled={!share.m3u8_url}
                      onPress={copyLink}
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
            <Text class="text-xl font-bold text-slate-900 dark:text-slate-200">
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
          <PrimaryButton
            label="下载全部"
            disabled={plazaShares().length === 0}
            onPress={() => downloadPlazaCourse()}
          />
          <If when={group()}>
            {(value) => (
              <GhostButton
                label={isStarred(value().key, value().course_name) ? "★" : "☆"}
                onPress={() => void toggleStar(value().key, value().course_name)}
              />
            )}
          </If>
        </View>
      </View>
      <PlazaTable />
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
              class={`${C.input} pr-16`}
              style={{ height: 32 }}
            />
            <PrimaryButton
              label="搜索"
              class="absolute right-[2px] top-[2px] h-7 px-2.5"
              onPress={() => void refreshPlaza()}
            />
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
        </If>
      </If>
      <If when={scrolled()}>
        <View class="absolute bottom-6 right-6">
          <Button
            testID="plaza-back-to-top"
            accessibilityLabel="回到顶部"
            onPress={() => listRef?.scrollToOffset({ offset: 0, animated: true })}
            class="h-10 w-10 items-center justify-center rounded-full bg-blue-600 shadow-lg hover:bg-blue-700 active:bg-blue-700 dark:bg-blue-400 dark:hover:bg-blue-300 dark:active:bg-blue-300"
          >
            <Image src={arrowUpIcon} class="size-5 tint-white dark:tint-slate-950" />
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

