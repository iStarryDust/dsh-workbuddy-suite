/**
 * 自检脚本：在同一个进程里跑断言，不 spawn 子进程
 * （沙箱禁止管道捕获，所以不用 node --test）。
 *
 * 跑法：node test/self-check.js
 */
import assert from "node:assert/strict";
import { GrowthRunner, rollLedger, dateKey, dig } from "../lib/growth.js";
import { renderReport, renderStatus } from "../lib/render.js";

let passed = 0;
const failures = [];

/** 跑一个用例：失败也只记录下来，不中断其余用例。 */
async function check(name, fn) {
  try {
    await fn();
    passed += 1;
    process.stdout.write(`  ✓ ${name}\n`);
  } catch (error) {
    failures.push({ name, error });
    process.stdout.write(`  ✗ ${name}\n     ${error.message}\n`);
  }
}

/** 造一个可编程的假 client：按 `method path` 查表返回响应，并记录调用顺序。 */
function fakeClient(routes) {
  const calls = [];
  const client = async (method, path, body) => {
    calls.push({ method, path, body });
    for (const [key, handler] of Object.entries(routes)) {
      const [m, p] = key.split(" ");
      if (m !== method) continue;
      if (p.endsWith("*") ? path.startsWith(p.slice(0, -1)) : path === p) {
        return typeof handler === "function" ? handler({ method, path, body, calls }) : handler;
      }
    }
    return { status: 404, body: { code: 404, msg: "not mocked" } };
  };
  return { client, calls };
}

const ok = (data) => ({ status: 200, body: { code: 0, data } });
const newRunner = (client) => new GrowthRunner({
  client,
  ledger: rollLedger(undefined, new Date()),
  identity: { userId: "u1" },
});

/** 一份「一切正常」的基线路由，用例只覆盖自己关心的部分。 */
function baseRoutes(overrides = {}) {
  return {
    "POST /v2/billing/meter/checkin-activity-status": ok({ active: true, today_checked_in: true }),
    "POST /v2/report": ok({}),
    "GET /v2/activity/growth/tasks": ok({ tasks: [] }),
    "GET /v2/activity/growth/buddy/travel/status": ok({ state: "idle", record_id: 0, daily_limit_reached: true }),
    "GET /v2/activity/growth/buddy/quota": ok({ balance: 0, cost_per_open: 10, affordable: 0, max_open_count: 5 }),
    "GET /v2/activity/growth/buddy/list": ok({ buddies: [] }),
    "GET /v2/activity/growth/streak": ok({ streak: { days: 1 }, redemption_status: {} }),
    "GET /v2/activity/growth/lottery/chances": ok({ balance: 0 }),
    ...overrides,
  };
}

process.stdout.write("\n执行顺序与门槛\n");

await check("旅行顺序：先领奖 → 开盒 → 再派出", async () => {
  let travelState = "arrived";
  const order = [];
  const { client } = fakeClient(baseRoutes({
    "GET /v2/activity/growth/buddy/travel/status": () => {
      order.push(`status:${travelState}`);
      return ok({ state: travelState, record_id: 99, arrive_at: 0, server_now: 0, daily_limit_reached: false });
    },
    "POST /v2/activity/growth/buddy/travel/claim": () => {
      order.push("claim");
      travelState = "idle";
      return ok({ credit: 8 });
    },
    "GET /v2/activity/growth/buddy/quota": ok({ balance: 12, cost_per_open: 10, affordable: 1, max_open_count: 5 }),
    "POST /v2/activity/growth/buddy/open": () => {
      order.push("open");
      return ok({ buddies: [{ name: "雷达喵" }] });
    },
    "GET /v2/activity/growth/buddy/travel/config": ok({ locations: [{ id: 1, name: "咖啡馆" }] }),
    "POST /v2/activity/growth/buddy/travel/depart": () => {
      order.push("depart");
      return ok({ location: { name: "咖啡馆" }, duration_hours: 2 });
    },
    "POST /v2/billing/meter/checkin-activity-status": ok({ active: true, today_checked_in: true, streak_days: 5 }),
  }));

  const report = await newRunner(client).run();
  assert.deepEqual(order, ["status:arrived", "claim", "status:idle", "open", "depart"]);
  assert.equal(report.blindBoxes.opened, 1);
  assert.deepEqual(report.blindBoxes.buddies, ["雷达喵"]);
  assert.equal(report.runCredit, 8);
  assert.equal(report.travel.claimed, true);
  assert.equal(report.travel.departed, true);
});

