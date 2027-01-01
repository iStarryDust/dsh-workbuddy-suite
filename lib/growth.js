/**
 * WorkBuddy 成长中心每日自动化引擎。
 *
 * 纯逻辑：只依赖调用方传入的 `client`（带登录头的请求器）和一个可选的账本，
 * 不 import 任何 DSH 包，因此可以脱离宿主单独跑测试。
 *
 * 执行顺序是这个模块最重要的契约（顺序错了会丢奖励）：
 *
 *   1. 签到            —— 每日 100 分，周期第 7 天额外 1000
 *   1b. 活跃上报        —— 点亮成长中心「连登」，连登天数不涨兑换和抽奖永远是 0；
 *                          必须在读任务之前跑，因为上报会推动任务计数
 *   2. 成长中心任务     —— 接取 + 领奖；它是能量的唯一稳定来源，盲盒靠它
 *   3. 旅行领奖         —— Buddy 若已到达，先把礼物领了
 *   4. 开盲盒           —— 与旅行互不影响：旅行回来加能量，能量够了就开盒；
 *                          旅行途中开盒不会动旅行记录，随时都能开
 *   5. 派出旅行         —— 只有在 idle 且今日名额未用完时才派
 *   6. 连签兑换         —— 7d / 14d / 28d 三档，解锁即兑换
 *   7. 连登抽奖         —— 有次数才抽，每轮最多一次
 *
 * 每 2 小时之后重新运行一次即可：到达的礼物会被领走、再派下一趟。
 *
 * @module dsh-workbuddy-growth/growth
 */

/** 成长中心接口前缀。 */
const GROWTH = "/v2/activity/growth";
/** 签到/计费接口前缀。 */
const METER = "/v2/billing/meter";

/** 签到已领取的业务码（服务端用它表示「今天已签过」）。 */
const ALREADY_CHECKIN_CODES = new Set([10001]);
/** 连签档位标识，服务端校验的是 "7d" 这种字符串而不是天数。 */
const REDEEM_TIERS = Object.freeze([
  { tier: "7d", days: 7, statusKey: "tier_7d_status", label: "入门 7 天" },
  { tier: "14d", days: 14, statusKey: "tier_14d_status", label: "进阶 14 天" },
  { tier: "28d", days: 28, statusKey: "tier_28d_status", label: "巅峰 28 天" },
]);
/** 盲盒单次消耗的能量，服务端也会返回，这里只作兜底。 */
const DEFAULT_BLIND_BOX_COST = 10;

/**
 * 生成活动接口要求的防重放令牌。
 * 官方前端用 `u-<uuid>`，服务端只做幂等去重，不校验格式。
 * @returns {string} a fresh client token.
 */
function clientToken() {
  return `u-${globalThis.crypto.randomUUID()}`;
}

/**
 * 用上海时区取「今天」，避免跨时区把收益记到前一天。
 * @param {Date} date - the instant to format.
 * @returns {string} YYYY-MM-DD in Asia/Shanghai.
 */
export function dateKey(date) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * 从任意深度的响应里取第一个命中的键。服务端偶尔把业务数据包两层，
 * 所以读字段一律走这个函数，而不是假设固定层数。
 * @param {unknown} value - response payload to search.
 * @param {string} key - field name to look for.
 * @returns {unknown} the first value found, or undefined.
 */
