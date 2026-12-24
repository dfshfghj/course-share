import { signal, Storage, Text, Video, View, type VideoRef } from "nsh";
import xIcon from "../assets/icons/x.svg";
import {
  closePlayer,
  openPlayerInBrowser,
  player,
  showToast,
  type PlayerState,
} from "./store";
import { GhostButton, IconButton, PrimaryButton } from "./ui";

const playbackKey = (key: string) => `playback:${key}`;

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

function PlayerView(props: { state: () => PlayerState }) {
  const failed = signal<string | null>(null);
  const duration = signal(0);
  const currentTime = signal(0);
  const resumePosition = signal(0);
  const resumeLoaded = signal(false);
  let appliedResume = false;
  let videoRef: VideoRef | null = null;
  let lastSaved = 0;
  const storageKey = playbackKey(props.state().key);

  const saveProgress = (position: number, total: number) => {
    if (total <= 0 || !Number.isFinite(total) || !Number.isFinite(position)) return;
    if (position >= total - 5) {
      void Storage.removeItem(storageKey).catch(() => {});
      return;
    }
    if (position > 1) {
      void Storage.setItem(storageKey, String(Math.floor(position))).catch(() => {});
    }
  };

  const applyResume = () => {
    if (appliedResume || !resumeLoaded() || duration() <= 0) return;
    appliedResume = true;
    const saved = resumePosition();
    if (saved > 5 && saved < duration() - 3) {
      videoRef?.seek(saved);
      currentTime.set(saved);
      showToast(`已定位到上次进度 ${formatTime(saved)}`, "info");
    }
  };

  void Storage.getItem(storageKey)
    .then((raw) => {
      const value = raw ? Number(raw) : 0;
      if (Number.isFinite(value) && value > 5) resumePosition.set(value);
    })
    .catch(() => {})
    .then(() => {
      resumeLoaded.set(true);
      applyResume();
    });
  const handleClose = () => {
    saveProgress(currentTime(), duration());
    closePlayer();
  };

  const handleBrowser = () => {
    saveProgress(currentTime(), duration());
    void openPlayerInBrowser();
  };

  return (
    <View
      testID="player-modal"
      class="absolute inset-0 z-40 items-center justify-center bg-black/80 p-3 md:p-6"
    >
      <View class="w-full max-w-[1080px] h-full max-h-[760px] flex-col overflow-hidden rounded-lg bg-slate-950 shadow-2xl">
        <View class="h-12 flex-none flex-row items-center justify-between gap-3 bg-slate-900 px-4">
          <Text
            class="flex-1 text-sm font-semibold text-slate-100"
            style={{ numberOfLines: 1 }}
          >
            {props.state().title}
          </Text>
          <View class="flex-row items-center gap-1">
            <GhostButton
              testID="player-browser-fallback"
              label="用浏览器打开"
              textClass="text-slate-100"
              onPress={handleBrowser}
            />
            <IconButton
              testID="player-close"
              icon={xIcon}
              iconClass="size-4 tint-slate-100"
              label="关闭"
              onPress={handleClose}
            />
          </View>
        </View>
        <View class="relative flex-1 min-h-0 items-center justify-center bg-black">
          <If
            when={failed()}
            else={
              <Video
                testID="player-video"
                ref={(node) => {
                  videoRef = node;
                }}
                src={props.state().streamUrl}
                controls
                class="w-full h-full"
                onLoad={(event) => {
                  duration.set(event.duration);
                  applyResume();
                }}
                onProgress={(event) => {
                  if (event.duration > 0) duration.set(event.duration);
                  currentTime.set(event.currentTime);
                  if (Math.abs(event.currentTime - lastSaved) >= 3) {
                    lastSaved = event.currentTime;
                    saveProgress(event.currentTime, event.duration || duration());
                  }
                }}
                onEnd={() => {
                  currentTime.set(duration());
                  void Storage.removeItem(storageKey).catch(() => {});
                }}
                onError={(event) => {
                  failed.set(event.message || "原生播放失败");
                  showToast("原生播放失败，可回退到浏览器", "error");
                }}
              />
            }
          >
            <View class="items-center justify-center gap-3 p-6">
              <Text class="text-base font-semibold text-slate-100">
                原生播放器无法播放该视频
              </Text>
              <Text class="text-center text-sm text-slate-400">{failed() ?? ""}</Text>
              <View class="flex-row items-center gap-2">
                <PrimaryButton label="用浏览器打开" onPress={handleBrowser} />
                <IconButton
                  icon={xIcon}
                  iconClass="size-4 tint-slate-100"
                  label="关闭"
                  onPress={handleClose}
                />
              </View>
            </View>
          </If>
        </View>
      </View>
    </View>
  );
}

export function PlayerModal() {
  return <If when={player()}>{(state) => <PlayerView state={state} />}</If>;
}
