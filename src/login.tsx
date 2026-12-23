import { Image, signal, Text, View } from "nsh";
import { Input } from "nsh/base";
import {
  authBusy,
  authError,
  cancelVerification,
  challenge,
  cookieLogin,
  login,
  refreshCaptcha,
  resumeVerification,
  savedUsername,
  sendSmsCode,
  signedIn,
} from "./store";
import { C, GhostButton, PrimaryButton } from "./ui";

export function VerificationPanel() {
  const code = signal("");
  const kind = () => challenge()?.challenge?.kind ?? "captcha";
  const label = () => challenge()?.challenge?.label ?? "验证";
  const message = () => challenge()?.challenge?.message ?? "";
  const placeholder = () => challenge()?.challenge?.placeholder ?? "输入验证码";
  const captcha = () => challenge()?.captcha ?? null;

  const submit = () => {
    const value = code();
    void resumeVerification(value).then(() => {
      if (!challenge()) code.set("");
    });
  };

  return (
    <View class="gap-4">
      <Text class="text-xl font-bold text-stone-900 dark:text-stone-200">需要二次验证</Text>
      <Text class={`text-sm ${C.muted}`}>{`${label()}：${message()}`}</Text>
      <If when={kind() === "sms"}>
        <View class="flex-row">
          <GhostButton label="发送短信验证码" onPress={() => void sendSmsCode()} />
        </View>
      </If>
      <If when={kind() === "captcha"}>
        <If
          when={captcha()}
          else={
            <View class="flex-row items-center gap-2">
              <Text class={`text-sm ${C.muted}`}>正在获取验证码图片…</Text>
              <GhostButton label="刷新验证码" onPress={() => void refreshCaptcha()} />
            </View>
          }
        >
          {(src) => (
            <View class="flex-row items-center gap-3">
              <View class="overflow-hidden rounded-md border border-stone-200 dark:border-stone-800 bg-white p-1">
                <Image src={src()} style={{ width: 160, height: 48 }} />
              </View>
              <GhostButton label="刷新验证码" onPress={() => void refreshCaptcha()} />
            </View>
          )}
        </If>
      </If>
      <Input
        testID="verification-code"
        value={code()}
        onChange={({ value }) => code.set(value)}
        onSubmit={submit}
        placeholder={placeholder()}
        autoComplete="one-time-code"
        class={C.input}
        style={{ height: 34 }}
      />
      <View class="flex-row items-center gap-2">
        <PrimaryButton label="提交验证" busy={authBusy()} onPress={submit} />
        <GhostButton label="取消" onPress={() => void cancelVerification()} />
      </View>
    </View>
  );
}

export function LoginScreen() {
  const mode = signal<"password" | "cookie">("password");
  const username = signal(savedUsername());
  const password = signal("");
  const cookie = signal("");

  const doLogin = () => {
    void login(username(), password());
  };
  const doCookie = () => {
    void cookieLogin(cookie());
  };

  return (
    <View class="flex-1 items-center justify-center bg-stone-100 dark:bg-stone-950 p-4">
      <View
        class={`w-full max-w-[520px] gap-4 rounded-md border p-6 ${C.border} ${C.panel}`}
      >
        <If
          when={challenge() && !signedIn()}
          else={
            <View class="gap-4">
              <Text class="text-xl font-bold text-stone-900 dark:text-stone-200">登录教学网</Text>
              <Text class={`text-sm ${C.muted}`}>
                使用 IAAA 账号登录后读取个人课程与回放；不会保存密码。
              </Text>
              <View class="flex-row items-center gap-2">
                <If
                  when={mode() === "password"}
                  else={
                    <GhostButton
                      label="账号密码"
                      onPress={() => {
                        mode.set("password");
                        authError.set(null);
                      }}
                    />
                  }
                >
                  <PrimaryButton
                    label="账号密码"
                    onPress={() => {
                      mode.set("password");
                      authError.set(null);
                    }}
                  />
                </If>
                <If
                  when={mode() === "cookie"}
                  else={
                    <GhostButton
                      label="Cookie 导入"
                      onPress={() => {
                        mode.set("cookie");
                        authError.set(null);
                      }}
                    />
                  }
                >
                  <PrimaryButton
                    label="Cookie 导入"
                    onPress={() => {
                      mode.set("cookie");
                      authError.set(null);
                    }}
                  />
                </If>
              </View>
              <If
                when={mode() === "password"}
                else={
                  <View class="gap-3">
                    <Input
                      testID="cookie-input"
                      value={cookie()}
                      onChange={({ value }) => cookie.set(value)}
                      placeholder="粘贴 Cookie：name=value; name2=value2"
                      class={C.input}
                      style={{ height: 34 }}
                    />
                    <Text class={`text-sm ${C.muted}`}>
                      在浏览器登录 course.pku.edu.cn 后，从 DevTools 复制 Cookie 请求头。
                    </Text>
                  </View>
                }
              >
                <View class="gap-3">
                  <Input
                    testID="username-input"
                    value={username()}
                    onChange={({ value }) => username.set(value)}
                    placeholder="学号"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="username"
                    class={C.input}
                    style={{ height: 34 }}
                  />
                  <Input
                    testID="password-input"
                    value={password()}
                    onChange={({ value }) => password.set(value)}
                    onSubmit={doLogin}
                    placeholder="密码"
                    masked
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="current-password"
                    class={C.input}
                    style={{ height: 34 }}
                  />
                </View>
              </If>
              <View class="flex-row">
                <PrimaryButton
                  testID="login-submit"
                  label={authBusy() ? "请稍候…" : "登录教学网"}
                  busy={authBusy()}
                  class="w-full"
                  onPress={() => {
                    if (mode() === "password") doLogin();
                    else doCookie();
                  }}
                />
              </View>
            </View>
          }
        >
          <VerificationPanel />
        </If>
        <If when={authError()}>
          <Text class="text-sm text-red-600 dark:text-red-400">{authError() ?? ""}</Text>
        </If>
      </View>
    </View>
  );
}
