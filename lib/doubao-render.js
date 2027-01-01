/**
 * 豆包回执渲染：纯函数，不依赖任何宿主包，可以脱离 DSH 单独测试。
 *
 * 输入是 `doubao/provider.js` 暴露的 `doubaoQuotaView()` 与 `readDoubaoCheckin()`
 * 的返回结构（见上游 dsh-connect-doubao-plus 的 DoubaoQuota / DoubaoCheckinView）。
 *
 * @module dsh-workbuddy-suite/lib/doubao-render
 */

/** @returns {string} 北京时间的 YYYY-MM-DD。 */
export function dayKey(now = Date.now()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(now));
}

/** @returns {string} 剩余时长，例如 `4小时12分钟`。 */
export function durationText(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "不到1分钟";
  const totalMin = Math.floor(ms / 60000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const minutes = totalMin % 60;
  const parts = [];
  if (days) parts.push(`${days}天`);
  if (hours) parts.push(`${hours}小时`);
  if (!days && minutes) parts.push(`${minutes}分钟`);
  return parts.join("") || "不到1分钟";
}

/** @returns {string} 单个额度窗口的一行描述。 */
function windowText(label, win) {
  if (!win) return `• ${label}：本套餐不含此项`;
  const used = win.usedAmount;
  const total = win.totalAmount;
  let amount;
  if (used !== null && used !== undefined && total !== null && total !== undefined) {
    amount = `已用 ${used} / ${total}，剩 ${Math.max(0, total - used)}`;
  } else {
    amount = `已用 ${win.usedPercent}%`;
  }
  let reset;
  if (win.startsOnUse) reset = "（开始使用后计时）";
  else if (win.resetsAt === null || win.resetsAt === undefined) reset = "（重置时间未知）";
  else reset = `（${durationText(win.resetsInMs ?? (win.resetsAt - Date.now()))}后重置）`;
  return `• ${label}：${amount}${reset}`;
}

/** 把 doubaoQuotaView 的结果转成可念的中文回执。 */
export function renderDoubaoQuota(quota) {
  if (!quota) return "额度：读取失败（没有返回数据）";
  if (!quota.ok) return `额度：读取失败（${quota.error ?? "未知原因"}）`;
  const lines = [];
  const head = quota.plan ? `套餐：${quota.plan}` : "套餐：未命名";
  const available = quota.available === null || quota.available === undefined
    ? ""
    : `，可用合计 ${quota.available}`;
  lines.push(`${head}${available}${quota.exhausted ? "（已耗尽）" : ""}`);
  lines.push(windowText("月度额度", quota.windows?.monthly));
  for (const win of quota.windows?.incentive ?? []) {
    lines.push(windowText(win.label || "赠送额度", win));
  }
  return lines.join("\n");
}

/** 把 DoubaoCheckinView 转成可念的中文回执。 */
export function renderDoubaoCheckin(view) {
  if (!view) return "签到：读取失败（没有返回数据）";
  const parts = [];
  switch (view.outcome) {
    case "claimed":
      parts.push(`今日签到成功${view.rewardAmount !== null && view.rewardAmount !== undefined ? `：+${view.rewardAmount}` : ""}`);
      break;
    case "already":
      parts.push("今日已签到");
      break;
    case "needs_login":
      parts.push(`需要重新登录豆包（${view.error ?? "登录态失效"}）。到「设置 → 豆包」点「重新登录」扫码一次`);
      break;
    case "no_task":
      parts.push("这个豆包账号没有「每日签到」任务（企业 / 飞书账号没有这个玩法）");
      break;
    case "pending":
      parts.push("今日还没签到，可以领取");
      break;
    default:
      parts.push(`签到失败${view.error ? `：${view.error}` : ""}`);
  }
  if (view.continuousDays !== null && view.continuousDays !== undefined) {
    parts.push(`连签 ${view.continuousDays} 天`);
  }
  if (view.checkedInToday === true && view.outcome !== "claimed" && view.outcome !== "already") {
    parts.push("面板显示今天已签到");
  }
  return parts.join("；");
}

/** 把额度与签到合并成一份可念的完整回执。 */
export function renderDoubaoSummary({ quota, checkin }, now = Date.now()) {
  return [
    `豆包 · ${dayKey(now)}`,
    renderDoubaoQuota(quota),
    renderDoubaoCheckin(checkin),
  ].join("\n");
}
