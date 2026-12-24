import { expect, open, test } from "nsh/test";

test("logs in through the password form", async () => {
  const app = await open("./App.tsx", {
    storage: { __test_mode: "login" },
    width: 390,
    height: 844,
  });
  await app.waitFor("text:登录教学网");
  expect(app.texts()).toContain("Course Share");
  expect(app.texts()).toContain("账号密码");
  await app.type("id:username-input", "2400011461");
  await app.type("id:password-input", "secret");
  await app.press("id:login-submit");
  await app.waitFor("text:示例课程：数据结构");
});

test("switches to cookie import and back", async () => {
  const app = await open("./App.tsx", {
    storage: { __test_mode: "login" },
    width: 390,
    height: 844,
  });
  await app.waitFor("text:登录教学网");
  await app.press("text:Cookie 导入");
  await app.waitFor("id:cookie-input");
  expect(app.texts().join("\n")).toContain("从 DevTools 复制 Cookie 请求头。");
  await app.press("text:账号密码");
  await app.waitFor("id:username-input");
});

test("courses view shows replays on a phone layout", async () => {
  const app = await open("./App.tsx", {
    storage: { __test_mode: "ui" },
    width: 390,
    height: 844,
  });
  await app.waitFor("text:第1讲 绪论");
  expect(app.texts()).toContain("示例课程：数据结构");
  await app.waitFor("id:download-all");
  expect(app.texts()).toContain("发布到广场");
  await app.press("text:‹ 课程");
  await app.waitFor("text:我的课程");
  expect(app.texts()).toContain("关注");
  await app.press("id:nav-plaza");
  await app.waitFor("text:全部学期");
  expect(app.texts()).toContain("示例课程：数据结构");
});

test("plaza filters and detail render", async () => {
  const app = await open("./App.tsx", {
    storage: { __test_mode: "ui" },
    width: 1200,
    height: 800,
  });
  await app.waitFor("text:示例课程：数据结构");
  await app.press("id:sidebar-plaza");
  await app.waitFor("text:全部学期");
  expect(app.texts()).toContain("全部学院");
  expect(app.texts()).toContain("全部课表");
  await app.press("id:plaza-open-mock-course-1");
  await app.waitFor("id:plaza-copy-link-0");
  expect(app.texts()).toContain("第1讲 绪论");
  await app.press("id:sidebar-plaza");
  await app.waitFor("text:全部学期");
});

test("plaza switches between cards and table views", async () => {
  const app = await open("./App.tsx", {
    storage: { __test_mode: "ui" },
    width: 1200,
    height: 800,
  });
  await app.waitFor("text:示例课程：数据结构");
  await app.press("id:sidebar-plaza");
  await app.waitFor("text:全部学期");
  await app.press("id:plaza-view-table");
  await app.waitFor("text:教师");
  expect(app.texts()).toContain("课程");
  expect(app.texts()).toContain("学期");
  await app.press("id:plaza-view-cards");
  await app.waitFor("id:plaza-open-mock-course-1");
});

test("replay preview opens the native player modal", async () => {
  const app = await open("./App.tsx", {
    storage: { __test_mode: "ui" },
    width: 1200,
    height: 800,
  });
  await app.waitFor("text:第1讲 绪论");
  await app.press("id:replay-preview-0");
  await app.waitFor("id:player-browser-fallback");
  expect(app.texts()).toContain("用浏览器打开");
  await app.press("id:player-close");
  await app.waitFor("text:第1讲 绪论");
});

test("header back and forward follow navigation history", async () => {
  const app = await open("./App.tsx", {
    storage: { __test_mode: "ui" },
    width: 1200,
    height: 800,
  });
  await app.waitFor("text:第1讲 绪论");
  await app.press("id:sidebar-plaza");
  await app.waitFor("text:全部学期");
  await app.press("id:nav-back");
  await app.waitFor("text:第1讲 绪论");
  await app.press("id:nav-forward");
  await app.waitFor("text:全部学期");
});

test("settings screen exposes configuration and about", async () => {
  const app = await open("./App.tsx", {
    storage: { __test_mode: "ui" },
    width: 1000,
    height: 800,
  });
  await app.waitFor("text:示例课程：数据结构");
  await app.press("id:nav-settings");
  await app.waitFor("text:设置");
  await app.waitFor("id:library-refresh");
  expect(app.texts()).toContain("已下载内容");
  expect(app.texts()).toContain("主题");
  expect(app.texts()).toContain("退出登录");
  expect(app.texts()).toContain("当前使用：/usr/bin/ffmpeg");
});
