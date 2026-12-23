import { Text, View, type JSX } from "nsh";
import { Button } from "nsh/base";
import type { ToastMessage } from "./store";

export const C = {
  screen: "flex-1 bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-200",
  panel: "bg-white dark:bg-slate-900",
  border: "border-slate-200 dark:border-slate-800",
  muted: "text-slate-500 dark:text-slate-400",
  faint: "text-slate-400 dark:text-slate-500",
  primarySoft: "bg-blue-100 dark:bg-blue-950/50",
  input:
    "w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500",
  btnPrimary:
    "h-8 items-center justify-center rounded-md bg-blue-600 px-3 hover:bg-blue-700 active:bg-blue-700 disabled:opacity-40 dark:bg-blue-400 dark:hover:bg-blue-300 dark:active:bg-blue-300",
  btnPrimaryText: "text-sm font-medium text-white dark:text-slate-950",
  btnSecondary:
    "h-8 items-center justify-center rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 hover:bg-slate-100 active:bg-slate-100 dark:hover:bg-slate-800 dark:active:bg-slate-800 disabled:opacity-40",
  btnSecondaryText: "text-sm font-medium text-slate-900 dark:text-slate-200",
  btnGhost:
    "h-8 items-center justify-center rounded-md px-2.5 hover:bg-slate-100 active:bg-slate-100 dark:hover:bg-slate-800 dark:active:bg-slate-800 disabled:opacity-40",
  btnGhostText: "text-sm font-medium text-slate-900 dark:text-slate-200",
  btnWarn:
    "h-8 items-center justify-center rounded-md bg-amber-700 px-3 hover:bg-amber-800 active:bg-amber-800 disabled:opacity-40 dark:bg-amber-300 dark:hover:bg-amber-400 dark:active:bg-amber-400",
  btnWarnText: "text-sm font-medium text-white dark:text-amber-950",
  btnDanger:
    "h-8 items-center justify-center rounded-md bg-red-600 px-3 hover:bg-red-700 active:bg-red-700 disabled:opacity-40 dark:bg-red-400 dark:hover:bg-red-500 dark:active:bg-red-500",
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
      ? "h-[30px] items-center justify-center rounded-md bg-blue-600 px-2.5 hover:bg-blue-700 active:bg-blue-700 disabled:opacity-40 dark:bg-blue-400 dark:hover:bg-blue-300 dark:active:bg-blue-300"
      : tone === "success"
        ? "h-[30px] items-center justify-center rounded-md bg-green-700 px-2.5 hover:bg-green-800 disabled:opacity-40 dark:bg-green-400 dark:hover:bg-green-500"
        : tone === "warn"
          ? "h-[30px] items-center justify-center rounded-md bg-amber-700 px-2.5 hover:bg-amber-800 disabled:opacity-40 dark:bg-amber-300 dark:hover:bg-amber-400"
          : tone === "danger"
            ? "h-[30px] items-center justify-center rounded-md bg-red-600 px-2.5 hover:bg-red-700 active:bg-red-700 disabled:opacity-40 dark:bg-red-400 dark:hover:bg-red-500"
            : tone === "ghost"
              ? "h-[30px] items-center justify-center rounded-md px-2 hover:bg-slate-100 active:bg-slate-100 dark:hover:bg-slate-800 dark:active:bg-slate-800 disabled:opacity-40"
              : "h-[30px] items-center justify-center rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 hover:bg-slate-100 active:bg-slate-100 dark:hover:bg-slate-800 dark:active:bg-slate-800 disabled:opacity-40";
  const text =
    tone === "secondary" || tone === "ghost"
      ? "text-[13px] font-medium text-slate-900 dark:text-slate-200"
      : tone === "success"
        ? "text-[13px] font-medium text-white dark:text-green-950"
        : tone === "warn"
          ? "text-[13px] font-medium text-white dark:text-amber-950"
          : "text-[13px] font-medium text-white dark:text-slate-950";
  return (
    <Button testID={props.testID} onPress={props.onPress} disabled={props.disabled} class={cls}>
      <Text class={text}>{props.label}</Text>
    </Button>
  );
}

export function Badge(props: { label: string; tone?: "gray" | "blue" | "green" | "amber" | "red" }) {
  const tone = props.tone ?? "gray";
  const cls =
    tone === "blue"
      ? "rounded-full bg-blue-100 dark:bg-blue-950/50 px-2 py-0.5"
      : tone === "green"
        ? "rounded-full bg-green-100 dark:bg-green-950 px-2 py-0.5"
        : tone === "amber"
          ? "rounded-full bg-amber-100 dark:bg-amber-950 px-2 py-0.5"
          : tone === "red"
            ? "rounded-full bg-red-100 dark:bg-red-950 px-2 py-0.5"
            : "rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5";
  const text =
    tone === "blue"
      ? "text-[11px] font-medium text-blue-600 dark:text-blue-400"
      : tone === "green"
        ? "text-[11px] font-medium text-green-700 dark:text-green-400"
        : tone === "amber"
          ? "text-[11px] font-medium text-amber-700 dark:text-amber-300"
          : tone === "red"
            ? "text-[11px] font-medium text-red-600 dark:text-red-400"
            : "text-[11px] font-medium text-slate-500 dark:text-slate-400";
  return (
    <View class={cls}>
      <Text class={text}>{props.label}</Text>
    </View>
  );
}

export function Field(props: { label: string; hint?: string; children?: JSX.Element }) {
  return (
    <View class="gap-2">
      <Text class="text-sm text-slate-900 dark:text-slate-200">{props.label}</Text>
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
          ? "bg-red-600 dark:bg-red-400"
          : "bg-blue-600 dark:bg-blue-400";
  return (
    <View class="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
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
      <Text class="text-xl font-bold text-slate-900 dark:text-slate-200">{props.title}</Text>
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
                  : "max-w-[420px] rounded-md bg-slate-800 px-4 py-2.5 shadow-lg"
            }
          >
            <Text class="text-center text-sm font-medium text-white">{value().text}</Text>
          </View>
        </View>
      )}
    </If>
  );
}