export function dig(value, key) {
  if (value === null || typeof value !== "object") return undefined;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = dig(item, key);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  if (key in value) return value[key];
  for (const nested of Object.values(value)) {
    const found = dig(nested, key);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** @returns {number} `value` as a finite number, or `fallback`. */
function asInt(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

/** @returns {string} a readable message out of a WorkBuddy error envelope. */
function messageOf(body) {
  if (!body || typeof body !== "object") return "";
  return String(body.msg ?? body.message ?? body.error ?? "");
}

/** 认证/权限被拒的信号：这些必须让整轮停下来，继续打只会一直失败。 */
function isAuthFailure(status) {
  return status === 401 || status === 403;
}

/**
 * 判断一次写操作是否成功。
 * 服务端成功时 HTTP 2xx 且 body.code === 0；部分接口不回 code，因此 code 缺省也算成功。
 * @param {number} status - HTTP status.
 * @param {unknown} body - parsed response body.
 * @returns {boolean} whether the operation took effect.
 */
function apiOk(status, body) {
  if (!(status >= 200 && status < 300)) return false;
  const code = body && typeof body === "object" ? body.code : undefined;
  return code === undefined || code === 0;
}

/**
 * 成长中心每日自动化。
 */
export class GrowthRunner {
  /**
   * @param {object} deps - injected collaborators.
   * @param {(method: string, path: string, body?: unknown) => Promise<{status: number, body: any}>} deps.client - authenticated request function.
   * @param {object} [deps.ledger] - today's running totals (mutated in place by the caller's persistence).
   * @param {() => Date} [deps.now] - clock, injectable for tests.
   * @param {(line: string) => void} [deps.log] - progress sink.
   */
  constructor({ client, ledger, identity, now = () => new Date(), log = () => {} }) {
    this.client = client;
    this.ledger = ledger ?? emptyLedger();
    this.identity = identity ?? {};
    this.now = now;
    this.log = log;
    this.authFailed = false;
  }

  /**
   * 发一个请求并把网络/解析异常收敛成统一形状。
   * @returns {Promise<{status: number, body: any, networkError?: string}>} the response.
   */
  async call(method, path, body) {
    try {
      return await this.client(method, path, body);
    } catch (error) {
      return { status: 0, body: null, networkError: error instanceof Error ? error.message : String(error) };
    }
  }

  /** 记一笔积分收益，来源用于回执分类。 */
  credit(source, amount) {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return 0;
    this.ledger.total = (this.ledger.total ?? 0) + value;
    this.ledger.sources[source] = (this.ledger.sources[source] ?? 0) + value;
    return value;
  }

  // ---------------------------------------------------------------- 1. 签到

  /**
   * 每日签到。先查状态，已签就不重复请求（接口幂等，但少一次写更安全）。
   * @returns {Promise<object>} the check-in step result.
   */
  async checkin() {
    const step = { name: "每日签到", ok: true, credit: 0, detail: "", skipped: false };
    const status = await this.call("POST", `${METER}/checkin-activity-status`, {});
    if (status.networkError) {
      return { ...step, ok: false, detail: `网络不可达：${status.networkError}` };
    }
    if (isAuthFailure(status.status)) {
      this.authFailed = true;
      return { ...step, ok: false, detail: `登录态被拒绝（HTTP ${status.status}）` };
    }
    if (!apiOk(status.status, status.body)) {
      return { ...step, ok: false, detail: `签到状态查询失败：${messageOf(status.body) || `HTTP ${status.status}`}` };
    }

    const data = status.body?.data ?? {};
    step.streakDays = asInt(dig(data, "streak_days"), 0);
    step.totalCredits = asInt(dig(data, "total_credits"), 0);
    step.active = dig(data, "active") !== false;

    if (!step.active) {
      return { ...step, skipped: true, detail: "签到活动未开启" };
    }
    if (dig(data, "today_checked_in") === true) {
      return { ...step, skipped: true, detail: `今天已签过（连签 ${step.streakDays} 天）` };
    }

    const claim = await this.call("POST", `${METER}/daily-checkin`, {});
    if (claim.networkError) {
      return { ...step, ok: false, detail: `领取请求未能送达：${claim.networkError}` };
    }
    if (isAuthFailure(claim.status)) {
      this.authFailed = true;
      return { ...step, ok: false, detail: `登录态被拒绝（HTTP ${claim.status}）` };
    }
    const already = ALREADY_CHECKIN_CODES.has(asInt(claim.body?.code, -1))
      || /已签|already/i.test(messageOf(claim.body));
    if (already) {
      return { ...step, skipped: true, detail: "今天已签过（服务端判定已领取）" };
    }
    if (!apiOk(claim.status, claim.body)) {
      return { ...step, ok: false, detail: `领取失败：${messageOf(claim.body) || `HTTP ${claim.status}`}` };
    }

    const credit = asInt(dig(claim.body, "credit"), 0);
    step.credit = this.credit("签到", credit);
    this.ledger.checkinDays = (this.ledger.checkinDays ?? 0) + 1;
    step.detail = `+${credit} 积分（连签 ${step.streakDays} 天）`;
    return step;
  }

  // ------------------------------------------------------------ 2. 任务能量

  /**
   * 上报一次「对话活跃」事件，点亮成长中心的连登。
   *
   * 这套连登和签到那边的连签是两套系统：签到连签 25 天不代表连登有 25 天。
   * 连登不涨，`/streak` 就是 0 天，兑换三档全锁、抽奖次数也是 0——所以这一步
   * 是兑换与抽奖的前置条件，不能省。
   *
   * 服务端按 `userId` 记账，且每个账号每天一次是配额；报文必须是完整字段，
   * 只填三个字段会返回 200 然后被静默丢弃。
   *
   * @param {object} [identity] - `{userId}` of the signed-in account; defaults to the runner's.
   * @returns {Promise<object>} the report step result.
   */
  async reportActivity(identity) {
    const who = identity ?? this.identity ?? {};
    const step = { name: "活跃上报", ok: true, detail: "", skipped: false };
    const now = Date.now();
    const conversationId = `dsh-growth-${now}`;
    const event = {
      eventCode: "chat_request_send",
      timestamp: now,
      reportDelay: 0,
      mode: "craft",
      conversationId,
      requestId: conversationId,
      inputLength: 12,
      requestModelId: "deepseek-v4-flash",
      requestModelName: "DeepSeek V4 Flash",
      isPlan: false,
      isAutoExecuteTerminal: false,
      isAutoModify: false,
      codebaseEnable: false,
      maxToken: 0,
      maxSteps: 0,
      temperature: 0,
      maxRetries: 0,
      mentionContexts: [],
      knowledgeId: [],
      knowledgeName: [],
      codebaseId: "",
      mentionContextCount: 0,
      command: "",
      expertId: "",
      recommendId: "",
      skillId: "",
      skillCount: 0,
      totalCount: 0,
      fileUri: "",
      presentAt: now,
      traceId: "",
      rootRequestId: conversationId,
      parentConversationId: conversationId,
      agentName: "default",
      agentType: "conversation",
      userId: who.userId ?? "",
    };

    const res = await this.call("POST", "/v2/report", [event]);
    if (res.networkError) return { ...step, ok: false, detail: `网络不可达：${res.networkError}` };
    if (isAuthFailure(res.status)) {
      this.authFailed = true;
      return { ...step, ok: false, detail: `登录态被拒绝（HTTP ${res.status}）` };
    }
    if (!apiOk(res.status, res.body)) {
      return { ...step, ok: false, detail: `上报失败：${messageOf(res.body) || `HTTP ${res.status}`}` };
    }
    // 上报按天记账，同一天重复上报不会再涨天数，所以文案要诚实。
    const sameDay = this.ledger.lastReportDate === dateKey(this.now());
    this.ledger.lastReportDate = dateKey(this.now());
    step.detail = sameDay
      ? "今天已上报过，连登天数不变"
      : "已上报，连登天数 +1";
    return step;
  }

  /**
   * 成长中心任务：先把没接的接上，再把已完成的奖励领掉。
   * 任务是盲盒能量的稳定来源，所以排在开盒之前。
   * @returns {Promise<object>} the task step result.
   */
  async tasks() {
    const step = { name: "成长中心任务", ok: true, credit: 0, energy: 0, accepted: 0, claimed: 0, detail: "" };
    const list = await this.call("GET", `${GROWTH}/tasks`);
    if (list.networkError) return { ...step, ok: false, detail: `网络不可达：${list.networkError}` };
    if (isAuthFailure(list.status)) {
      this.authFailed = true;
      return { ...step, ok: false, detail: `登录态被拒绝（HTTP ${list.status}）` };
    }
    if (!apiOk(list.status, list.body)) {
      return { ...step, ok: false, detail: `任务列表读取失败：${messageOf(list.body) || `HTTP ${list.status}`}` };
    }

    const tasks = dig(list.body, "tasks");
    if (!Array.isArray(tasks)) return { ...step, ok: false, detail: "任务列表格式异常" };

    const pending = tasks
      .filter((task) => task && !task.locked && task.accept_status === "not_accepted" && task.task_code)
      .map((task) => task.task_code);
    for (let index = 0; index < pending.length; index += 20) {
      const batch = pending.slice(index, index + 20);
      const accepted = await this.call("POST", `${GROWTH}/tasks/accept`, { task_codes: batch });
      if (accepted.networkError) continue;
      if (isAuthFailure(accepted.status)) {
        this.authFailed = true;
        return { ...step, ok: false, detail: `登录态被拒绝（HTTP ${accepted.status}）` };
      }
      const results = dig(accepted.body, "results");
      if (Array.isArray(results)) {
        step.accepted += results.filter((row) => row && row.status !== "error").length;
      } else if (apiOk(accepted.status, accepted.body)) {
        step.accepted += batch.length;
      }
    }

    // 统计「还在做」的任务：这些钱拿不到，但必须如实报出来，
    // 否则用户看到「没有可领取的任务」会以为全领完了，实际上任务一个没做。
    //
    // 再按「有没有截止时间」分成限时与常驻：限时的会过期，值得优先做；
    // 常驻的慢慢来。这个区分只影响展示顺序与文案，不影响领取逻辑。
    const now = this.now().getTime();
    const classify = (task) => {
      const end = task?.valid_end ? Date.parse(task.valid_end) : NaN;
      return Number.isFinite(end) ? { limited: true, endAt: end, expired: end < now } : { limited: false };
    };

    const unfinished = tasks.filter((task) => {
      if (!task || task.locked || task.accept_status === "claimed") return false;
      return task.accept_status === "accepted" || task.accept_status === "in_progress";
    });

    step.waiting = unfinished.length;
    step.waitingCredit = unfinished.reduce((sum, task) => sum + asInt(task.reward_credit, 0), 0);

    const limitedTasks = [];
    const permanentTasks = [];
    for (const task of unfinished) {
      const info = classify(task);
      const row = { title: task.title, credit: asInt(task.reward_credit, 0), endAt: info.endAt ?? 0, expired: info.expired === true };
      if (info.limited) limitedTasks.push(row);
      else permanentTasks.push(row);
    }
    // 限时的按截止时间升序：最紧的排最前。
    limitedTasks.sort((a, b) => a.endAt - b.endAt);

    step.limited = {
      count: limitedTasks.length,
      credit: limitedTasks.reduce((sum, row) => sum + row.credit, 0),
      tasks: limitedTasks,
    };
    step.permanent = {
      count: permanentTasks.length,
      credit: permanentTasks.reduce((sum, row) => sum + row.credit, 0),
      tasks: permanentTasks,
    };
    step.waitingTitles = unfinished.slice(0, 5).map((task) => task.title).filter(Boolean);

    const claimable = tasks.filter((task) => task && !task.locked && task.accept_status === "completed" && task.task_code);
    for (const task of claimable) {
      const claimed = await this.call("POST", `${GROWTH}/tasks/${encodeURIComponent(task.task_code)}/claim`, {});
      if (claimed.networkError) continue;
      if (isAuthFailure(claimed.status)) {
        this.authFailed = true;
        return { ...step, ok: false, detail: `登录态被拒绝（HTTP ${claimed.status}）` };
      }
      if (!apiOk(claimed.status, claimed.body)) continue;
      if (dig(claimed.body, "already_claimed") === true) continue;
      const credit = asInt(dig(claimed.body, "credit"), asInt(task.reward_credit, 0));
      const energy = asInt(dig(claimed.body, "energy"), asInt(task.reward_energy, 0));
      step.claimed += 1;
      step.credit += this.credit("任务", credit);
      step.energy += energy;
    }

    const bits = [];
    if (step.accepted) bits.push(`接取 ${step.accepted} 个`);
    if (step.claimed) bits.push(`领奖 ${step.claimed} 个（+${step.credit} 积分、+${step.energy} 能量）`);

    // 任务板上的任务都是一次性的（task_type 只有 single / auto）。
    // 所以这里只报「还剩多少没做」，不催、不重复念同一句话。
    if (step.limited?.count) {
      bits.push(`限时 ${step.limited.count} 个未做（${step.limited.credit} 分，有截止日期）`);
    }
    if (step.permanent?.count) {
      bits.push(`常驻 ${step.permanent.count} 个未做（${step.permanent.credit} 分，不过期）`);
    }
    step.detail = bits.length ? bits.join("，") : "任务板目前没有可做的了";
    return step;
  }

  // -------------------------------------------------------- 3/5. 猫猫旅行

  /**
   * 读取 Buddy 旅行状态。
   * @returns {Promise<{status: number, state?: string, recordId?: number, dailyLimitReached?: boolean, body?: any}>} travel state.
   */
  async travelStatus() {
    const res = await this.call("GET", `${GROWTH}/buddy/travel/status`);
    if (res.networkError) return { status: 0, networkError: res.networkError };
    const data = res.body?.data ?? {};
    return {
      status: res.status,
      state: typeof data.state === "string" ? data.state : undefined,
      recordId: asInt(data.record_id, 0),
      dailyLimitReached: data.daily_limit_reached === true,
      arriveAt: asInt(data.arrive_at, 0),
      departAt: asInt(data.depart_at, 0),
      serverNow: asInt(data.server_now, 0),
      rewardCredit: asInt(data.reward_credit, 0),
      body: res.body,
    };
  }

  /**
   * 领取已到达的旅行礼物。哥哥的流程要求：领完奖励才允许开盲盒与再派出。
   * @param {object} [known] - a travelStatus result already in hand, to avoid a second GET.
   * @returns {Promise<object>} the claim step result.
   */
  async travelClaim(known) {
    const step = { name: "猫猫旅行·领奖", ok: true, credit: 0, detail: "", skipped: false, state: undefined };
    const status = known ?? (await this.travelStatus());
    if (status.networkError) return { ...step, ok: false, detail: `网络不可达：${status.networkError}` };
    if (isAuthFailure(status.status)) {
      this.authFailed = true;
      return { ...step, ok: false, detail: `登录态被拒绝（HTTP ${status.status}）` };
    }
    step.state = status.state;
    if (status.state === "traveling") {
      const left = status.arriveAt && status.serverNow ? status.arriveAt - status.serverNow : 0;
      const note = left > 0
        ? `Buddy 还在路上，约 ${(left / 3600).toFixed(1)} 小时后回`
        : "Buddy 应该已经到了，服务端还没刷新状态，下次运行再试";
      return { ...step, skipped: true, detail: note, arriveAt: status.arriveAt };
    }
    if (status.state !== "arrived") {
      return { ...step, skipped: true, detail: "Buddy 在家（空闲），没有待领礼物" };
    }

    const claimed = await this.call("POST", `${GROWTH}/buddy/travel/claim`, { record_id: status.recordId });
    if (claimed.networkError) return { ...step, ok: false, detail: `领取请求未能送达：${claimed.networkError}` };
    if (isAuthFailure(claimed.status)) {
      this.authFailed = true;
      return { ...step, ok: false, detail: `登录态被拒绝（HTTP ${claimed.status}）` };
    }
    if (!apiOk(claimed.status, claimed.body)) {
      return { ...step, ok: false, detail: `领奖失败：${messageOf(claimed.body) || `HTTP ${claimed.status}`}` };
    }
    const credit = asInt(dig(claimed.body, "credit"), status.rewardCredit);
    step.credit = this.credit("旅行", credit);
    this.ledger.travelTrips = (this.ledger.travelTrips ?? 0) + 1;
    step.detail = `领到 +${credit} 积分`;
    return step;
  }

  /**
   * 派出 Buddy 旅行。只在空闲且今日名额未用完时出发。
   * @param {object} [known] - a travelStatus result already in hand.
   * @returns {Promise<object>} the depart step result.
   */
  async travelDepart(known) {
    const step = { name: "猫猫旅行·派出", ok: true, detail: "", skipped: false };
    const status = known ?? (await this.travelStatus());
    if (status.networkError) return { ...step, ok: false, detail: `网络不可达：${status.networkError}` };
    if (isAuthFailure(status.status)) {
      this.authFailed = true;
      return { ...step, ok: false, detail: `登录态被拒绝（HTTP ${status.status}）` };
    }
    if (status.state && status.state !== "idle") {
      const note = status.state === "traveling" ? "Buddy 已在旅途中" : "礼物还没领，先领再派";
      return { ...step, skipped: true, detail: note };
    }
    if (status.dailyLimitReached) {
      return { ...step, skipped: true, detail: "今日旅行名额已用完" };
    }

    const config = await this.call("GET", `${GROWTH}/buddy/travel/config`);
    if (config.networkError) return { ...step, ok: false, detail: `网络不可达：${config.networkError}` };
    const locations = dig(config.body, "locations");
    const location = Array.isArray(locations) ? locations.find((row) => row && row.id !== undefined) : undefined;
    if (!location) return { ...step, ok: false, detail: "没有可选的旅行地点" };

    const depart = await this.call("POST", `${GROWTH}/buddy/travel/depart`, { location_id: location.id });
    if (depart.networkError) return { ...step, ok: false, detail: `出发请求未能送达：${depart.networkError}` };
    const msg = messageOf(depart.body);
    if (depart.status === 403 && /no active buddy/i.test(msg)) {
      return { ...step, skipped: true, detail: "还没领养 Buddy" };
    }
    if (isAuthFailure(depart.status)) {
      this.authFailed = true;
      return { ...step, ok: false, detail: `登录态被拒绝（HTTP ${depart.status}）` };
    }
    if (!apiOk(depart.status, depart.body)) {
      return { ...step, ok: false, detail: `出发失败：${msg || `HTTP ${depart.status}`}` };
    }
    const data = depart.body?.data ?? {};
    const place = dig(data, "location");
    const name = (place && typeof place === "object" ? place.name : undefined) ?? location.name ?? "目的地";
    const hours = asInt(dig(data, "duration_hours"), asInt(location.duration_hours_min, 0));
    step.detail = `已派往「${name}」，${hours || "?"} 小时后回`;
    return step;
  }

  // ------------------------------------------------------------- 4. 开盲盒

  /**
   * 盲盒：能量够一次（默认 10）就开，开满本次允许的上限。
   * 与旅行互不影响：旅行途中也能开，实测不会动旅行记录。
   * @returns {Promise<object>} the blind-box step result.
   */
  async blindBox() {
    const step = { name: "开盲盒", ok: true, opened: 0, buddies: [], detail: "", skipped: false, energy: 0 };
    const quota = await this.call("GET", `${GROWTH}/buddy/quota`);
    if (quota.networkError) return { ...step, ok: false, detail: `网络不可达：${quota.networkError}` };
    if (isAuthFailure(quota.status)) {
      this.authFailed = true;
      return { ...step, ok: false, detail: `登录态被拒绝（HTTP ${quota.status}）` };
    }
    if (!apiOk(quota.status, quota.body)) {
      return { ...step, ok: false, detail: `能量查询失败：${messageOf(quota.body) || `HTTP ${quota.status}`}` };
    }

    const balance = asInt(dig(quota.body, "balance"), 0);
    const cost = asInt(dig(quota.body, "cost_per_open"), DEFAULT_BLIND_BOX_COST) || DEFAULT_BLIND_BOX_COST;
    const affordable = asInt(dig(quota.body, "affordable"), Math.floor(balance / cost));
    const maxOpen = Math.max(1, asInt(dig(quota.body, "max_open_count"), 1));
    step.energy = balance;
    step.cost = cost;

    if (affordable <= 0) {
      const need = Math.max(0, cost - balance);
      this.ledger.blindBoxEnergy = balance;
      return {
        ...step,
        skipped: true,
        detail: `能量 ${balance}/${cost}，${need ? `还差 ${need} 点` : "尚未达到开盒门槛"}`,
      };
    }

    const count = Math.min(affordable, maxOpen);

    // 开盒前先记下已经拥有的 Buddy（instance_id 集合）。
    // 之后用「图鉴差集」认领这次开出来的东西——因为开盒响应不保证带 rarity，
    // 而图鉴接口每条都带 rarity / personality，是权威来源。
    const before = await this.buddyInstanceIds();

    const opened = await this.call("POST", `${GROWTH}/buddy/open`, { count, client_token: clientToken() });
    if (opened.networkError) return { ...step, ok: false, detail: `开盒请求未能送达：${opened.networkError}` };
    if (isAuthFailure(opened.status)) {
      this.authFailed = true;
      return { ...step, ok: false, detail: `登录态被拒绝（HTTP ${opened.status}）` };
    }
    if (!apiOk(opened.status, opened.body)) {
      return { ...step, ok: false, detail: `开盒失败：${messageOf(opened.body) || `HTTP ${opened.status}`}` };
    }

    step.opened = count;
    this.ledger.blindBoxes = (this.ledger.blindBoxes ?? 0) + count;

    // 优先用「图鉴差集」：它带品质与性格，比响应里的裸名字有用得多。
    const gained = before ? await this.newBuddiesSince(before) : [];
    if (gained.length) {
      step.buddies = gained.map((buddy) => buddy.name).filter(Boolean);
      step.details = gained.map(describeBuddy);
    } else {
      // 图鉴拿不到时退回响应解析，至少把名字报出来。
      step.buddies = extractBuddies(opened.body, count);
      step.details = step.buddies.map((name) => ({ name, rarity: "", note: "" }));
    }

    step.detail = step.details.length
      ? `开了 ${count} 次：${step.details.map((row) => row.text).join("；")}`
      : `开了 ${count} 次（服务端未返回名称）`;
    return step;
  }

  /**
   * 读一遍已拥有的 Buddy，返回 instance_id 集合。
   * 用来和开盒后的图鉴做差集，找出「这次新拿到的」。
   * @returns {Promise<Set<number>|undefined>} the id set, or undefined when unreadable.
   */
  async buddyInstanceIds() {
    const list = await this.call("GET", `${GROWTH}/buddy/list`);
    if (list.networkError || !apiOk(list.status, list.body)) return undefined;
    const buddies = dig(list.body, "buddies");
    if (!Array.isArray(buddies)) return undefined;
    return new Set(buddies.map((buddy) => asInt(buddy?.instance_id, -1)).filter((id) => id >= 0));
  }

  /**
   * 找出开盒之后新增的 Buddy，并带上品质。
   * @param {Set<number>} before - ids owned before opening.
   * @returns {Promise<object[]>} newly acquired buddies, newest first.
   */
  async newBuddiesSince(before) {
    const list = await this.call("GET", `${GROWTH}/buddy/list`);
    if (list.networkError || !apiOk(list.status, list.body)) return [];
    const buddies = dig(list.body, "buddies");
    if (!Array.isArray(buddies)) return [];
    return buddies
      .filter((buddy) => {
        const id = asInt(buddy?.instance_id, -1);
        return id >= 0 && !before.has(id);
      })
      .sort((a, b) => String(b?.acquired_at ?? "").localeCompare(String(a?.acquired_at ?? "")))
      .map((buddy) => ({
        name: typeof buddy?.name === "string" ? buddy.name : "",
        rarity: typeof buddy?.rarity === "string" ? buddy.rarity : "",
        personality: typeof buddy?.personality === "string" ? buddy.personality : "",
        source: typeof buddy?.source === "string" ? buddy.source : "",
      }));
  }

  // --------------------------------------------------------- 6. 连签兑换

  /**
   * 连签里程碑兑换（7 / 14 / 28 天档位）。解锁即兑换，顺手补签保住连签。
   * @returns {Promise<object>} the redeem step result.
   */
  async redeem() {
    const step = { name: "连签兑换", ok: true, credit: 0, redeemed: [], detail: "", skipped: false };
    const streak = await this.call("GET", `${GROWTH}/streak`);
    if (streak.networkError) return { ...step, ok: false, detail: `网络不可达：${streak.networkError}` };
    if (isAuthFailure(streak.status)) {
      this.authFailed = true;
      return { ...step, ok: false, detail: `登录态被拒绝（HTTP ${streak.status}）` };
    }
    if (!apiOk(streak.status, streak.body)) {
      return { ...step, ok: false, detail: `连签状态读取失败：${messageOf(streak.body) || `HTTP ${streak.status}`}` };
    }

    const data = streak.body?.data ?? {};
    step.days = asInt(dig(data, "streak")?.days ?? dig(data, "days"), 0);
    this.ledger.growthStreakDays = step.days;
    const summary = dig(data, "redemption_status") ?? {};

    for (const slot of REDEEM_TIERS) {
      const status = summary[slot.statusKey];
      if (!status || status === "claimed" || status === "locked") continue;
      const done = await this.call("POST", `${GROWTH}/redeem`, { tier: slot.tier, client_token: clientToken() });
      if (done.networkError) continue;
      if (isAuthFailure(done.status)) {
        this.authFailed = true;
        return { ...step, ok: false, detail: `登录态被拒绝（HTTP ${done.status}）` };
      }
      if (!apiOk(done.status, done.body)) continue;
      const credit = asInt(dig(done.body, "credit_granted"), 0);
      step.credit += this.credit("兑换", credit);
      step.redeemed.push(`${slot.label}${credit ? ` +${credit} 分` : ""}`);
    }

    step.detail = step.redeemed.length ? `兑换：${step.redeemed.join("、")}` : "没有可兑换的档位";
    if (!step.redeemed.length) step.skipped = true;
    return step;
  }

  // --------------------------------------------------------- 7. 连登抽奖

  /**
   * 限时连登抽奖。只在活动给出次数时抽，一轮最多一次（避免连抽把机会烧光）。
   * @returns {Promise<object>} the lottery step result.
   */
  async lottery() {
    const step = { name: "限时连登抽奖", ok: true, credit: 0, prize: "", detail: "", skipped: false };
    const chances = await this.call("GET", `${GROWTH}/lottery/chances`);
    if (chances.networkError) return { ...step, ok: false, detail: `网络不可达：${chances.networkError}` };
    if (isAuthFailure(chances.status)) {
      this.authFailed = true;
      return { ...step, ok: false, detail: `登录态被拒绝（HTTP ${chances.status}）` };
    }
    if (!apiOk(chances.status, chances.body)) {
      return { ...step, skipped: true, detail: "活动未开启或无次数接口" };
    }
    const balance = asInt(dig(chances.body, "balance"), 0);
    step.chances = balance;
    if (balance <= 0) return { ...step, skipped: true, detail: "当前没有抽奖次数" };

    const draw = await this.call("POST", `${GROWTH}/lottery/draw`, { client_token: clientToken() });
    if (draw.networkError) return { ...step, ok: false, detail: `抽奖请求未能送达：${draw.networkError}` };
    if (isAuthFailure(draw.status)) {
      this.authFailed = true;
      return { ...step, ok: false, detail: `登录态被拒绝（HTTP ${draw.status}）` };
    }
    if (!apiOk(draw.status, draw.body)) {
      return { ...step, ok: false, detail: `抽奖失败：${messageOf(draw.body) || `HTTP ${draw.status}`}` };
    }

    const data = draw.body?.data ?? {};
    const prize = dig(data, "prize_name") ?? dig(data, "prize") ?? "未知奖品";
    step.prize = typeof prize === "string" ? prize : String(prize);
    const credit = asInt(dig(data, "credit"), 0);
    step.credit = this.credit("抽奖", credit);
    step.needsAddress = dig(data, "need_address") === true || dig(data, "require_address") === true;
    step.detail = `抽到「${step.prize}」${credit ? ` +${credit} 积分` : ""}`
      + (step.needsAddress ? "（实物奖，需去成长中心填收货信息）" : "");
    if (balance > 1) step.detail += `，还剩 ${balance - 1} 次`;
    return step;
  }

  // --------------------------------------------------------------- 总编排

  /**
   * 跑完整一天的动作。任何一步失败都不会中断其余步骤，除了登录态被拒绝。
   * @returns {Promise<object>} the full report.
   */
  async run() {
    const startedAt = this.now();
    const steps = [];
    const warnings = [];
    const push = (step) => {
      steps.push(step);
      if (step.ok === false) warnings.push(`${step.name}：${step.detail}`);
      if (step.detail) this.log(`${step.name} — ${step.detail}`);
      return step;
    };

    push(await this.checkin());
    if (this.authFailed) return this.report(startedAt, steps, warnings);

    // 活跃上报必须早于任务：它推动成长中心计数，也点亮连登（兑换/抽奖的前提）。
    push(await this.reportActivity());
    if (this.authFailed) return this.report(startedAt, steps, warnings);

    push(await this.tasks());

    // 旅行：先领奖，再开盒，最后派出。三次读状态合并成一次。
    const travel = await this.travelStatus();
    push(await this.travelClaim(travel));
    if (this.authFailed) return this.report(startedAt, steps, warnings);

    // 盲盒和旅行是两套互不影响的系统：旅行回来会加能量，能量够了就能开盒。
    // 实测在 traveling 状态下开盒，旅行记录（record_id / arrive_at / 礼物）原样保留，
    // 所以这里不再因为 Buddy 在旅途中就跳过开盒。
    const afterClaim = await this.travelStatus();
    push(await this.blindBox());
    if (this.authFailed) return this.report(startedAt, steps, warnings);

    push(await this.travelDepart(afterClaim));
    if (this.authFailed) return this.report(startedAt, steps, warnings);

    push(await this.redeem());
    push(await this.lottery());

    return this.report(startedAt, steps, warnings);
  }

  /**
   * 只读巡检：一次拿全所有状态，不产生任何写操作。
   * @returns {Promise<object>} the status snapshot.
   */
  async status() {
    const [checkin, streak, travel, quota, lottery, tasks] = await Promise.all([
      this.call("POST", `${METER}/checkin-activity-status`, {}),
      this.call("GET", `${GROWTH}/streak`),
      this.travelStatus(),
      this.call("GET", `${GROWTH}/buddy/quota`),
      this.call("GET", `${GROWTH}/lottery/chances`),
      this.call("GET", `${GROWTH}/tasks`),
    ]);

    const checkinData = checkin.body?.data ?? {};
    const streakData = streak.body?.data ?? {};
    const taskList = dig(tasks.body, "tasks");
    const cost = asInt(dig(quota.body, "cost_per_open"), DEFAULT_BLIND_BOX_COST);
    const energy = asInt(dig(quota.body, "balance"), 0);

    let taskPending = 0;
    let taskClaimable = 0;
    let taskEnergy = 0;
    let taskWaiting = 0;
    let taskWaitingCredit = 0;
    let taskLimited = 0;
    let taskLimitedCredit = 0;
    let taskPermanent = 0;
    let taskPermanentCredit = 0;
    const soonDeadline = [];
    const nowMs = this.now().getTime();
    if (Array.isArray(taskList)) {
      for (const task of taskList) {
        if (!task || task.locked) continue;
        if (task.accept_status === "not_accepted") taskPending += 1;
        if (task.accept_status === "completed") taskClaimable += 1;
        if (task.accept_status === "accepted" || task.accept_status === "in_progress") {
          taskWaiting += 1;
          const credit = asInt(task.reward_credit, 0);
          taskWaitingCredit += credit;
          const endAt = task.valid_end ? Date.parse(task.valid_end) : NaN;
          if (Number.isFinite(endAt)) {
            taskLimited += 1;
            taskLimitedCredit += credit;
            soonDeadline.push({ title: task.title, credit, endAt });
          } else {
            taskPermanent += 1;
            taskPermanentCredit += credit;
          }
        }
        if (task.accept_status !== "claimed") taskEnergy += asInt(task.reward_energy, 0);
      }
    }
    // 只留还没过期的，按截止时间升序，方便「先做要过期的」。
    soonDeadline.sort((a, b) => a.endAt - b.endAt);
    const upcoming = soonDeadline.filter((row) => row.endAt >= nowMs).slice(0, 3);

    return {
      ok: checkin.status === 200 && streak.status === 200,
      checkin: {
        active: dig(checkinData, "active") !== false,
        todayCheckedIn: dig(checkinData, "today_checked_in") === true,
        streakDays: asInt(dig(checkinData, "streak_days"), 0),
        dailyCredit: asInt(dig(checkinData, "daily_credit"), 0),
        totalCredits: asInt(dig(checkinData, "total_credits"), 0),
      },
      streak: {
        days: asInt(dig(streakData, "streak")?.days ?? dig(streakData, "days"), 0),
        monthDays: asInt(dig(streakData, "streak")?.month_total_days ?? dig(streakData, "month_total_days"), 0),
        makeupCards: asInt(dig(streakData, "makeup_cards")?.balance ?? dig(streakData, "makeup_cards"), 0),
        redeemable: REDEEM_TIERS
          .filter((slot) => {
            const status = (dig(streakData, "redemption_status") ?? {})[slot.statusKey];
            return status && status !== "claimed" && status !== "locked";
          })
          .map((slot) => slot.tier),
      },
      travel: {
        state: travel.state ?? "unknown",
        dailyLimitReached: travel.dailyLimitReached === true,
        arriveAt: travel.arriveAt ?? 0,
        hoursLeft: travel.arriveAt && travel.serverNow
          ? Number(Math.max(0, (travel.arriveAt - travel.serverNow) / 3600).toFixed(2))
          : 0,
      },
      blindBox: {
        energy,
        cost,
        canOpen: energy >= cost,
        affordable: Math.floor(energy / cost),
      },
      lottery: { chances: asInt(dig(lottery.body, "balance"), 0) },
      tasks: {
        pending: taskPending,
        claimable: taskClaimable,
        waiting: taskWaiting,
        waitingCredit: taskWaitingCredit,
        limited: { count: taskLimited, credit: taskLimitedCredit },
        permanent: { count: taskPermanent, credit: taskPermanentCredit },
        deadlines: upcoming,
        energyAvailable: taskEnergy,
      },
      today: this.ledger,
    };
  }

  /**
   * 把这一轮的结果整理成回执。今日累计来自账本，所以多跑几次会累加。
   * @returns {object} a flat, renderable report.
   */
  report(startedAt, steps, warnings) {
    const today = this.ledger;
    const runTotal = steps.reduce((sum, step) => sum + (step.credit ?? 0), 0);
    const openedBuddies = steps.flatMap((step) => step.buddies ?? []);
    const travelClaimed = steps.find((step) => step.name === "猫猫旅行·领奖" && step.ok && !step.skipped);
    const travelDeparted = steps.find((step) => step.name === "猫猫旅行·派出" && step.ok && !step.skipped);
    const box = steps.find((step) => step.name === "开盲盒");
    const checkinStep = steps.find((step) => step.name === "每日签到");

    return {
      ok: !this.authFailed && warnings.length === 0,
      authFailed: this.authFailed,
      date: dateKey(startedAt),
      ranAt: startedAt.toISOString(),
      runCredit: runTotal,
      todayCredit: today.total ?? 0,
      todaySources: { ...today.sources },
      streakDays: checkinStep?.streakDays ?? 0,
      blindBoxes: {
        opened: box?.opened ?? 0,
        buddies: openedBuddies,
        details: box?.details ?? [],
        best: bestRarity(box?.details ?? []),
        energy: box?.energy ?? null,
        detail: box?.detail ?? "",
      },
      travel: {
        claimed: Boolean(travelClaimed),
        claimedCredit: travelClaimed?.credit ?? 0,
        departed: Boolean(travelDeparted),
        detail: travelDeparted?.detail ?? travelClaimed?.detail ?? "",
      },
      steps: steps.map((step) => ({
        name: step.name,
        ok: step.ok !== false,
        skipped: step.skipped === true,
        credit: step.credit ?? 0,
        detail: step.detail ?? "",
        // 任务步骤额外带上限时/常驻的明细，方便上层直接取结构化数据。
        ...(step.limited ? { limited: step.limited } : {}),
        ...(step.permanent ? { permanent: step.permanent } : {}),
      })),
      warnings,
    };
  }
}

/**
 * 一批开盒结果里最高的那个品质，用来在回执开头给个「这次手气如何」。
 * @param {Array<{rarity?: string}>} details - the opened buddies.
 * @returns {string} the best rarity label, or empty when unknown.
 */
function bestRarity(details) {
  const order = ["UR", "SSR", "SR", "R"];
  for (const code of order) {
    if (details.some((row) => (row?.rarity ?? "").toUpperCase().startsWith(code))) {
      return RARITY_LABEL[code] ?? code;
    }
  }
  return "";
}

/**
 * 稀有度代码的对照。服务端目前只出现 R 与 UR 两种，
 * 其余按「原样显示」处理，不猜、不编。
 */
const RARITY_LABEL = Object.freeze({
  R: "R（普通）",
  SR: "SR（稀有）",
  SSR: "SSR（超稀有）",
  UR: "UR（顶级）",
});

/**
 * 把一只 Buddy 说成一句人话：名字 + 品质 + 性格。
 * @param {{name?: string, rarity?: string, personality?: string}} buddy - one entry.
 * @returns {{text: string, name: string, rarity: string, note: string}} a display row.
 */
export function describeBuddy(buddy) {
  const name = buddy?.name || "未知 Buddy";
  const code = (buddy?.rarity || "").toUpperCase();
  const rarity = code ? (RARITY_LABEL[code] ?? code) : "";
  const personality = (buddy?.personality || "").trim();

  const head = rarity ? `${name}【${rarity}】` : name;
  // 性格是完整句子，取到第一个句号为止；没有句号就整句带上。
  // 之前按逗号切会让「你话还没问完」这种半句留在回执里，读着别扭。
  const note = personality ? personality.split("。")[0].trim() : "";
  return {
    text: note ? `${head}——${note}。` : head,
    name,
    rarity,
    note,
  };
}

/**
 * 从开盒响应里抠出 Buddy 名字（图鉴读不到时的兜底）。
 * @param {unknown} body - the /buddy/open response.
 * @param {number} count - how many boxes were opened.
 * @returns {string[]} extracted buddy names.
 */
function extractBuddies(body, count) {
  const data = body && typeof body === "object" ? (body.data ?? body) : {};
  const names = [];

  const collect = (value) => {
    if (typeof value === "string" && value.trim()) {
      names.push(value.trim());
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) collect(item);
      return;
    }
    if (value && typeof value === "object") {
      const label = value.name ?? value.buddy_name ?? value.title ?? value.display_name;
      if (typeof label === "string" && label.trim()) names.push(label.trim());
    }
  };

  collect(data.buddies);
  collect(data.buddy_list);
  collect(data.items);
  collect(data.rewards);
  if (!names.length) collect(data.buddy ?? data.name);
  if (!names.length && Array.isArray(data.opened)) collect(data.opened);

  const unique = [...new Set(names)];
  if (unique.length) return unique.slice(0, Math.max(count, unique.length));

  // 兜底：把响应里所有 name 字段抖出来，至少不吞掉服务端给的信息。
  const loose = [];
  const walk = (value, depth) => {
    if (depth > 4 || value === null || typeof value !== "object") return;
    if (Array.isArray(value)) {
      for (const item of value) walk(item, depth + 1);
      return;
    }
    if (typeof value.name === "string" && value.name.trim()) loose.push(value.name.trim());
    for (const nested of Object.values(value)) walk(nested, depth + 1);
  };
  walk(data, 0);
  return [...new Set(loose)].slice(0, Math.max(count, 1));
}

/**
 * 一份全新的「今日账本」。
 * @param {string} [date] - the day this ledger belongs to.
 * @returns {object} an empty ledger.
 */
export function emptyLedger(date) {
  return {
    date: date ?? dateKey(new Date()),
    total: 0,
    sources: {},
    checkinDays: 0,
    travelTrips: 0,
    blindBoxes: 0,
  };
}

/**
 * 跨天时重置账本，否则沿用今天的。
 * @param {object|undefined} ledger - the persisted ledger, if any.
 * @param {Date} now - current instant.
 * @returns {object} a ledger valid for today.
 */
export function rollLedger(ledger, now) {
  const today = dateKey(now);
  if (!ledger || ledger.date !== today || typeof ledger.sources !== "object" || ledger.sources === null) {
    return emptyLedger(today);
  }
  return { ...ledger, sources: { ...ledger.sources } };
}
