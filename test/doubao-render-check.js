import assert from "node:assert/strict";
import {
  dayKey,
  durationText,
  renderDoubaoCheckin,
  renderDoubaoQuota,
  renderDoubaoSummary,
} from "../lib/doubao-render.js";

let pass = 0;
let fail = 0;
const fails = [];
function check(name, fn) {
  try {
    fn();
    pass += 1;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    fail += 1;
    fails.push([name, error]);
    console.log(`  ✗ ${name}`);
  }
}

const quotaOk = {
  ok: true,
  plan: "标准套餐",
  exhausted: false,
  available: 1500,
  windows: {
    monthly: { usedPercent: 40, remainingPercent: 60, usedAmount: 400, totalAmount: 1000, resetsAt: Date.now() + 3600000, resetsInMs: 3600000, label: null, startsOnUse: false },
    incentive: [{ usedPercent: 0, remainingPercent: 100, usedAmount: 0, totalAmount: 900, resetsAt: null, resetsInMs: null, label: "活动赠送额度", startsOnUse: true }],
  },
};

check("额度回执包含套餐、可用合计与月度数字", () => {
  const text = renderDoubaoQuota(quotaOk);
  assert.match(text, /标准套餐/);
  assert.match(text, /可用合计 1500/);
  assert.match(text, /已用 400 \/ 1000/);
  assert.match(text, /剩 600/);
  assert.match(text, /活动赠送额度/);
  assert.match(text, /开始使用后计时/);
});

check("额度读取失败要明说失败，不编数字", () => {
  const text = renderDoubaoQuota({ ok: false, error: "HTTP 401" });
  assert.match(text, /读取失败/);
  assert.match(text, /HTTP 401/);
  assert.ok(!/\d+ \/ \d+/.test(text));
});

check("签到 claimed 带奖励数字", () => {
  const text = renderDoubaoCheckin({ outcome: "claimed", rewardAmount: 200, continuousDays: 9 });
  assert.match(text, /签到成功/);
  assert.match(text, /\+200/);
  assert.match(text, /连签 9 天/);
});

check("签到 already / pending / needs_login / no_task / failed", () => {
  assert.match(renderDoubaoCheckin({ outcome: "already" }), /已签到/);
  assert.match(renderDoubaoCheckin({ outcome: "pending" }), /还没签到/);
  assert.match(renderDoubaoCheckin({ outcome: "needs_login", error: "过期" }), /重新登录/);
  assert.match(renderDoubaoCheckin({ outcome: "no_task" }), /没有「每日签到」任务/);
  assert.match(renderDoubaoCheckin({ outcome: "failed", error: "timeout" }), /签到失败：timeout/);
});

check("汇总包含日期、额度、签到三段", () => {
  const text = renderDoubaoSummary({ quota: quotaOk, checkin: { outcome: "pending", continuousDays: 3 } });
  const lines = text.split("\n");
  assert.match(lines[0], /^豆包 · \d{4}-\d{2}-\d{2}$/);
  assert.ok(text.includes("月度额度"));
  assert.ok(text.includes("连签 3 天"));
});

check("dayKey 用上海时区（UTC 16:30 仍是次日）", () => {
  assert.equal(dayKey(Date.UTC(2026, 11, 15, 16, 30)), "2026-12-16");
  assert.equal(dayKey(Date.UTC(2026, 11, 15, 15, 59)), "2026-12-15");
});

check("durationText 中文格式", () => {
  assert.equal(durationText(0), "不到1分钟");
  assert.equal(durationText(60000), "1分钟");
  assert.equal(durationText(3660000), "1小时1分钟");
  assert.equal(durationText(90000000), "1天1小时");
});

console.log(`\n通过 ${pass} 个，失败 ${fail} 个`);
if (fail > 0) {
  for (const [name, error] of fails) console.error(`- ${name}\n  ${error.message}`);
  process.exit(1);
}