await check("旅途中能量足够时正常开盲盒，且不误领奖或再派出", async () => {
  const { client, calls } = fakeClient(baseRoutes({
    "GET /v2/activity/growth/buddy/travel/status": ok({
      state: "traveling", record_id: 7, arrive_at: 1000, server_now: 0, daily_limit_reached: true,
    }),
    "GET /v2/activity/growth/buddy/quota": ok({ balance: 10, cost_per_open: 10, affordable: 1, max_open_count: 5 }),
    "POST /v2/activity/growth/buddy/open": ok({ buddies: [{ name: "雷达喵" }] }),
  }));
  const report = await newRunner(client).run();
  assert.equal(calls.filter((call) => call.path.endsWith("/buddy/open")).length, 1);
  assert.equal(calls.filter((call) => call.path.endsWith("/buddy/travel/claim")).length, 0);
  assert.equal(calls.filter((call) => call.path.endsWith("/buddy/travel/depart")).length, 0);
  assert.equal(report.blindBoxes.opened, 1);
  assert.deepEqual(report.blindBoxes.buddies, ["雷达喵"]);
  assert.equal(report.travel.claimed, false);
  assert.equal(report.travel.departed, false);
});

await check("能量不足 10 不开盒并说明差多少", async () => {
  const { client, calls } = fakeClient(baseRoutes({
    "GET /v2/activity/growth/buddy/travel/status": ok({ state: "idle", record_id: 0, daily_limit_reached: false }),
    "GET /v2/activity/growth/buddy/quota": ok({ balance: 8, cost_per_open: 10, affordable: 0, max_open_count: 5 }),
    "GET /v2/activity/growth/buddy/travel/config": ok({ locations: [{ id: 1, name: "咖啡馆" }] }),
    "POST /v2/activity/growth/buddy/travel/depart": ok({ location: { name: "咖啡馆" }, duration_hours: 2 }),
  }));
  const report = await newRunner(client).run();
  assert.equal(calls.filter((call) => call.path.endsWith("/buddy/open")).length, 0);
  const box = report.steps.find((step) => step.name === "开盲盒");
  assert.equal(box.skipped, true);
  assert.match(box.detail, /还差 2 点/);
});

await check("能量正好 10 时开一次", async () => {
  let opened = 0;
  const { client } = fakeClient(baseRoutes({
    "GET /v2/activity/growth/buddy/travel/status": ok({ state: "idle", record_id: 0, daily_limit_reached: false }),
    "GET /v2/activity/growth/buddy/quota": ok({ balance: 10, cost_per_open: 10, affordable: 1, max_open_count: 5 }),
    "POST /v2/activity/growth/buddy/open": () => { opened += 1; return ok({ buddies: [{ name: "熬夜喵" }] }); },
    "GET /v2/activity/growth/buddy/travel/config": ok({ locations: [{ id: 1, name: "咖啡馆" }] }),
    "POST /v2/activity/growth/buddy/travel/depart": ok({ location: { name: "咖啡馆" }, duration_hours: 2 }),
  }));
  const report = await newRunner(client).run();
  assert.equal(opened, 1);
  assert.deepEqual(report.blindBoxes.buddies, ["熬夜喵"]);
});

