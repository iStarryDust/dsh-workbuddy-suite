/**
 * 签到层：挂在 WorkBuddy 模型接入插件内部，复用它的登录态。
 *
 * 分工很清楚：
 *
 * - **模型与登录** 归 `llm-workbuddy` 本体。它维护 `WORKBUDDY_LOGIN_SESSIONS`
 *   那份凭据，负责扫码授权、token 刷新、多账号切换。它的设置页就是唯一的登录入口。
 * - **签到与成长中心** 归这一层。它只读那份凭据，然后把每日签到、猫猫旅行、
 *   连签兑换、连登抽奖和盲盒做成工具，给 agent 和定时任务调用。
 *
 * 这样做的原因：token 刷新只能有一方负责。两个插件各刷各的，refresh token
 * 会互相失效，最后两边都登录不上。所以这里**绝不**自己发起刷新。
 *
 * @module dsh-workbuddy-suite/growth-layer
 */

import { credentialRef } from "@deepseek-ai/dsh-credentials";
import { launchEnvironmentOf } from "@deepseek-ai/dsh-launch-environment";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { GrowthRunner, rollLedger } from "./growth.js";
import { renderReport, renderStatus } from "./render.js";

/** 与主插件共用的凭据引用名（和 workbuddy-auth.js 保持一致）。 */
const SESSIONS_REF = "WORKBUDDY_LOGIN_SESSIONS";
const SESSION_REF = "WORKBUDDY_LOGIN_SESSION";
const ROUTING_REF = "WORKBUDDY_SESSION_ROUTING";
/** 客户端的 UA 指纹，服务端对缺这几个头的请求会拒绝。 */
const CLIENT_VERSION = "2.184.0";

/**
 * 登录状态类错误：带「该怎么办」的指引，工具层原样呈现给用户。
 */
export class LoginError extends Error {
  /** @param {string} message - 面向用户的中文指引。 */
  constructor(message) {
    super(message);
    this.name = "LoginError";
    this.needsLogin = true;
  }
}

/** @returns {string} 没登录时的完整指引。 */
export function guideNotLoggedIn() {
  return [
    "还没有登录 WorkBuddy，签到拿不到登录态。",
    "",
    "登录由本插件的模型部分负责（它就是设置里那个 WorkBuddy 中国区），所以：",
    "1. 打开「设置 → 模型」，找到 WorkBuddy 中国区；",
    "2. 点「登录」，会打开浏览器等你授权；",
    "3. 授权成功后回来，再让我跑一次就行。",
    "",
    "凭据只有一份，登录一次，模型和签到都能用。",
  ].join("\n");
}

/** @returns {string} 凭据损坏时的指引。 */
function guideBrokenCredential() {
  return [
    "WorkBuddy 的登录凭据不完整（缺少访问令牌），签到用不了。",
    "请到「设置 → 模型 → WorkBuddy 中国区」重新登录一次。",
  ].join("\n");
}

/** @returns {string} 真拿到 401/403 时的指引。 */
export function guideRejected() {
  return [
    "WorkBuddy 拒绝了这个登录态（HTTP 401/403），一般是令牌失效了。",
    "请到「设置 → 模型 → WorkBuddy 中国区」发一句话触发刷新，或重新登录一次。",
  ].join("\n");
}

/** @returns {string} 账号 id。 */
export function sessionIdOf(entry) {
  return entry?.account?.userId ?? entry?.id ?? "default";
}

/** @returns {any} parsed JSON, or undefined. */
function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * 组装请求头。
 * @param {string} token - access token.
 * @param {string} [domain] - account domain.
 * @param {object} [account] - account record.
 * @returns {Record<string, string>} headers.
 */
function buildHeaders(token, domain, account) {
  return {
    accept: "application/json",
    "content-type": "application/json",
    "user-agent": `CLI/${CLIENT_VERSION} CodeBuddy/${CLIENT_VERSION}`,
    "x-product": "SaaS",
    "x-ide-type": "CLI",
    "x-ide-name": "CodeBuddy",
    "x-ide-version": CLIENT_VERSION,
    authorization: `Bearer ${token}`,
    ...(domain ? { "X-Domain": domain } : {}),
    ...(account?.userId ? { "X-User-Id": account.userId } : {}),
    ...(account?.enterpriseId ? { "X-Enterprise-Id": account.enterpriseId, "X-Tenant-Id": account.enterpriseId } : {}),
  };
}

