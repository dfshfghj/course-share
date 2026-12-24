import { Image, Text, View, type ImageAsset, type JSX } from "nsh";
import { Button } from "nsh/base";
import starFilledIcon from "../assets/icons/star-filled.svg";
import starIcon from "../assets/icons/star.svg";
import type { ToastMessage } from "./store";

export const C = {
  screen: "flex-1 bg-stone-100 dark:bg-stone-950 text-stone-900 dark:text-stone-200",
  panel: "bg-white dark:bg-stone-900",
  border: "border-stone-200 dark:border-stone-800",
  muted: "text-stone-500 dark:text-stone-400",
  faint: "text-stone-400 dark:text-stone-500",
  primarySoft: "bg-red-100 dark:bg-red-950/50",
  input:
    "w-full rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-3 text-sm text-stone-900 dark:text-stone-200 placeholder:text-stone-400 dark:placeholder:text-stone-500",
  btnPrimary:
    "h-8 items-center justify-center rounded-md bg-red-700 px-3 hover:bg-red-800 active:bg-red-800 disabled:opacity-40 dark:bg-red-500 dark:hover:bg-red-300 dark:active:bg-red-300",
  btnPrimaryText: "text-sm font-medium text-white dark:text-stone-950",
  btnSecondary:
    "h-8 items-center justify-center rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-3 hover:bg-stone-100 active:bg-stone-100 dark:hover:bg-stone-800 dark:active:bg-stone-800 disabled:opacity-40",
  btnSecondaryText: "text-sm font-medium text-stone-900 dark:text-stone-200",
  btnGhost:
    "h-8 items-center justify-center rounded-md px-2.5 hover:bg-stone-100 active:bg-stone-100 dark:hover:bg-stone-800 dark:active:bg-stone-800 disabled:opacity-40",
  btnGhostText: "text-sm font-medium text-stone-900 dark:text-stone-200",
  btnWarn:
    "h-8 items-center justify-center rounded-md bg-amber-700 px-3 hover:bg-amber-800 active:bg-amber-800 disabled:opacity-40 dark:bg-amber-300 dark:hover:bg-amber-400 dark:active:bg-amber-400",
  btnWarnText: "text-sm font-medium text-white dark:text-amber-950",
  btnDanger:
    "h-8 items-center justify-center rounded-md bg-red-600 px-3 hover:bg-red-700 active:bg-red-700 disabled:opacity-40 dark:bg-red-500 dark:hover:bg-red-500 dark:active:bg-red-500",
  btnDangerText: "text-sm font-medium text-white dark:text-red-950",
};

export function PrimaryButton(props: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  testID?: string;
  class?: string;
}) {
  return (
    <Button
      testID={props.testID}
      onPress={props.onPress}
      disabled={props.disabled || props.busy}
      busy={props.busy}
      class={`${C.btnPrimary} ${props.class ?? ""}`}
    >
      <Text class={C.btnPrimaryText}>{props.label}</Text>
    </Button>
  );
}

export function SecondaryButton(props: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  testID?: string;
  class?: string;
}) {
  return (
    <Button
      testID={props.testID}
      onPress={props.onPress}
      disabled={props.disabled || props.busy}
      busy={props.busy}
      class={`${C.btnSecondary} ${props.class ?? ""}`}
    >
      <Text class={C.btnSecondaryText}>{props.label}</Text>
    </Button>
  );
}

export function GhostButton(props: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
  class?: string;
  textClass?: string;
}) {
  return (
    <Button
      testID={props.testID}
      onPress={() => props.onPress?.()}
      disabled={props.disabled}
      class={`${C.btnGhost} ${props.class ?? ""}`}
    >
      <Text class={`${C.btnGhostText} ${props.textClass ?? ""}`}>{props.label}</Text>
    </Button>
  );
}

export function DangerButton(props: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <Button
      testID={props.testID}
      onPress={props.onPress}
      disabled={props.disabled}
      class={C.btnDanger}
    >
      <Text class={C.btnDangerText}>{props.label}</Text>
    </Button>
  );
}

export function WarnButton(props: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
  class?: string;
}) {
  return (
    <Button
      testID={props.testID}
      onPress={props.onPress}
      disabled={props.disabled}
      class={`${C.btnWarn} ${props.class ?? ""}`}
    >
      <Text class={C.btnWarnText}>{props.label}</Text>
    </Button>
  );
}

