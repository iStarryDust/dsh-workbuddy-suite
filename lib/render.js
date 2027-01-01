/**
 * 回执渲染。单独成文件是为了不依赖任何 DSH 包，可以脱离宿主测试。
 *
 * 回执要回答哥哥关心的两件事：**今天领了多少积分**、**盲盒开出来什么**。
 * 所以这两项永远出现在开头，其它步骤按执行顺序列在下面。
 *
 * @module dsh-workbuddy-growth/render
 */

/**
 * 把一轮运行的报告渲染成人能读的一段话。
 * @param {object} report - `GrowthRunner#report()` 的返回值。
 * @returns {string} 可打印的中文回执。
 */
export function renderReport(report) {
  const lines = [];
  const head = report.ok ? "✅ WorkBuddy 成长中心已完成" : "⚠️ WorkBuddy 成长中心有事项需要注意";
  lines.push(`${head} · ${report.date}`);

  lines.push(`今日累计：+${report.todayCredit} 积分` + (report.runCredit ? `（本轮 +${report.runCredit}）` : "（本轮没有新增）"));

  const sources = report.todaySources ?? {};
  const sourceKeys = Object.keys(sources);
  if (sourceKeys.length) {
    lines.push(`来源明细：${sourceKeys.map((key) => `${key} ${sources[key]}`).join("，")}`);
  }

  lines.push("");

  const boxes = report.blindBoxes ?? {};
  if (boxes.opened > 0) {
    const details = boxes.details ?? [];
    if (details.length) {
      // 有新 Buddy 时逐只列出，带品质；命中多个就分行，一眼看清手气。
      lines.push(`🎁 盲盒开了 ${boxes.opened} 次，获得：`);
      for (const row of details) lines.push(`   · ${row.text || row.name}`);
      if (boxes.best) lines.push(`   本次最高品质：${boxes.best}`);
    } else {
      lines.push(`🎁 盲盒开了 ${boxes.opened} 次：${(boxes.buddies ?? []).join("、") || "（服务端未返回名称）"}`);
    }
  } else {
    lines.push(`🎁 盲盒：${boxes.detail || "本轮没有开启"}`);
  }

  if (report.travel?.detail) lines.push(`🐾 猫猫旅行：${report.travel.detail}`);
  if (report.streakDays) lines.push(`📅 连签：${report.streakDays} 天`);

  lines.push("");
  lines.push("步骤：");
  for (const step of report.steps ?? []) {
    const mark = step.ok === false ? "✗" : step.skipped ? "·" : "✓";
    const money = step.credit ? `（+${step.credit} 分）` : "";
    lines.push(`  ${mark} ${step.name}：${step.detail || "—"}${money}`);
  }

  if (report.warnings?.length) {
    lines.push("");
    lines.push("需要处理：");
    for (const warning of report.warnings) lines.push(`  - ${warning}`);
  }
  return lines.join("\n");
}

/**
 * 把一个只读状态快照渲染成人能读的一段话。
 * @param {object} snapshot - `GrowthRunner#status()` 的返回值。
 * @returns {string} 可打印的中文摘要。
 */
export function renderStatus(snapshot) {
  const checkin = snapshot.checkin ?? {};
  const box = snapshot.blindBox ?? {};
  const cost = box.cost ?? 10;
  const energy = box.energy ?? 0;
  const lines = [];

  lines.push(`签到：${checkin.todayCheckedIn ? "今天已签" : "今天还没签"}（连签 ${checkin.streakDays ?? 0} 天，季累计 ${checkin.totalCredits ?? 0} 分）`);
  // 盲盒：明确区分「账户里现在有多少能量」和「开一次要多少」。
  const need = Math.max(0, cost - energy);
  lines.push(`盲盒：现在有 ${energy} 点能量，开一次要 ${cost} 点`
    + (box.canOpen ? `，够开 ${Math.floor(energy / cost)} 次` : `，还差 ${need} 点`));
  const travelLeft = snapshot.travel?.hoursLeft ?? 0;
  lines.push(`猫猫旅行：${travelText(snapshot.travel?.state)}`
    + (snapshot.travel?.state === "traveling" && travelLeft > 0 ? `（约 ${travelLeft} 小时后回）` : "")
    + `${snapshot.travel?.dailyLimitReached ? "，今日名额已用完" : ""}`);
  const tasks = snapshot.tasks ?? {};
  // 任务板上的任务全是一次性的（task_type 只有 single / auto），
  // 但要分「限时」（有截止日期）和「常驻」（不过期）——限时的会过期，要先做。
  if (tasks.limited?.count) {
    const soon = (tasks.deadlines ?? []).slice(0, 1)[0];
    const tail = soon ? `，最紧的是「${soon.title}」${dayLeft(soon.endAt)}` : "";
    lines.push(`限时任务：${tasks.limited.count} 个未做，共 ${tasks.limited.credit} 积分${tail}`);
  }
  if (tasks.permanent?.count) {
    lines.push(`常驻任务：${tasks.permanent.count} 个未做，共 ${tasks.permanent.credit} 积分，不过期`);
  }
  if (!tasks.limited?.count && !tasks.permanent?.count && tasks.claimable) {
    lines.push(`任务：${tasks.claimable} 个已完成，等下一轮自动领`);
  }
  lines.push(`抽奖：${snapshot.lottery?.chances ?? 0} 次机会`);
  lines.push(`连登：${snapshot.streak?.days ?? 0} 天（本月累计 ${snapshot.streak?.monthDays ?? 0} 天）`);
  if (snapshot.streak?.redeemable?.length) lines.push(`可兑换档位：${snapshot.streak.redeemable.join("、")}`);
  if (snapshot.streak?.makeupCards) lines.push(`补签卡：${snapshot.streak.makeupCards} 张`);
  lines.push(`今日收益：+${snapshot.today?.total ?? 0} 积分`);
  return lines.join("\n");
}

/**
 * 把截止时间说成「还剩几天」，比原始时间戳好读。
 * @param {number} endAt - 截止时间戳（毫秒）。
 * @returns {string} 形如「，还剩 3 天」；今天到期时说「，今天截止」。
 */
function dayLeft(endAt) {
  if (!Number.isFinite(endAt)) return "";
  const days = Math.ceil((endAt - Date.now()) / 86400000);
  if (days <= 0) return "，今天截止";
  return `，还剩 ${days} 天`;
}

/**
 * @param {string} [state] - 旅行状态机取值。
 * @returns {string} 中文标签。
 */
function travelText(state) {
  if (state === "traveling") return "在外面旅行";
  if (state === "arrived") return "已到达，礼物待领取";
  if (state === "idle") return "在家（可派出）";
  return "状态未知";
}
