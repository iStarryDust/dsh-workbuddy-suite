/**
 * 豆包成长层：把豆包的额度查询与每日签到做成 agent 工具。
 *
 * 模型接入、扫码登录、多账号池归 `doubao/provider.js`（融合自
 * dsh-connect-doubao-plus@1.4.0，MIT）。这一层只做两件事：
 *
 *   - `doubao_growth`         status 只读巡检 / run 读面板并按需签到
 *   - `doubao_growth_status`  只读专用
 *
 * 与 WorkBuddy 的成长层一样，任何一步失败都返回可读回执，不抛栈。
 * 豆包没有猫猫旅行、盲盒、连签兑换那套玩法，只有「每日签到 + 额度看板」。
 *
 * @module dsh-workbuddy-suite/lib/doubao-growth-layer
 */

import { defineTool } from "@deepseek-ai/dsh-tools";
import {
  claimDoubaoCheckin,
  doubaoQuotaView,
  readDoubaoCheckin,
} from "../doubao/provider.js";
import { dayKey, renderDoubaoSummary } from "./doubao-render.js";

/** @returns {object} 兜底的签到失败视图。 */
function failedCheckin(error) {
  return { outcome: "failed", error: error instanceof Error ? error.message : String(error) };
}

/** @returns {object} 兜底的额度失败视图。 */
function failedQuota(error) {
  return { ok: false, error: error instanceof Error ? error.message : String(error) };
}

/** @returns {boolean} 回执里是否在提示需要重新登录。 */
function needsLoginOf(quota, checkin) {
  if (checkin?.outcome === "needs_login") return true;
  if (quota?.ok === false && /session|登录|login/i.test(String(quota?.error ?? ""))) return true;
  return false;
}

/**
 * 读一次签到面板；`run` 模式下若今日还没签到就触发签到。
 * @param {"run"|"status"} action - the requested action.
 * @returns {Promise<object>} DoubaoCheckinView 或失败兜底。
 */
async function readOrClaimCheckin(action) {
  try {
    const before = await readDoubaoCheckin();
    if (action === "run" && before.outcome === "pending") {
      return await claimDoubaoCheckin();
    }
    return before;
  } catch (error) {
    return failedCheckin(error);
  }
}

/**
 * 挂到宿主上。用 `ctx.inject` 而不是硬依赖：没有 tools 服务的 profile
 * （纯模型场景）不能让豆包接入跟着挂掉。
 *
 * @param {object} ctx - host context.
 */
export function installDoubaoGrowthLayer(ctx) {
  if (typeof ctx?.inject !== "function") return;
  ctx.inject(["tools"], (child) => {
    child.tools.register(defineTool({
      name: "doubao_growth",
      description: [
        "查看豆包账号的额度（套餐积分 + 活动赠送）与每日签到状态。",
        "action=status 只读巡检，不产生任何领取；action=run 会读取签到面板，",
        "今日还没签到则用本机浏览器完成一次签到（+200 额度），已签过自动跳过。",
        "返回中文回执与结构化报告。需要先在「设置 → 豆包」扫码登录。",
      ].join(""),
      parameters: {
        action: {
          type: "string",
          required: true,
          description: "run 读面板并按需签到；status 只读查看额度与签到状态。",
          enum: ["run", "status"],
        },
      },
      output: {
        schema: {
          type: "object",
          additionalProperties: true,
          properties: {
            action: { type: "string" },
            needsLogin: { type: "boolean", description: "为 true 时表示需要先去豆包卡片重新登录" },
            summary: { type: "string", description: "可直接念给人听的中文回执" },
            report: { type: "json", description: "结构化结果：额度窗口、签到结果" },
          },
        },
        render(_args, value) {
          return [{ type: "text", text: String(value?.summary ?? "") }];
        },
      },
      timeoutMs: 180000,
      isConcurrencySafe: () => false,
      async execute(args) {
        const action = args.action === "run" ? "run" : "status";
        const checkin = await readOrClaimCheckin(action);
        let quota;
        try {
          quota = await doubaoQuotaView({ force: action === "run" });
        } catch (error) {
          quota = failedQuota(error);
        }
        return {
          action,
          needsLogin: needsLoginOf(quota, checkin),
          summary: renderDoubaoSummary({ quota, checkin }),
          report: { day: dayKey(), quota, checkin },
        };
      },
    }));

    child.tools.register(defineTool({
      name: "doubao_growth_status",
      description: "只读查看豆包账号的额度与每日签到状态，不做任何领取。",
      parameters: {},
      output: {
        schema: {
          type: "object",
          additionalProperties: true,
          properties: {
            summary: { type: "string" },
            status: { type: "json" },
          },
        },
        render(_args, value) {
          return [{ type: "text", text: String(value?.summary ?? "") }];
        },
      },
      timeoutMs: 45000,
      isConcurrencySafe: () => true,
      async execute() {
        const checkin = await readOrClaimCheckin("status");
        let quota;
        try {
          quota = await doubaoQuotaView();
        } catch (error) {
          quota = failedQuota(error);
        }
        return {
          needsLogin: needsLoginOf(quota, checkin),
          summary: renderDoubaoSummary({ quota, checkin }),
          status: { day: dayKey(), quota, checkin },
        };
      },
    }));

    child.inject(["systemPrompt"], (promptCtx) => {
      promptCtx.systemPrompt.section({
        name: "tool:doubao-growth",
        order: 131,
        text: [
          "doubao_growth 可以查看豆包账号的额度与每日签到：action=status 只读，",
          "action=run 会在今日未签到时完成签到（+200 额度）。用户问豆包还剩多少额度、",
          "今天豆包签到没有时，优先用这个工具查，不要凭记忆猜数字。",
        ].join(""),
      });
    });
  });
}