/**
 * 造一个带登录头的请求器。
 * @param {object} session - one stored session.
 * @returns {(method: string, path: string, body?: unknown) => Promise<{status: number, body: any}>} request function.
 */
export function makeClient(session) {
  const domain = session?.auth?.domain || "www.codebuddy.cn";
  const base = `https://${domain}`;
  const headers = buildHeaders(session.auth.accessToken, domain, session.account);
  return async (method, path, body) => {
    const response = await fetch(base + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });
    const text = await response.text();
    let parsed;
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      parsed = { raw: text.slice(0, 400) };
    }
    return { status: response.status, body: parsed };
  };
}

/**
 * 从凭据服务里挑出一个可用的 WorkBuddy 登录会话。
 *
 * 优先按 `accountId`；否则用 routing 记录的当前账号；再否则取第一个。
 * 这里**不做 token 刷新**（那是主插件的职责），也不因为 expiresAt 过期就拒绝：
 * 主插件会在下一次模型调用时刷好写回，硬拦只会误伤。
 *
 * @param {object} ctx - host context with `credentials`.
 * @param {string} [accountId] - explicit account to use.
 * @returns {Promise<{session: object, accountId: string, expired: boolean}>} the resolved session.
 */
export async function resolveSession(ctx, accountId) {
  const credentials = ctx.get("credentials");
  const env = launchEnvironmentOf(ctx);
  const read = async (name) => {
    const ref = credentialRef(name);
    const stored = await credentials?.resolve(ref);
    return stored?.value ?? env?.getFrom?.(ref, ["process", "project-env", "user-env"])?.value;
  };

  let store;
  const sessionsValue = await read(SESSIONS_REF);
  if (sessionsValue) {
    let parsed;
    try {
      parsed = JSON.parse(sessionsValue);
    } catch (error) {
      throw new LoginError("WorkBuddy 多账号凭据已损坏。请到「设置 → 模型 → WorkBuddy 中国区」重新登录。");
    }
    store = { sessions: Array.isArray(parsed?.sessions) ? parsed.sessions : [], activeId: parsed?.activeId };
  }

  if (!store?.sessions?.length) {
    const single = await read(SESSION_REF);
    if (!single) throw new LoginError(guideNotLoggedIn());
    try {
      store = { sessions: [JSON.parse(single)], activeId: undefined };
    } catch {
      throw new LoginError(guideBrokenCredential());
    }
  }

  const withAuth = store.sessions.filter((entry) => entry?.auth?.accessToken);
  if (!withAuth.length) throw new LoginError(guideBrokenCredential());

  let target;
  if (accountId) {
    target = withAuth.find((entry) => sessionIdOf(entry) === accountId);
    if (!target) {
      const known = withAuth.map((entry) => sessionIdOf(entry)).join("、");
      throw new Error(`找不到账号 ${accountId}。当前已登录的账号：${known || "（无）"}`);
    }
  } else {
    const routingValue = await read(ROUTING_REF);
    const lastUsed = routingValue ? safeJson(routingValue)?.lastUsed : undefined;
    target = (lastUsed?.mode === "token" && withAuth.find((entry) => sessionIdOf(entry) === lastUsed.accountId))
      || withAuth.find((entry) => sessionIdOf(entry) === store.activeId)
      || withAuth[0];
  }

  const expiresAt = Number(target?.auth?.expiresAt);
  return {
    session: target,
    accountId: sessionIdOf(target),
    expired: Number.isFinite(expiresAt) && expiresAt > 0 && expiresAt < Date.now(),
  };
}

/**
 * 登录失败时构造一个「能看懂」的工具返回值，而不是抛一堆栈。
 * @param {string} action - the requested action.
 * @param {unknown} error - what resolveSession threw.
 * @returns {object} a tool result carrying the guide.
 */
function loginFailure(action, error) {
  const needsLogin = error instanceof LoginError || error?.needsLogin === true;
  const text = error instanceof Error ? error.message : String(error);
  return {
    action,
    needsLogin,
    summary: needsLogin ? text : `读取 WorkBuddy 登录态失败：${text}`,
    report: { ok: false, needsLogin, error: text },
  };
}

/**
 * 把签到层挂到宿主上。
 *
 * 用 `ctx.inject` 而不是硬写进 inject 列表：`tools` / `credentials` 在纯模型
 * 场景（headless 之类）可能不存在，硬依赖会让整个模型接入一起挂掉。这里宁可
 * 签到层不启用，也不能影响哥哥正常对话。
 *
 * @param {object} ctx - host context.
 */