await check("开盒后能从图鉴认领新 Buddy 并带上品质", async () => {
  let owned = [{ instance_id: 1, name: "学院喵", rarity: "R", acquired_at: "2026-10-01T10:00:00+08:00" }];
  const { client } = fakeClient(baseRoutes({
    "GET /v2/activity/growth/buddy/travel/status": ok({ state: "idle", record_id: 0, daily_limit_reached: false }),
    "GET /v2/activity/growth/buddy/quota": ok({ balance: 10, cost_per_open: 10, affordable: 1, max_open_count: 5 }),
    "GET /v2/activity/growth/buddy/list": () => ok({ buddies: owned }),
    "POST /v2/activity/growth/buddy/open": () => {
      // 开盒后图鉴多一只 UR，模拟服务端行为
      owned = [
        ...owned,
        {
          instance_id: 2,
          name: "暴富喵",
          rarity: "UR",
          personality: "看到数字就兴奋，算得比谁都快，帮你把每一分钱都安排明白。",
          acquired_at: "2026-11-10T18:05:05+08:00",
        },
      ];
      return ok({ buddies: [{ name: "暴富喵" }] });
    },
    "GET /v2/activity/growth/buddy/travel/config": ok({ locations: [{ id: 1, name: "咖啡馆" }] }),
    "POST /v2/activity/growth/buddy/travel/depart": ok({ location: { name: "咖啡馆" }, duration_hours: 2 }),
  }));
  const report = await newRunner(client).run();
  const box = report.blindBoxes;
  assert.deepEqual(box.buddies, ["暴富喵"]);
  assert.equal(box.details.length, 1);
  assert.equal(box.details[0].rarity, "UR（顶级）");
  assert.match(box.details[0].text, /暴富喵【UR（顶级）】/);
  assert.equal(box.best, "UR（顶级）");
  assert.match(box.detail, /UR（顶级）/);
});

await check("图鉴读不到时退回响应里的名字，不崩", async () => {
  const { client } = fakeClient(baseRoutes({
    "GET /v2/activity/growth/buddy/travel/status": ok({ state: "idle", record_id: 0, daily_limit_reached: false }),
    "GET /v2/activity/growth/buddy/quota": ok({ balance: 10, cost_per_open: 10, affordable: 1, max_open_count: 5 }),
    "GET /v2/activity/growth/buddy/list": { status: 500, body: { code: 500 } },
    "POST /v2/activity/growth/buddy/open": ok({ buddies: [{ name: "雷达喵" }] }),
    "GET /v2/activity/growth/buddy/travel/config": ok({ locations: [{ id: 1, name: "咖啡馆" }] }),
    "POST /v2/activity/growth/buddy/travel/depart": ok({ location: { name: "咖啡馆" }, duration_hours: 2 }),
  }));
  const report = await newRunner(client).run();
  assert.deepEqual(report.blindBoxes.buddies, ["雷达喵"]);
  assert.equal(report.blindBoxes.details[0].rarity, "");
});

await check("一次开多只时，最高品质取最稀有的那个", async () => {
  let owned = [];
  const { client } = fakeClient(baseRoutes({
    "GET /v2/activity/growth/buddy/travel/status": ok({ state: "idle", record_id: 0, daily_limit_reached: false }),
    "GET /v2/activity/growth/buddy/quota": ok({ balance: 30, cost_per_open: 10, affordable: 3, max_open_count: 5 }),
    "GET /v2/activity/growth/buddy/list": () => ok({ buddies: owned }),
    "POST /v2/activity/growth/buddy/open": () => {
      owned = [
        { instance_id: 11, name: "雷达喵", rarity: "R", acquired_at: "2026-11-10T18:00:01+08:00" },
        { instance_id: 12, name: "学院喵", rarity: "R", acquired_at: "2026-11-10T18:00:02+08:00" },
        { instance_id: 13, name: "暴富喵", rarity: "UR", acquired_at: "2026-11-10T18:00:03+08:00" },
      ];
      return ok({ buddies: [{ name: "雷达喵" }, { name: "学院喵" }, { name: "暴富喵" }] });
    },
    "GET /v2/activity/growth/buddy/travel/config": ok({ locations: [{ id: 1, name: "咖啡馆" }] }),
    "POST /v2/activity/growth/buddy/travel/depart": ok({ location: { name: "咖啡馆" }, duration_hours: 2 }),
  }));
  const report = await newRunner(client).run();
  assert.equal(report.blindBoxes.opened, 3);
  assert.equal(report.blindBoxes.details.length, 3);
  assert.equal(report.blindBoxes.best, "UR（顶级）");
});

process.stdout.write("\n幂等与安全\n");

await check("签到已签过时不重复请求 daily-checkin", async () => {
  const { client, calls } = fakeClient(baseRoutes({
    "POST /v2/billing/meter/checkin-activity-status": ok({ active: true, today_checked_in: true, streak_days: 9 }),
  }));
  const report = await newRunner(client).run();
  assert.equal(calls.filter((call) => call.path.endsWith("/daily-checkin")).length, 0);
  assert.equal(report.streakDays, 9);
});