export function SmallButton(props: {
  label: string;
  onPress: () => void;
  tone?: "primary" | "secondary" | "ghost" | "success" | "warn" | "danger";
  disabled?: boolean;
  testID?: string;
}) {
  const tone = props.tone ?? "secondary";
  const cls =
    tone === "primary"
      ? "h-[30px] items-center justify-center rounded-md bg-red-700 px-2.5 hover:bg-red-800 active:bg-red-800 disabled:opacity-40 dark:bg-red-500 dark:hover:bg-red-300 dark:active:bg-red-300"
      : tone === "success"
        ? "h-[30px] items-center justify-center rounded-md bg-green-700 px-2.5 hover:bg-green-800 disabled:opacity-40 dark:bg-green-400 dark:hover:bg-green-500"
        : tone === "warn"
          ? "h-[30px] items-center justify-center rounded-md bg-amber-700 px-2.5 hover:bg-amber-800 disabled:opacity-40 dark:bg-amber-300 dark:hover:bg-amber-400"
          : tone === "danger"
            ? "h-[30px] items-center justify-center rounded-md bg-red-600 px-2.5 hover:bg-red-700 active:bg-red-700 disabled:opacity-40 dark:bg-red-500 dark:hover:bg-red-500"
            : tone === "ghost"
              ? "h-[30px] items-center justify-center rounded-md px-2 hover:bg-stone-100 active:bg-stone-100 dark:hover:bg-stone-800 dark:active:bg-stone-800 disabled:opacity-40"
              : "h-[30px] items-center justify-center rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-2.5 hover:bg-stone-100 active:bg-stone-100 dark:hover:bg-stone-800 dark:active:bg-stone-800 disabled:opacity-40";
  const text =
    tone === "secondary" || tone === "ghost"
      ? "text-[13px] font-medium text-stone-900 dark:text-stone-200"
      : tone === "success"
        ? "text-[13px] font-medium text-white dark:text-green-950"
        : tone === "warn"
          ? "text-[13px] font-medium text-white dark:text-amber-950"
          : "text-[13px] font-medium text-white dark:text-stone-950";
  return (
    <Button testID={props.testID} onPress={props.onPress} disabled={props.disabled} class={cls}>
      <Text class={text}>{props.label}</Text>
    </Button>
  );
}

export function IconButton(props: {
  icon: ImageAsset;
  label: string;
  onPress: () => void;
  tone?: "primary" | "secondary" | "ghost" | "success" | "warn" | "danger";
  disabled?: boolean;
  testID?: string;
  class?: string;
  iconClass?: string;
}) {
  const tone = props.tone ?? "ghost";
  const bg =
    tone === "primary"
      ? "bg-red-700 hover:bg-red-800 active:bg-red-800 disabled:opacity-40 dark:bg-red-500 dark:hover:bg-red-300 dark:active:bg-red-300"
      : tone === "success"
        ? "bg-green-700 hover:bg-green-800 disabled:opacity-40 dark:bg-green-400 dark:hover:bg-green-500"
        : tone === "warn"
          ? "bg-amber-700 hover:bg-amber-800 disabled:opacity-40 dark:bg-amber-300 dark:hover:bg-amber-400"
          : tone === "danger"
            ? "bg-red-600 hover:bg-red-700 disabled:opacity-40 dark:bg-red-500 dark:hover:bg-red-500"
            : tone === "secondary"
              ? "border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:bg-stone-100 active:bg-stone-100 dark:hover:bg-stone-800 dark:active:bg-stone-800 disabled:opacity-40"
              : "hover:bg-stone-100 active:bg-stone-100 dark:hover:bg-stone-800 dark:active:bg-stone-800 disabled:opacity-40";
  const filled = tone === "primary" || tone === "success" || tone === "warn" || tone === "danger";
  const defaultIcon = filled
    ? "size-4 tint-white dark:tint-stone-950"
    : "size-4 tint-stone-600 dark:tint-stone-300";
  return (
    <Button
      testID={props.testID}
      accessibilityLabel={props.label}
      onPress={props.onPress}
      disabled={props.disabled}
      class={`h-8 w-8 items-center justify-center rounded-md ${bg} ${props.class ?? ""}`}
    >
      <Image src={props.icon} class={props.iconClass ?? defaultIcon} />
    </Button>
  );
}