export function installGrowthLayer(ctx) {
  ctx.inject(["tools", "credentials"], (child) => {
    /** 每个账号一份今日账本，进程内保存，跨天自动重置。 */
    const ledgers = new Map();

    const ledgerFor = (accountId) => {
      const next = rollLedger(ledgers.get(accountId), new Date());
      ledgers.set(accountId, next);
      return next;
    };

    const runnerFor = (session, ledger, log) => new GrowthRunner({
      client: makeClient(session),
      ledger,
      identity: { userId: session?.account?.userId ?? "" },
      log,
    });

    child.tools.register(defineTool({
      name: "workbuddy_growth",
      description: [
        "运行 WorkBuddy 成长中心的自动化：每日签到、成长中心任务、猫猫旅行（先领奖励再派出）、",
        "连签兑换、限时连登抽奖，以及能量够 10 点时开盲盒。返回今日积分收益与盲盒开出的 Buddy 名字。",
        "action=status 只读巡检，不产生任何领取；action=run 执行一轮完整流程。",
      ].join(""),
      parameters: {
        action: {
          type: "string",
          required: true,
          description: "run 执行一轮完整自动化；status 只读查看当前状态。",
          enum: ["run", "status"],
        },
        accountId: {
          type: "string",
          description: "指定 WorkBuddy 账号 id；省略则用当前模型正在用的那个账号。",
        },
      },
      output: {
        schema: {
          type: "object",
          additionalProperties: true,
          properties: {
            action: { type: "string" },
            accountId: { type: "string" },
            needsLogin: { type: "boolean", description: "为 true 时表示需要先去登录" },
            summary: { type: "string", description: "可直接念给人听的中文回执" },
            report: { type: "json", description: "结构化结果：今日积分、各步骤状态、盲盒开出的 Buddy" },
          },
        },
        render(_args, value) {
          return [{ type: "text", text: String(value?.summary ?? "") }];
        },
      },
      timeoutMs: 60000,
      isConcurrencySafe: () => false,
      async execute(args) {
        let resolved;
        try {
          resolved = await resolveSession(child, args.accountId);
        } catch (error) {
          return loginFailure(args.action, error);
        }
        const { session, accountId } = resolved;
        const ledger = ledgerFor(accountId);
        const runner = runnerFor(session, ledger, (line) => child.logger?.debug?.(`workbuddy-growth: ${line}`));

        if (args.action === "status") {
          const snapshot = await runner.status();
          return { action: "status", accountId, summary: renderStatus(snapshot), report: snapshot };
        }

        const report = await runner.run();
        ledgers.set(accountId, ledger);
        if (report.authFailed) {
          return {
            action: "run",
            accountId,
            needsLogin: true,
            summary: `${renderReport(report)}\n\n${guideRejected()}`,
            report,
          };
        }
        return { action: "run", accountId, summary: renderReport(report), report };
      },
    }));

    child.tools.register(defineTool({
      name: "workbuddy_growth_status",
      description: "只读查看 WorkBuddy 成长中心状态：签到、连签、任务、猫猫旅行、盲盒能量、抽奖次数与今日收益。不做任何领取。",
      parameters: {
        accountId: { type: "string", description: "指定 WorkBuddy 账号 id；省略则用当前账号。" },
      },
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
      async execute(args) {
        let resolved;
        try {
          resolved = await resolveSession(child, args.accountId);
        } catch (error) {
          return loginFailure("status", error);
        }
        const runner = runnerFor(resolved.session, ledgerFor(resolved.accountId));
        const snapshot = await runner.status();
        return { summary: renderStatus(snapshot), status: snapshot };
      },
    }));

    // systemPrompt 同样是可选服务：有就补一段工具说明，没有就安静跳过。
    child.inject(["systemPrompt"], (promptCtx) => {
      promptCtx.systemPrompt.section({
        name: "tool:workbuddy-growth",
        order: 130,
        text: [
          "workbuddy_growth 可以在 WorkBuddy 成长中心做每日签到、领任务奖励、派猫猫旅行、连签兑换、",
          "限时连登抽奖，并在盲盒能量够 10 点时开盲盒。用 action=status 只看状态不动手，",
          "action=run 才真正领取。用户问「今天领了多少积分」「盲盒开出什么」时，优先用这个工具回答，",
          "不要凭记忆猜数字。",
        ].join(""),
      });
    });
  });
}