await check("签到未签时真的去领，并记进今日收益", async () => {
  const { client, calls } = fakeClient(baseRoutes({
    "POST /v2/billing/meter/checkin-activity-status": ok({ active: true, today_checked_in: false, streak_days: 26 }),
    "POST /v2/billing/meter/daily-checkin": ok({ credit: 100 }),
  }));
  const report = await newRunner(client).run();
  assert.equal(calls.filter((call) => call.path.endsWith("/daily-checkin")).length, 1);
  assert.equal(report.runCredit, 100);
  assert.equal(report.todaySources["签到"], 100);
});

await check("服务端说已签时按跳过处理，不算失败", async () => {
  const { client } = fakeClient(baseRoutes({
    "POST /v2/billing/meter/checkin-activity-status": ok({ active: true, today_checked_in: false }),
    "POST /v2/billing/meter/daily-checkin": { status: 200, body: { code: 10001, msg: "今天已签到" } },
  }));
  const report = await newRunner(client).run();
  assert.equal(report.ok, true);
  const step = report.steps.find((row) => row.name === "每日签到");
  assert.equal(step.skipped, true);
});

await check("登录被拒时立刻停下", async () => {
  const { client, calls } = fakeClient({
    "POST /v2/billing/meter/checkin-activity-status": { status: 401, body: { code: 401, msg: "unauthorized" } },
  });
  const report = await newRunner(client).run();
  assert.equal(report.authFailed, true);
  assert.equal(report.ok, false);
  assert.equal(calls.length, 1);
});

await check("网络异常收敛成失败步骤而不是抛出", async () => {
  const client = async () => { throw new Error("ECONNRESET"); };
  const report = await newRunner(client).run();
  assert.equal(report.ok, false);
  assert.match(report.warnings.join(), /ECONNRESET/);
});

process.stdout.write("\n任务 / 兑换 / 抽奖\n");

await check("任务：只接 not_accepted，只领 completed", async () => {
  const { client, calls } = fakeClient(baseRoutes({
    "GET /v2/activity/growth/tasks": ok({
      tasks: [
        { task_code: "a", accept_status: "not_accepted", locked: false, reward_credit: 100, reward_energy: 5 },
        { task_code: "b", accept_status: "completed", locked: false, reward_credit: 50, reward_energy: 3 },
        { task_code: "c", accept_status: "claimed", locked: false },
        { task_code: "d", accept_status: "not_accepted", locked: true },
      ],
    }),
    "POST /v2/activity/growth/tasks/accept": ok({ results: [{ task_code: "a", status: "ok" }] }),
    "POST /v2/activity/growth/tasks/b/claim": ok({ credit: 50, energy: 3 }),
  }));
  await newRunner(client).run();
  const accept = calls.find((call) => call.path.endsWith("/tasks/accept"));
  assert.deepEqual(accept.body.task_codes, ["a"]);
  assert.equal(calls.filter((call) => call.path.includes("/tasks/c/claim")).length, 0);
  assert.equal(calls.filter((call) => call.path.includes("/tasks/b/claim")).length, 1);
});

await check("没有截止时间的算常驻任务", async () => {
  const { client } = fakeClient(baseRoutes({
    "GET /v2/activity/growth/tasks": ok({
      tasks: [
        { task_code: "a", accept_status: "accepted", locked: false, reward_credit: 100, reward_energy: 5, title: "体验资料库" },
        { task_code: "b", accept_status: "in_progress", locked: false, reward_credit: 100, reward_energy: 5, title: "和 AI 聊天 5 次" },
        { task_code: "c", accept_status: "claimed", locked: false, reward_credit: 100, title: "已领的" },
      ],
    }),
  }));
  const report = await newRunner(client).run();
  const step = report.steps.find((row) => row.name === "成长中心任务");
  assert.equal(step.skipped, false);
  assert.match(step.detail, /常驻 2 个未做（200 分，不过期）/);
  assert.doesNotMatch(step.detail, /没有可接取|任务板是空的/);
});

