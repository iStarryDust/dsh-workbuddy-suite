/**
 * 自检（补充）：账本要与持久化对齐，同日重复上报不谎报「+1」。
 */
import assert from "node:assert/strict";
import { GrowthRunner, rollLedger } from "../lib/growth.js";

const ok = (data) => ({ status: 200, body: { code: 0, data } });

function client(routes) {
  return async (method, path, body) => {
    for (const [key, handler] of Object.entries(routes)) {
      const [m, p] = key.split(" ");
      if (m === method && (p.endsWith("*") ? path.startsWith(p.slice(0, -1)) : path === p)) {
        return typeof handler === "function" ? handler({ method, path, body }) : handler;
      }
    }
    return { status: 404, body: { code: 404 } };
  };
}

const base = {
  "POST /v2/billing/meter/checkin-activity-status": ok({ active: true, today_checked_in: true }),
  "POST /v2/report": ok({}),
  "GET /v2/activity/growth/tasks": ok({ tasks: [] }),
  "GET /v2/activity/growth/buddy/travel/status": ok({ state: "idle", record_id: 0, daily_limit_reached: true }),
  "GET /v2/activity/growth/buddy/quota": ok({ balance: 0, cost_per_open: 10, affordable: 0 }),
  "GET /v2/activity/growth/streak": ok({ streak: { days: 1 }, redemption_status: {} }),
  "GET /v2/activity/growth/lottery/chances": ok({ balance: 0 }),
};

const ledger = rollLedger(undefined, new Date());
const runner = new GrowthRunner({ client: client(base), ledger, identity: { userId: "u1" } });

const first = await runner.reportActivity();
assert.match(first.detail, /连登天数 \+1/, "首次上报应说 +1");

const second = await runner.reportActivity();
assert.match(second.detail, /今天已上报过/, "同日二次上报不能再谎报 +1");

process.stdout.write("✓ 活跃上报同日去重文案正确\n");