export function StarButton(props: {
  starred: () => boolean;
  onPress: () => void;
  testID?: string;
  class?: string;
}) {
  return (
    <Button
      testID={props.testID}
      accessibilityLabel={props.starred() ? "取消关注" : "关注课程"}
      onPress={props.onPress}
      class={`h-8 w-8 items-center justify-center rounded-md hover:bg-stone-100 active:bg-stone-100 dark:hover:bg-stone-800 dark:active:bg-stone-800 ${props.class ?? ""}`}
    >
      <Image
        src={props.starred() ? starFilledIcon : starIcon}
        class={
          props.starred()
            ? "size-4 tint-amber-500"
            : "size-4 tint-stone-500 dark:tint-stone-400"
        }
      />
    </Button>
  );
}

export function Badge(props: { label: string; tone?: "gray" | "blue" | "green" | "amber" | "red" }) {
  const tone = props.tone ?? "gray";
  const cls =
    tone === "blue"
      ? "rounded-full bg-red-100 dark:bg-red-950/50 px-2 py-0.5"
      : tone === "green"
        ? "rounded-full bg-green-100 dark:bg-green-950 px-2 py-0.5"
        : tone === "amber"
          ? "rounded-full bg-amber-100 dark:bg-amber-950 px-2 py-0.5"
          : tone === "red"
            ? "rounded-full bg-red-100 dark:bg-red-950 px-2 py-0.5"
            : "rounded-full bg-stone-100 dark:bg-stone-800 px-2 py-0.5";
  const text =
    tone === "blue"
      ? "text-[11px] font-medium text-red-700 dark:text-red-500"
      : tone === "green"
        ? "text-[11px] font-medium text-green-700 dark:text-green-400"
        : tone === "amber"
          ? "text-[11px] font-medium text-amber-700 dark:text-amber-300"
          : tone === "red"
            ? "text-[11px] font-medium text-red-600 dark:text-red-500"
            : "text-[11px] font-medium text-stone-500 dark:text-stone-400";
  return (
    <View class={cls}>
      <Text class={text}>{props.label}</Text>
    </View>
  );
}

export function Field(props: { label: string; hint?: string; children?: JSX.Element }) {
  return (
    <View class="gap-2">
      <Text class="text-sm text-stone-900 dark:text-stone-200">{props.label}</Text>
      {props.children}
      {props.hint ? <Text class={`text-sm ${C.muted}`}>{props.hint}</Text> : null}
    </View>
  );
}

export function ProgressBar(props: { value: number; tone?: "blue" | "green" | "amber" | "red" }) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(props.value) ? props.value : 0));
  const tone = props.tone ?? "blue";
  const fill =
    tone === "green"
      ? "bg-green-700 dark:bg-green-400"
      : tone === "amber"
        ? "bg-amber-700 dark:bg-amber-300"
        : tone === "red"
          ? "bg-red-600 dark:bg-red-500"
          : "bg-red-700 dark:bg-red-500";
  return (
    <View class="h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
      <View class={`h-full rounded-full ${fill}`} style={{ width: `${clamped * 100}%` }} />
    </View>
  );
}

export function EmptyState(props: { title: string; hint?: string; testID?: string }) {
  return (
    <View testID={props.testID} class="flex-1 items-center justify-center gap-1.5 p-4">
      <Text class={`text-sm ${C.muted}`}>{props.title}</Text>
      {props.hint ? <Text class={`text-xs ${C.faint}`}>{props.hint}</Text> : null}
    </View>
  );
}

export function LoadingLine(props: { label: string }) {
  return (
    <View class="h-11 flex-none flex-row items-center justify-center gap-2">
      <Text class={`text-sm ${C.muted}`}>{props.label}</Text>
    </View>
  );
}

export function SectionTitle(props: { title: string; subtitle?: string }) {
  return (
    <View class="gap-1">
      <Text class="text-xl font-bold text-stone-900 dark:text-stone-200">{props.title}</Text>
      {props.subtitle ? <Text class={`text-sm ${C.muted}`}>{props.subtitle}</Text> : null}
    </View>
  );
}

export function ToastView(props: { toast: ToastMessage | null }) {
  return (
    <If when={props.toast}>
      {(value) => (
        <View class="pointer-events-none absolute inset-x-0 z-50 bottom-5 items-center px-4">
          <View
            class={
              value().kind === "error"
                ? "max-w-[420px] rounded-md bg-red-700 px-4 py-2.5 shadow-lg"
                : value().kind === "success"
                  ? "max-w-[420px] rounded-md bg-green-700 px-4 py-2.5 shadow-lg"
                  : "max-w-[420px] rounded-md bg-stone-800 px-4 py-2.5 shadow-lg"
            }
          >
            <Text class="text-center text-sm font-medium text-white">{value().text}</Text>
          </View>
        </View>
      )}
    </If>
  );
}