await check("有截止时间的算限时任务，并按紧急程度排序", async () => {
  const soon = new Date(Date.now() + 2 * 86400000).toISOString();
  const later = new Date(Date.now() + 9 * 86400000).toISOString();
  const { client } = fakeClient(baseRoutes({
    "GET /v2/activity/growth/tasks": ok({
      tasks: [
        { task_code: "a", accept_status: "accepted", locked: false, reward_credit: 50, valid_end: later, title: "晚一点的" },
        { task_code: "b", accept_status: "accepted", locked: false, reward_credit: 100, valid_end: soon, title: "快过期的" },
        { task_code: "c", accept_status: "accepted", locked: false, reward_credit: 100, title: "常驻的" },
      ],
    }),
  }));
  const report = await newRunner(client).run();
  const step = report.steps.find((row) => row.name === "成长中心任务");
  assert.match(step.detail, /限时 2 个未做（150 分/);
  assert.match(step.detail, /常驻 1 个未做（100 分，不过期）/);
  // 最紧的排最前
  assert.equal(step.limited.tasks[0].title, "快过期的");
});

await check("status 分开显示限时与常驻", async () => {
  const soon = new Date(Date.now() + 3 * 86400000).toISOString();
  const { client } = fakeClient(baseRoutes({
    "GET /v2/activity/growth/tasks": ok({
      tasks: [
        { task_code: "a", accept_status: "accepted", locked: false, reward_credit: 100, reward_energy: 5, valid_end: soon, title: "限时的" },
        { task_code: "b", accept_status: "in_progress", locked: false, reward_credit: 50, reward_energy: 5, title: "常驻的" },
      ],
    }),
  }));
  const snapshot = await newRunner(client).status();
  assert.equal(snapshot.tasks.limited.count, 1);
  assert.equal(snapshot.tasks.limited.credit, 100);
  assert.equal(snapshot.tasks.permanent.count, 1);
  const text = renderStatus(snapshot);
  assert.match(text, /限时任务：1 个未做，共 100 积分/);
  assert.match(text, /还剩 3 天/);
  assert.match(text, /常驻任务：1 个未做，共 50 积分，不过期/);
});

await check("没有待完成任务时，不出现任务那两行", async () => {
  const { client } = fakeClient(baseRoutes({
    "GET /v2/activity/growth/tasks": ok({
      tasks: [{ task_code: "a", accept_status: "claimed", locked: false, reward_credit: 100 }],
    }),
  }));
  const snapshot = await newRunner(client).status();
  assert.equal(snapshot.tasks.waiting, 0);
  assert.doesNotMatch(renderStatus(snapshot), /限时任务|常驻任务/);
});

await check("兑换：只兑未 claimed 且未 locked 的档位", async () => {
  const { client, calls } = fakeClient(baseRoutes({
    "GET /v2/activity/growth/streak": ok({
      streak: { days: 8 },
      redemption_status: { tier_7d_status: "available", tier_14d_status: "locked", tier_28d_status: "claimed" },
    }),
    "POST /v2/activity/growth/redeem": ok({ credit_granted: 0, energy_granted: 2 }),
  }));
  await newRunner(client).run();
  const redeems = calls.filter((call) => call.path.endsWith("/redeem"));
  assert.equal(redeems.length, 1);
  assert.equal(redeems[0].body.tier, "7d");
  assert.ok(redeems[0].body.client_token.startsWith("u-"));
});

await check("抽奖：有次数才抽，一轮只抽一次，带 client_token", async () => {
  const { client, calls } = fakeClient(baseRoutes({
    "GET /v2/activity/growth/lottery/chances": ok({ balance: 2 }),
    "POST /v2/activity/growth/lottery/draw": ok({ prize_name: "100 积分", credit: 100 }),
  }));
  const report = await newRunner(client).run();
  const draws = calls.filter((call) => call.path.endsWith("/lottery/draw"));
  assert.equal(draws.length, 1);
  assert.ok(draws[0].body.client_token);
  assert.equal(report.runCredit, 100);
});

await check("抽奖：0 次时不发请求", async () => {
  const { client, calls } = fakeClient(baseRoutes());
  await newRunner(client).run();
  assert.equal(calls.filter((call) => call.path.endsWith("/lottery/draw")).length, 0);
});

process.stdout.write("\n活跃上报\n");

await check("活跃上报的报文带完整字段与 userId", async () => {
  const { client, calls } = fakeClient(baseRoutes());
  await newRunner(client).run();
  const report = calls.find((call) => call.path === "/v2/report");
  assert.ok(report, "必须调用 /v2/report");
  assert.ok(Array.isArray(report.body), "body 必须是数组");
  const event = report.body[0];
  assert.equal(event.eventCode, "chat_request_send");
  assert.equal(event.userId, "u1");
  assert.equal(event.mode, "craft");
  assert.ok(event.conversationId);
  assert.equal(event.rootRequestId, event.requestId);
});

process.stdout.write("\n账本与工具函数\n");

await check("今日账本跨天重置", () => {
  const day1 = new Date("2026-11-09T10:00:00+08:00");
  const ledger = rollLedger(undefined, day1);
  ledger.total = 300;
  ledger.sources = { 签到: 300 };
  assert.equal(rollLedger(ledger, new Date("2026-11-09T20:00:00+08:00")).total, 300);
  const nextDay = rollLedger(ledger, new Date("2026-11-10T00:05:00+08:00"));
  assert.equal(nextDay.total, 0);
  assert.deepEqual(nextDay.sources, {});
});

await check("dateKey 用上海时区", () => {
  assert.equal(dateKey(new Date("2026-11-09T00:30:00+08:00")), "2026-11-09");
  assert.equal(dateKey(new Date("2026-11-09T16:30:00Z")), "2026-11-10");
});

await check("dig 穿透多层 data 包装", () => {
  assert.equal(dig({ data: { data: { balance: 7 } } }, "balance"), 7);
  assert.equal(dig({ list: [{ streak: { days: 3 } }] }, "days"), 3);
  assert.equal(dig(null, "x"), undefined);
});

await check("回执包含今日积分与盲盒结果", async () => {
  const { client } = fakeClient(baseRoutes({
    "GET /v2/activity/growth/buddy/travel/status": ok({ state: "idle", record_id: 0, daily_limit_reached: false }),
    "GET /v2/activity/growth/buddy/quota": ok({ balance: 20, cost_per_open: 10, affordable: 2, max_open_count: 5 }),
    "POST /v2/activity/growth/buddy/open": ok({ buddies: [{ name: "雷达喵" }, { name: "学院喵" }] }),
    "GET /v2/activity/growth/buddy/travel/config": ok({ locations: [{ id: 1, name: "咖啡馆" }] }),
    "POST /v2/activity/growth/buddy/travel/depart": ok({ location: { name: "咖啡馆" }, duration_hours: 2 }),
  }));
  const report = await newRunner(client).run();
  const text = renderReport(report);
  assert.match(text, /今日累计：\+0 积分/);
  assert.match(text, /雷达喵/);
  assert.match(text, /学院喵/);
  assert.match(text, /猫猫旅行/);
});

await check("状态摘要能渲染关键信息", () => {
  const text = renderStatus({
    checkin: { todayCheckedIn: false, streakDays: 25, totalCredits: 2500 },
    blindBox: { energy: 8, cost: 10, canOpen: false },
    travel: { state: "traveling", dailyLimitReached: true, hoursLeft: 1.84 },
    tasks: { pending: 12, claimable: 0, energyAvailable: 65 },
    lottery: { chances: 0 },
    streak: { days: 1, monthDays: 1, redeemable: [], makeupCards: 0 },
    today: { total: 100 },
  });
  assert.match(text, /连签 25 天/);
  // 文案要区分「账户里有 8 点」和「开一次要 10 点」，不能只写 8/10。
  assert.match(text, /现在有 8 点能量，开一次要 10 点/);
  assert.match(text, /还差 2 点/);
  assert.match(text, /在外面旅行/);
  assert.match(text, /1\.84 小时后回/);
});

process.stdout.write(`\n通过 ${passed} 个，失败 ${failures.length} 个\n`);
if (failures.length) {
  process.stdout.write("\n失败明细：\n");
  for (const failure of failures) {
    process.stdout.write(`- ${failure.name}\n  ${failure.error.stack?.split("\n").slice(0, 3).join("\n  ")}\n`);
  }
  process.exitCode = 1;
}
