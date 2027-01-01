window.__ModuleLoader__.load({
  id: "@istarry/dsh-workbuddy-suite",
  factory: (require) => {
    const ROUTE = "/dsh-llm-workbuddy/auth";
    const MARKER = "data-workbuddy-auth-switch";
    const AUTH_STATE_EVENT = "dsh-llm-workbuddy:auth-state";
    const PENDING_MARKER = "data-workbuddy-new-session-selector";
    const WORKBUDDY_PROVIDER_PATTERN = /(?:^|-)(?:work-?buddy|code-?buddy)(?:-|$)/;
    const React = require("react");
    const { createElement, useEffect, useRef, useState } = React;

    function isWorkBuddyProvider(value) {
      const normalized = String(value ?? "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      return normalized.length > 0 && WORKBUDDY_PROVIDER_PATTERN.test(normalized);
    }

    function isModLensWorkBuddyProvider(value) {
      const normalized = String(value ?? "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      return /^modlens-(?:work-?buddy|code-?buddy)(?:-|$)/.test(normalized);
    }

    function button(text) {
      const element = document.createElement("button");
      element.type = "button";
      element.className = "wb-button";
      element.textContent = text;
      Object.assign(element.style, {
        minHeight: "44px",
        padding: "0 12px",
        border: "1px solid var(--dsw-border-subtle, #d0d5dd)",
        borderRadius: "8px",
        background: "var(--dsw-surface-subtle, transparent)",
        color: "inherit",
        cursor: "pointer",
        whiteSpace: "nowrap",
        boxSizing: "border-box",
        font: "inherit",
        fontSize: "13px",
        fontWeight: "500",
        transition: "background-color 120ms ease, border-color 120ms ease, opacity 120ms ease",
      });
      return element;
    }

    function accountPicker() {
      const element = document.createElement("select");
      element.setAttribute("aria-label", "WorkBuddy 令牌账号");
      element.className = "wb-field-control wb-select";
      Object.assign(element.style, {
        minHeight: "44px",
        minWidth: "180px",
        maxWidth: "260px",
        flex: "1 1 220px",
        boxSizing: "border-box",
        padding: "0 10px",
        border: "1px solid var(--dsw-border-subtle, #d0d5dd)",
        borderRadius: "8px",
        background: "var(--dsw-surface-subtle, transparent)",
        color: "inherit",
        font: "inherit",
        fontSize: "13px",
      });
      return element;
    }

    function textInput(type, placeholder, ariaLabel) {
      const element = document.createElement("input");
      element.type = type;
      element.className = "wb-field-control";
      element.placeholder = placeholder;
      element.setAttribute("aria-label", ariaLabel);
      element.autocomplete = type === "password" ? "new-password" : "off";
      Object.assign(element.style, {
        minHeight: "44px",
        minWidth: "0",
        flex: "1 1 200px",
        boxSizing: "border-box",
        padding: "0 12px",
        border: "1px solid var(--dsw-border-subtle, #d0d5dd)",
        borderRadius: "8px",
        background: "var(--dsw-surface-subtle, transparent)",
        color: "inherit",
        font: "inherit",
        fontSize: "13px",
      });
      return element;
    }

    function fieldLabel(text) {
      const element = document.createElement("span");
      element.textContent = text;
      element.className = "wb-field-label";
      Object.assign(element.style, {
        flex: "0 0 auto",
        minWidth: "92px",
        fontSize: "13px",
        lineHeight: "20px",
        color: "var(--dsw-text-secondary, #667085)",
      });
      return element;
    }

    function row() {
      const element = document.createElement("div");
      Object.assign(element.style, {
        display: "flex",
        alignItems: "center",
        gap: "8px",
        flexWrap: "wrap",
        width: "100%",
      });
      return element;
    }

    function section() {
      const element = document.createElement("div");
      element.className = "wb-section";
      Object.assign(element.style, {
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        width: "100%",
        boxSizing: "border-box",
        padding: "10px 12px",
        border: "1px solid var(--dsw-border-subtle, #d0d5dd)",
        borderRadius: "10px",
        background: "var(--dsw-surface-subtle, rgba(0, 0, 0, 0.02))",
      });
      return element;
    }

    function setVisible(element, visible, display = "flex") {
      element.hidden = !visible;
      element.style.setProperty("display", visible ? display : "none", "important");
    }

    function isWorkBuddy(input) {
      const editor = input.parentElement?.parentElement;
      if (!editor) return false;
      if (isWorkBuddyProvider(editor.textContent)) return true;
      const provider = editor.parentElement?.querySelector('select[aria-label="提供方"]')?.value;
      return isWorkBuddyProvider(provider);
    }

    function accountText(account) {
      const label = account?.accountName || account?.label || account?.account?.displayName || account?.account?.email || account?.account?.userId || "未命名账号";
      const userId = account?.userId || account?.account?.userId;
      return userId && userId !== label ? `${label} · ${String(userId).slice(0, 8)}` : label;
    }

    function accountLabel(account) {
      return account?.accountName || account?.label || account?.account?.displayName || account?.account?.email || account?.account?.userId || "未命名账号";
    }

    function apiKeyText(key) {
      const label = key?.label || (key?.kind === "environment" ? `环境变量 ${key.ref}` : "DSH 保存的 API Key");
      const suffix = key?.masked ? ` · ${key.masked}` : "";
      return key?.configured === false ? `${label}（不可用）` : `${label}${suffix}`;
    }

    function apiKeyLabel(key) {
      return key?.label || (key?.kind === "environment" ? `环境变量 ${key.ref}` : "DSH 保存的 API Key");
    }

    function formatCredits(value) {
      const number = Number(value);
      return Number.isFinite(number) ? number.toLocaleString("zh-CN", { maximumFractionDigits: 2 }) : "—";
    }

    function expiryText(segments, now = Date.now()) {
      const known = (Array.isArray(segments) ? segments : []).filter((s) => s.remaining > 0 && typeof s.expiresAt === "number" && Number.isFinite(s.expiresAt)).sort((a, b) => a.expiresAt - b.expiresAt);
      if (!known.length) return "到期时间未知";
      const first = known[0], amount = known.filter((s) => s.expiresAt === first.expiresAt).reduce((n, s) => n + Number(s.remaining), 0);
      const delta = first.expiresAt - now;
      const remaining = delta <= 0 ? "已到期，待服务端更新" : delta < 3600_000 ? "不足 1 小时后到期" : delta < 86400_000 ? Math.ceil(delta / 3600_000) + " 小时后到期" : Math.ceil(delta / 86400_000) + " 天后到期";
      return formatCredits(amount) + " 积分" + (delta <= 0 ? "：" : "将于 ") + remaining;
    }

    function expiryDate(value) {
      return typeof value === "number" && Number.isFinite(value)
        ? new Date(value).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false }) + "（北京时间）" : "到期时间未知";
    }

    function creditDistribution(segments, now = Date.now()) {
      const groups = [
        { label: "3 天内到期", value: 0, color: "#fb923c" },
        { label: "4–7 天到期", value: 0, color: "#facc15" },
        { label: "7 天后到期", value: 0, color: "#818cf8" },
        { label: "到期未知", value: 0, color: "#94a3b8" },
      ];
      for (const item of Array.isArray(segments) ? segments : []) {
        const amount = Number(item.remaining);
        if (!Number.isFinite(amount) || amount <= 0) continue;
        const delta = typeof item.expiresAt === "number" && Number.isFinite(item.expiresAt) ? item.expiresAt - now : null;
        groups[delta === null ? 3 : delta <= 3 * 86400_000 ? 0 : delta <= 7 * 86400_000 ? 1 : 2].value += amount;
      }
      return groups;
    }

    function creditChart(segments) {
      const groups = creditDistribution(segments), total = groups.reduce((sum, group) => sum + group.value, 0);
      const chart = document.createElement("div"), bar = document.createElement("div"), legend = document.createElement("div");
      chart.className = "wb-credit-chart";
      bar.className = "wb-credit-track";
      bar.setAttribute("role", "img");
      bar.setAttribute("aria-label", total ? groups.filter((g) => g.value).map((g) => g.label + " " + formatCredits(g.value) + " 积分").join("，") : "暂无积分批次数据");
      legend.className = "wb-credit-legend";
      for (const group of groups.filter((g) => g.value > 0)) {
        const part = document.createElement("span"), label = document.createElement("span"), dot = document.createElement("i");
        part.style.width = (group.value / total * 100) + "%";
        part.style.background = dot.style.background = group.color;
        part.title = group.label + "：" + formatCredits(group.value) + " 积分";
        dot.setAttribute("aria-hidden", "true");
        label.append(dot, group.label + " " + formatCredits(group.value));
        bar.append(part);
        legend.append(label);
      }
      if (!total) legend.textContent = "暂无积分批次数据";
      chart.append(bar, legend);
      return chart;
    }

    function creditDetails(segments, withChart = true) {
      const details = document.createElement("details"), summary = document.createElement("summary");
      summary.textContent = "积分批次与到期时间";
      details.append(summary);
      details.className = "wb-credit-details";
      const list = Array.isArray(segments) ? segments : [];
      if (!list.length) details.append("暂无积分批次数据，到期时间未知");
      else if (withChart) details.append(creditChart(list));
      for (const item of list) {
        const line = document.createElement("div");
        line.textContent = String(item.source || "积分") + " · " + formatCredits(item.remaining) + " 积分 · " + expiryDate(item.expiresAt) + (typeof item.expiresAt === "number" && Number.isFinite(item.expiresAt) ? " · " + expiryText([item]) : "");
        line.style.overflowWrap = "anywhere";
        details.append(line);
      }
      return details;
    }

    async function authRequest(path, body, sessionId) {
      const options = {
        method: body === undefined ? "GET" : "POST",
        cache: "no-store",
      };
      if (body !== undefined) {
        options.headers = { "content-type": "application/json" };
        options.body = JSON.stringify({ ...body, ...(sessionId && body.sessionId === undefined ? { sessionId: String(sessionId) } : {}) });
      }
      const query = sessionId && body === undefined ? `?sessionId=${encodeURIComponent(String(sessionId))}` : "";
      const response = await fetch(`${ROUTE}/${path}${query}`, options);
      const text = await response.text();
      let result = {};
      try {
        result = text ? JSON.parse(text) : {};
      } catch {
        result = {};
      }
      if (!response.ok || result.ok === false) {
        const error = new Error(result.message || `请求失败（${response.status}）`);
        error.status = response.status;
        throw error;
      }
      return result;
    }

    function notifyAuthState() {
      if (typeof window !== "undefined") window.dispatchEvent(new Event(AUTH_STATE_EVENT));
      if (typeof document !== "undefined") {
        for (const panel of document.querySelectorAll(`[${PENDING_MARKER}]`)) {
          delete panel.dataset.loaded;
          mountPendingSelector();
        }
      }
    }

    function selectedProvider(selection) {
      return selection?.next?.provider ?? selection?.lastUsed?.provider ?? selection?.provider;
    }

    function pendingCredentialOptions(status, mode) {
      return mode === "token"
        ? (Array.isArray(status.accounts) ? status.accounts : []).map((account) => ({ id: account.id, label: accountText(account) }))
        : (Array.isArray(status.apiKeys) ? status.apiKeys : []).map((key) => ({ id: key.id, label: apiKeyText(key), disabled: key.configured === false }));
    }

    function createPendingSelector() {
      installAccountVisualStyles();
      const panel = document.createElement("div");
      panel.className = "wb-pending-selector";
      panel.setAttribute(PENDING_MARKER, "");
      panel.setAttribute("role", "group");
      panel.setAttribute("aria-label", "WorkBuddy 新会话凭证");
      Object.assign(panel.style, {
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",
        flexWrap: "wrap",
        gap: "6px",
        width: "100%",
        maxWidth: "var(--dsh-composer-card-max-width, 720px)",
        margin: "0 auto 8px",
        padding: "0 8px",
        color: "var(--dsw-text-tertiary, #98a2b3)",
        fontSize: "12px",
        lineHeight: "20px",
      });
      const label = document.createElement("span");
      label.textContent = "新会话默认凭证";
      const mode = document.createElement("select");
      mode.setAttribute("aria-label", "新会话认证模式");
      mode.className = "wb-select wb-select-compact";
      const credential = document.createElement("select");
      credential.setAttribute("aria-label", "新会话 WorkBuddy 凭证");
      credential.className = "wb-select wb-select-compact";
      for (const element of [mode, credential]) Object.assign(element.style, {
        boxSizing: "border-box",
        minWidth: "0",
        maxWidth: "min(240px, 100%)",
        height: "28px",
        padding: "0 6px",
        border: "1px solid var(--dsw-border-subtle, #d0d5dd)",
        borderRadius: "7px",
        background: "var(--dsw-surface-subtle, transparent)",
        color: "inherit",
        font: "inherit",
        fontSize: "12px",
      });
      const hint = document.createElement("span");
      hint.textContent = "发送时自动绑定所选凭证";
      hint.style.color = "var(--dsw-text-tertiary, #98a2b3)";
      panel.append(label, mode, credential, hint);
      panel._workbuddyMode = mode;
      panel._workbuddyCredential = credential;
      panel._workbuddyHint = hint;
      const apply = async () => {
        if (panel.dataset.busy === "1") return;
        const value = credential.value;
        if (!value || credential.selectedOptions[0]?.disabled) return;
        panel.dataset.busy = "1";
        mode.disabled = true;
        credential.disabled = true;
        hint.textContent = "正在保存新会话默认凭证…";
        try {
          const next = mode.value === "token"
            ? await authRequest("token", { accountId: value })
            : await authRequest("api-key", { keyId: value });
          renderPendingSelector(panel, next);
          notifyAuthState();
        } catch (error) {
          hint.textContent = error instanceof Error ? error.message : "保存新会话凭证失败";
          hint.style.color = "var(--dsw-text-danger, light-dark(#c62828,#fda4af))";
        } finally {
          delete panel.dataset.busy;
          mode.disabled = false;
          credential.disabled = false;
        }
      };
      mode.addEventListener("change", () => {
        renderPendingOptions(panel, panel._workbuddyStatus, mode.value);
        void apply();
      });
      credential.addEventListener("change", () => void apply());
      return panel;
    }

    function renderPendingOptions(panel, status, preferredMode) {
      if (!status) return;
      const tokenOptions = pendingCredentialOptions(status, "token");
      const apiOptions = pendingCredentialOptions(status, "api-key");
      const tokenAvailable = tokenOptions.length > 0;
      const apiAvailable = apiOptions.some((option) => !option.disabled);
      if (!status.routingEnabled || (!tokenAvailable && !apiAvailable)) {
        panel.hidden = true;
        panel.style.setProperty("display", "none", "important");
        return;
      }
      panel.hidden = false;
      panel.style.setProperty("display", "flex", "important");
      const suggestedMode = status.suggestedBinding?.mode;
      const modeAvailable = (value) => value === "token" ? tokenAvailable : value === "api-key" && apiAvailable;
      const mode = modeAvailable(preferredMode)
        ? preferredMode
        : modeAvailable(suggestedMode)
          ? suggestedMode
          : status.mode === "token" && tokenAvailable ? "token" : "api-key";
      const modeSelect = panel._workbuddyMode;
      const credentialSelect = panel._workbuddyCredential;
      modeSelect.replaceChildren();
      for (const [value, label, disabled] of [["token", "令牌", !tokenAvailable], ["api-key", "API Key", !apiAvailable]]) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        option.disabled = disabled;
        modeSelect.append(option);
      }
      modeSelect.value = mode;
      const options = mode === "token" ? tokenOptions : apiOptions;
      credentialSelect.replaceChildren(...options.map((entry) => {
        const option = document.createElement("option");
        option.value = entry.id;
        option.textContent = entry.label;
        option.disabled = entry.disabled === true;
        return option;
      }));
      const activeId = mode === "token"
        ? status.suggestedAccountId ?? status.activeAccountId
        : status.suggestedApiKeyId ?? status.activeApiKeyId;
      if (activeId && options.some((entry) => entry.id === activeId && !entry.disabled)) credentialSelect.value = activeId;
      panel._workbuddyHint.textContent = "发送时自动绑定所选凭证";
      panel._workbuddyHint.style.color = "var(--dsw-text-tertiary, #98a2b3)";
    }

    function renderPendingSelector(panel, status) {
      panel._workbuddyStatus = status;
      renderPendingOptions(panel, status, panel._workbuddyMode.value);
    }

    function mountPendingSelector() {
      if (typeof document === "undefined") return;
      const seats = Array.from(document.querySelectorAll("[data-composer-seat]"));
      const seat = seats.find((candidate) => candidate.closest('[data-phase="hero"]'));
      const panels = Array.from(document.querySelectorAll(`[${PENDING_MARKER}]`));
      if (!seat) {
        for (const panel of panels) panel.remove();
        return;
      }
      for (const panel of panels) {
        if (panel.parentElement !== seat) panel.remove();
      }
      const panel = seat.querySelector(`[${PENDING_MARKER}]`) ?? createPendingSelector();
      if (!panel.parentElement) seat.append(panel);
      if (panel.dataset.loading === "1" || panel.dataset.loaded === "1") return;
      panel.dataset.loading = "1";
      authRequest("status")
        .then((status) => {
          panel.dataset.loaded = "1";
          renderPendingSelector(panel, status);
        })
        .catch(() => {
          panel.hidden = true;
          panel.style.setProperty("display", "none", "important");
        })
        .finally(() => {
          delete panel.dataset.loading;
        });
    }

    function creditRingBackground(segments) {
      const groups = creditDistribution(segments).filter((g) => g.value > 0), total = groups.reduce((n, g) => n + g.value, 0);
      if (!total) return "conic-gradient(#94a3b8 0% 100%)";
      let start = 0;
      return "conic-gradient(" + groups.map((group, index) => {
        const end = index === groups.length - 1 ? 100 : start + group.value / total * 100;
        const part = group.color + " " + start + "% " + end + "%";
        start = end;
        return part;
      }).join(", ") + ")";
    }

    function CreditExpiryRing({ segments, credits, accountName, creditError }) {
      const trigger = useRef(null);
      useEffect(() => {
        const anchor = trigger.current;
        if (!anchor) return;
        installAccountVisualStyles();
        const bubble = document.createElement("div"), heading = document.createElement("strong"), owner = document.createElement("div"), visual = document.createElement("div"), ring = document.createElement("div"), center = document.createElement("div"), amount = document.createElement("strong"), caption = document.createElement("small"), legend = document.createElement("div"), upcoming = document.createElement("div"), batches = document.createElement("div");
        const id = "wb-credit-bubble-" + Math.random().toString(36).slice(2);
        bubble.id = id;
        bubble.className = "wb-credit-bubble";
        bubble.setAttribute("role", "tooltip");
        bubble.hidden = true;
        heading.textContent = "积分到期分布";
        owner.className = "wb-credit-bubble-owner";
        owner.textContent = accountName || "当前会话账号";
        visual.className = "wb-credit-bubble-visual";
        ring.className = "wb-credit-big-ring";
        ring.style.background = creditRingBackground(segments);
        center.className = "wb-credit-ring-center";
        amount.textContent = typeof credits === "number" ? formatCredits(credits) : "—";
        caption.textContent = "剩余积分";
        center.append(amount, caption); ring.append(center);
        legend.className = "wb-credit-bubble-legend";
        for (const group of creditDistribution(segments).filter((g) => g.value > 0)) {
          const line = document.createElement("div"), dot = document.createElement("i");
          dot.style.background = group.color;
          line.append(dot, group.label + " · " + formatCredits(group.value));
          legend.append(line);
        }
        if (!legend.childNodes.length) legend.textContent = "暂无批次数据";
        visual.append(ring, legend);
        upcoming.className = "wb-credit-upcoming";
        upcoming.textContent = creditError || expiryText(segments);
        batches.className = "wb-credit-bubble-batches";
        batches.tabIndex = 0;
        batches.setAttribute("aria-label", "积分批次到期明细");
        const items = Array.isArray(segments) ? [...segments].sort((a, b) => (a.expiresAt ?? Infinity) - (b.expiresAt ?? Infinity)) : [];
        for (const item of items) {
          const line = document.createElement("div"), title = document.createElement("div"), detail = document.createElement("small");
          title.textContent = String(item.source || "积分") + " · " + formatCredits(item.remaining) + " 积分";
          detail.textContent = expiryDate(item.expiresAt) + (typeof item.expiresAt === "number" && Number.isFinite(item.expiresAt) ? " · " + expiryText([item]) : "");
          line.append(title, detail);batches.append(line);
        }
        if (!items.length) batches.textContent = "服务端尚未返回有效的积分批次信息";
        bubble.append(heading, owner, visual, upcoming, batches);
        document.body.append(bubble);
        anchor.setAttribute("aria-controls", id);
        let closeTimer;
        function position() {
          const rect = anchor.getBoundingClientRect();
          bubble.style.width = Math.min(380, window.innerWidth - 24) + "px";
          const above = rect.top - 22, below = window.innerHeight - rect.bottom - 22;
          const useAbove = above >= below;
          bubble.style.maxHeight = Math.min(window.innerHeight - 24, Math.max(180, useAbove ? above : below)) + "px";
          const size = bubble.getBoundingClientRect();
          bubble.style.left = Math.max(12, Math.min(rect.right - size.width, window.innerWidth - size.width - 12)) + "px";
          bubble.style.top = Math.max(12, useAbove ? rect.top - size.height - 10 : Math.min(rect.bottom + 10, window.innerHeight - size.height - 12)) + "px";
        }
        function open() { window.clearTimeout(closeTimer); bubble.hidden = false; anchor.setAttribute("aria-expanded", "true"); anchor.setAttribute("aria-describedby", id); position(); }
        function close() { bubble.hidden = true; anchor.setAttribute("aria-expanded", "false"); anchor.removeAttribute("aria-describedby"); }
        function later() { window.clearTimeout(closeTimer); closeTimer = window.setTimeout(() => { if (!bubble.contains(document.activeElement) && document.activeElement !== anchor) close(); }, 160); }
        function outside(event) { if (!anchor.contains(event.target) && !bubble.contains(event.target)) close(); }
        function scroll(event) { if (!bubble.contains(event.target)) close(); }
        function escape(event) { if (event.key === "Escape") close(); }
        anchor.addEventListener("mouseenter", open);anchor.addEventListener("mouseleave", later);
        anchor.addEventListener("focus", open);anchor.addEventListener("blur", later);anchor.addEventListener("click", open);
        bubble.addEventListener("mouseenter", open);bubble.addEventListener("mouseleave", later);bubble.addEventListener("focusin", open);bubble.addEventListener("focusout", later);
        window.addEventListener("keydown", escape);window.addEventListener("resize", close);window.addEventListener("scroll", scroll, true);window.addEventListener("pointerdown", outside);
        return () => {
          window.clearTimeout(closeTimer);bubble.remove();
          anchor.removeEventListener("mouseenter", open);anchor.removeEventListener("mouseleave", later);anchor.removeEventListener("focus", open);anchor.removeEventListener("blur", later);anchor.removeEventListener("click", open);
          anchor.removeAttribute("aria-controls");anchor.removeAttribute("aria-describedby");
          window.removeEventListener("keydown", escape);window.removeEventListener("resize", close);window.removeEventListener("scroll", scroll, true);window.removeEventListener("pointerdown", outside);
        };
      }, [segments, credits, accountName, creditError]);
      return createElement("button", { ref: trigger, type: "button", className: "wb-credit-mini-trigger", "aria-label": "查看积分到期分布", "aria-expanded": "false" }, createElement("span", { className: "wb-credit-mini-ring", "aria-hidden": true, style: { background: creditRingBackground(segments) } }));
    }

    function WorkBuddyCreditsDock({ useProjection, sessionId }) {
      let selection;
      try {
        selection = typeof useProjection === "function" ? useProjection("modelSelection") : undefined;
      } catch {
        selection = undefined;
      }
      const provider = selectedProvider(selection);
      const selected = isWorkBuddyProvider(provider);
      const modlens = isModLensWorkBuddyProvider(provider);
      const [state, setState] = useState(null);

      useEffect(() => {
        let disposed = false;
        let requestId = 0;
        const load = async () => {
          const currentRequestId = ++requestId;
          if (!selected) {
            setState(null);
            return;
          }
          setState({ mode: "token", creditLoading: true, credits: undefined, segments: [], todayUsage: null, creditError: null, todayUsageError: null });
          let status;
          try {
            status = await authRequest("status", undefined, sessionId);
          } catch {
            if (!disposed && currentRequestId === requestId) setState(null);
            return;
          }
          if (disposed || currentRequestId !== requestId) return;
          if (status.mode !== "token" || !status.activeAccountId) {
            setState({ ...status, creditLoading: false });
            return;
          }
          try {
            const result = await authRequest("credits", { accountId: status.activeAccountId }, sessionId);
            if (!disposed && currentRequestId === requestId) setState({ ...status, ...result, creditLoading: false });
          } catch (error) {
            if (!disposed && currentRequestId === requestId) {
              const message = error instanceof Error ? error.message : "查询 WorkBuddy 积分失败";
              setState({
                ...status,
                credits: null, segments: [],
                creditLoading: false,
                creditError: message,
                todayUsage: null,
                todayUsageError: "查询 WorkBuddy 今日请求量失败",
              });
            }
          }
        };
        load();
        const onAuthState = () => load();
        window.addEventListener(AUTH_STATE_EVENT, onAuthState);
        const timer = window.setInterval(load, 60_000);
        return () => {
          disposed = true;
          window.removeEventListener(AUTH_STATE_EVENT, onAuthState);
          window.clearInterval(timer);
        };
      }, [provider, selected, sessionId]);

      const hasTokenAccount = state?.mode === "token" && Boolean(state.activeAccountId);
      if (!selected || !state || (!state.routingEnabled && state.mode !== "token") || (!state.routingEnabled && state.mode === "token" && !state.activeAccountId) || (!sessionId && !hasTokenAccount)) return null;
      const creditsText = state.creditLoading
        ? "剩余积分：读取中…"
        : state.unlimited
          ? "剩余积分：不限量"
          : typeof state.credits === "number" && Number.isFinite(state.credits)
            ? `剩余积分：${formatCredits(state.credits)}`
            : state.creditError
              ? "剩余积分：暂不可用"
              : "剩余积分：—";
      const today = state.todayUsage;
      const usageText = today?.synced === true
        ? `今日请求：${Number.isFinite(Number(today.count)) ? Number(today.count) : 0} 次 · 用量 ${formatCredits(today.used)} 积分`
        : state.creditLoading
          ? "今日请求：读取中…"
          : state.todayUsageError
            ? "今日请求：暂不可用"
            : "今日请求：—";
      const modlensHint = modlens ? createElement("span", {
        "data-workbuddy-modlens-hint": true,
        title: "ModLens 会先处理会话中的历史图片，首次响应可能较慢；若超时、无响应或返回 429，请检查视觉引擎登录、网络和额度。纯文本任务可切换 WorkBuddy 直连。",
        style: {
          flex: "1 1 100%",
          minWidth: 0,
          color: "var(--dsw-text-tertiary, #98a2b3)",
          fontSize: "11px",
          lineHeight: "16px",
          textAlign: "right",
        },
      }, "ModLens：历史图片会先处理，响应较慢或出现 429 时请检查视觉引擎与额度；纯文本可切换 WorkBuddy 直连") : null;
      const activeAccount = Array.isArray(state.accounts) ? state.accounts.find((account) => account.id === state.activeAccountId) : undefined;
      const credentialOptions = state.mode === "token"
        ? (Array.isArray(state.accounts) ? state.accounts.map((account) => createElement("option", { key: account.id, value: account.id }, accountText(account))) : [])
        : (Array.isArray(state.apiKeys) ? state.apiKeys.map((key) => createElement("option", { key: key.id, value: key.id, disabled: key.configured === false }, apiKeyText(key))) : []);
      const confirmBindingChange = (message) => typeof window === "undefined" || window.confirm(message);
      const applyBindingResult = async (result) => {
        setState(result);
        if (result.mode === "token" && result.activeAccountId) {
          try {
            const credits = await authRequest("credits", { accountId: result.activeAccountId }, sessionId);
            setState({ ...result, ...credits, creditLoading: false });
          } catch (error) {
            setState({
              ...result,
              credits: null, segments: [],
              creditLoading: false,
              creditError: error instanceof Error ? error.message : "查询 WorkBuddy 积分失败",
              todayUsage: null,
              todayUsageError: "查询 WorkBuddy 今日请求量失败",
            });
          }
        }
      };
      const bindCredential = async (mode, value, failureMessage) => {
        try {
          const result = mode === "token"
            ? await authRequest("token", { accountId: value }, sessionId)
            : await authRequest("api-key", { keyId: value }, sessionId);
          await applyBindingResult(result);
        } catch (error) {
          setState({ ...state, creditError: error instanceof Error ? error.message : failureMessage });
        }
      };
      const onSessionCredentialChange = async (event) => {
        if (!state.routingEnabled || !sessionId) return;
        const value = event.target.value;
        if (!confirmBindingChange("切换后，当前已发出的请求继续使用原凭证；后续模型调用将使用新凭证。确定切换吗？")) {
          event.target.value = state.mode === "token" ? state.activeAccountId ?? "" : state.activeApiKeyId ?? "";
          return;
        }
        await bindCredential(state.mode, value, "切换会话凭证失败");
      };
      const onSessionModeChange = async (event) => {
        if (!state.routingEnabled || !sessionId) return;
        const mode = event.target.value;
        const value = mode === "token" ? state.accounts?.[0]?.id : state.apiKeys?.find((key) => key.configured)?.id;
        if (!value) return;
        if (!confirmBindingChange("切换后，当前已发出的请求继续使用原凭证；后续模型调用将使用新凭证。确定切换认证模式吗？")) {
          event.target.value = state.mode;
          return;
        }
        await bindCredential(mode, value, "切换会话认证模式失败");
      };
      const onUnbind = async () => {
        if (!state.routingEnabled || !sessionId || !state.sessionBinding) return;
        if (!confirmBindingChange("解除后，当前会话将在下一次模型调用时绑定当前默认凭证。确定解除吗？")) return;
        try {
          await applyBindingResult(await authRequest("unbind", {}, sessionId));
        } catch (error) {
          setState({ ...state, creditError: error instanceof Error ? error.message : "解除会话凭证失败" });
        }
      };
      const actionStyle = { border: "0", padding: "0 2px", background: "transparent", color: "inherit", font: "inherit", fontSize: "12px", cursor: "pointer", textDecoration: "underline" };
      const sessionControls = state.routingEnabled && sessionId ? createElement(
        "span",
        { "data-workbuddy-session-controls": true, style: { display: "inline-flex", alignItems: "center", justifyContent: "flex-end", flex: "1 1 100%", flexWrap: "wrap", gap: "4px", minWidth: 0, maxWidth: "100%" } },
        createElement("span", { title: state.sessionBinding ? "当前会话已使用独立凭证" : "当前会话未绑定，下次发送将固化当前默认凭证" }, state.sessionBinding ? "已绑定" : "未绑定"),
        createElement("select", { className: "wb-select wb-select-compact", value: state.mode, onChange: onSessionModeChange, "aria-label": "当前会话认证模式", style: { border: "0", background: "transparent", color: "inherit", font: "inherit", fontSize: "12px", minWidth: 0, maxWidth: "110px" } },
          createElement("option", { value: "token" }, "令牌"),
          createElement("option", { value: "api-key" }, "API Key"),
        ),
        createElement("select", { className: "wb-select wb-select-compact", value: state.mode === "token" ? state.activeAccountId ?? "" : state.activeApiKeyId ?? "", onChange: onSessionCredentialChange, "aria-label": "当前会话凭证", style: { border: "0", background: "transparent", color: "inherit", font: "inherit", fontSize: "12px", minWidth: 0, maxWidth: "190px" } }, credentialOptions),
        state.sessionBinding ? createElement("button", { type: "button", onClick: onUnbind, title: "解除当前绑定，下次发送时重新绑定默认凭证", style: actionStyle }, "解除绑定") : null,
        createElement("span", { "aria-hidden": true, style: { opacity: 0.55, padding: "0 2px" } }, "·"),
      ) : null;
      return createElement(
        "div",
        {
          className: "dsh-workbuddy-credits",
          "data-workbuddy-credits": true,
          "data-workbuddy-session-aware": state.routingEnabled ? true : undefined,
          role: "status",
          "aria-live": "polite",
          title: [activeAccount ? `当前账号：${accountText(activeAccount)}` : "", state.creditError, state.todayUsageError].filter(Boolean).join("；") || undefined,
          style: {
            boxSizing: "border-box",
            minWidth: 0,
            width: "100%",
            maxWidth: "100%",
            minHeight: "20px",
            padding: "0",
            display: "inline-flex",
            flexWrap: "wrap",
            gap: "2px 8px",
            flex: "0 1 auto",
            justifyContent: "flex-end",
            alignItems: "center",
            color: "var(--dsw-text-tertiary, #98a2b3)",
            fontSize: "12px",
            lineHeight: "18px",
            fontVariantNumeric: "tabular-nums",
            whiteSpace: "normal",
            overflow: "visible",
            textOverflow: "clip",
          },
        },
        sessionControls,
        state.mode === "token" ? createElement("span", { style: { display: "inline-flex", alignItems: "center", gap: "4px" } }, creditsText,
          !state.creditLoading && !state.unlimited ? createElement(CreditExpiryRing, { segments: state.segments, credits: state.credits, creditError: state.creditError, accountName: activeAccount ? accountText(activeAccount) : "" }) : null,
        ) : null,
        state.mode === "token" ? createElement("span", { "aria-hidden": true, style: { opacity: 0.55, padding: "0 4px" } }, "·") : null,
        state.mode === "token" ? createElement("span", null, usageText) : createElement("span", null, "当前会话 API Key"),
        modlensHint,
      );
    }

    function installComposerDockLayout() {
      if (typeof document === "undefined" || document.querySelector('style[data-plugin-css="dsh-llm-workbuddy-composer-dock"]')) return;
      const style = document.createElement("style");
      style.dataset.plugin = "@axiaohungry/dsh-llm-workbuddy";
      style.dataset.pluginCss = "dsh-llm-workbuddy-composer-dock";
      style.textContent = `
[data-slot="conversation.composer.dock"]:has(> [data-composer-stats]),
[data-slot="conversation.composer.dock"]:has(> [data-workbuddy-credits]) {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  display: grid !important;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  padding: 0 4px 4px;
  overflow: hidden;
}
[data-slot="conversation.composer.dock"] > [data-composer-stats] {
  grid-column: 2;
  width: auto !important;
  max-width: 100%;
  min-width: 0;
  margin: 0 !important;
}
[data-slot="conversation.composer.dock"] > [data-workbuddy-credits] {
  grid-column: 3;
  justify-self: end;
  width: 100% !important;
  max-width: 100%;
  min-width: 0;
  margin: 0 !important;
}
[data-slot="conversation.composer.dock"] > [data-workbuddy-credits] > span {
  min-width: 0;
}
[data-slot="conversation.composer.dock"] > [data-workbuddy-credits] > [data-workbuddy-session-controls] {
  flex-basis: 100%;
  width: 100%;
}
@media (max-width: 760px) {
  [data-slot="conversation.composer.dock"]:has(> [data-composer-stats]),
  [data-slot="conversation.composer.dock"]:has(> [data-workbuddy-credits]) {
    display: flex !important;
    flex-wrap: wrap;
    justify-content: center;
  }
  [data-slot="conversation.composer.dock"] > [data-composer-stats],
  [data-slot="conversation.composer.dock"] > [data-workbuddy-credits] {
    flex: 0 1 auto;
  }
}
`;
      document.head.appendChild(style);
    }

    function applyCreditStatus(stats, status, activeAccount) {
      const visible = status.mode === "token" && Boolean(activeAccount);
      setVisible(stats, visible, "grid");
      if (!visible) return;
      const credit = stats.querySelector('[data-workbuddy-stat="credits"]');
      const usage = stats.querySelector('[data-workbuddy-stat="usage"]');
      const expiry = stats.querySelector('[data-workbuddy-stat="expiry"]');
      if (expiry) expiry.textContent = status.creditLoading ? "到期信息读取中…" : status.unlimited ? "" : expiryText(status.segments);
      const batches = stats.querySelector('[data-workbuddy-batches]');
      if (batches) {
        const open = batches.firstElementChild?.open;
        const details = creditDetails(status.segments);
        details.open = Boolean(open);
        batches.replaceChildren(details);
      }
      credit.title = status.creditError || "";
      usage.title = status.todayUsageError || "";
      if (status.creditLoading) credit.textContent = "剩余积分：读取中…";
      else if (status.unlimited) credit.textContent = "剩余积分：不限量";
      else if (typeof status.credits === "number" && Number.isFinite(status.credits)) credit.textContent = `剩余积分：${formatCredits(status.credits)}`;
      else credit.textContent = status.creditError ? "剩余积分：暂不可用" : "剩余积分：—";
      const today = status.todayUsage;
      if (today && today.synced === true) {
        usage.textContent = `今日请求：${Number.isFinite(Number(today.count)) ? Number(today.count) : 0} 次 · 用量 ${formatCredits(today.used)} 积分`;
      } else {
        usage.textContent = status.creditLoading ? "今日请求：读取中…" : status.todayUsageError ? "今日请求：暂不可用" : "今日请求：—";
      }
    }

    function applyMode(input, keyButton, tokenButton, keySection, keySourceRow, keySelect, keyHint, newKeyInput, newKeyLabelInput, saveKeyButton, removeKeyButton, tokenSection, accountRow, accountSelect, accountName, addButton, removeButton, accountStats, routingRow, routingToggle, message, status) {
      const token = status.mode === "token";
      const apiKeys = Array.isArray(status.apiKeys) ? status.apiKeys : [];
      const activeApiKeyId = status.activeApiKeyId ?? apiKeys[0]?.id;
      const activeApiKey = apiKeys.find((key) => key.id === activeApiKeyId);
      const accounts = Array.isArray(status.accounts) ? status.accounts : [];
      const activeAccountId = status.activeAccountId ?? accounts[0]?.id;
      input.disabled = token;
      input.placeholder = token ? "当前使用 WorkBuddy 账号令牌" : "输入新的 API Key（保存到 DSH）";
      newKeyInput.disabled = token;
      newKeyLabelInput.disabled = token;
      keyButton.setAttribute("aria-pressed", String(!token));
      tokenButton.setAttribute("aria-pressed", String(token));
      keyButton.style.background = !token ? "var(--dsw-accent-subtle, #eef4ff)" : "var(--dsw-surface-subtle, transparent)";
      tokenButton.style.background = token ? "var(--dsw-accent-subtle, #eef4ff)" : "var(--dsw-surface-subtle, transparent)";
      setVisible(keySection, !token);
      setVisible(keySourceRow, apiKeys.length > 0, "grid");
      keySelect.replaceChildren(...apiKeys.map((key) => {
        const option = document.createElement("option");
        option.value = key.id;
        option.textContent = apiKeyText(key);
        option.title = apiKeyLabel(key);
        return option;
      }));
      if (activeApiKeyId) keySelect.value = activeApiKeyId;
      keyHint.textContent = token
        ? ""
        : activeApiKey ? `${status.apiKeyConfigured ? "当前来源" : "可选来源"}：${apiKeyText(activeApiKey)}` : "未检测到可用 API Key，可输入新 Key 保存";
      keyHint.title = activeApiKey ? apiKeyLabel(activeApiKey) : "";
      saveKeyButton.textContent = "添加并使用";
      removeKeyButton.hidden = !activeApiKey || activeApiKey.kind !== "dsh";
      setVisible(tokenSection, token);
      tokenButton.textContent = token ? "令牌模式" : "令牌登录";
      addButton.textContent = accounts.length ? "添加账号" : "登录 WorkBuddy";
      setVisible(accountRow, token && accounts.length > 0, "grid");
      accountSelect.replaceChildren(...accounts.map((account) => {
        const option = document.createElement("option");
        option.value = account.id;
        option.textContent = accountText(account);
        option.title = accountLabel(account);
        return option;
      }));
      if (activeAccountId) accountSelect.value = activeAccountId;
      const activeAccount = accounts.find((account) => account.id === activeAccountId);
      accountName.textContent = activeAccount ? `当前账号：${accountText(activeAccount)}` : "";
      accountName.title = activeAccount ? accountLabel(activeAccount) : "";
      removeButton.hidden = !token || !activeAccount;
      setVisible(accountStats, token && Boolean(activeAccount), "grid");
      applyCreditStatus(accountStats, status, activeAccount);
      routingToggle.checked = status.routingEnabled === true;
      routingToggle.disabled = false;
      routingRow.title = status.routingEnabled ? "已启用：每个会话可单独选择 WorkBuddy 账号或 API Key" : "关闭时使用原有的全局账号或 API Key";
      message.textContent = token
        ? status.authenticated ? "令牌已登录，可正常使用" : "令牌缺失，请重新登录"
        : status.apiKeyConfigured ? "API Key 已就绪，可正常使用" : "未配置 API Key，请输入后保存";
      message.style.color = token
        ? status.authenticated ? "var(--dsw-text-success, light-dark(#2e7d32,#86efac))" : "var(--dsw-text-danger, light-dark(#c62828,#fda4af))"
        : status.apiKeyConfigured ? "var(--dsw-text-success, light-dark(#2e7d32,#86efac))" : "var(--dsw-text-danger, light-dark(#c62828,#fda4af))";
    }

    async function request(path, body) {
      const options = { method: "POST" };
      if (body !== undefined) {
        options.headers = { "content-type": "application/json" };
        options.body = JSON.stringify(body);
      }
      const response = await fetch(`${ROUTE}/${path}`, options);
      const result = await response.json();
      if (!response.ok || !result.ok) {
        const error = new Error(result.message || `请求失败（${response.status}）`);
        error.status = response.status;
        throw error;
      }
      return result;
    }

    function mount(input) {
      const field = input.parentElement;
      if (!field || field.querySelector(`[${MARKER}]`)) return;
      installAccountVisualStyles();
      field.setAttribute("data-workbuddy-auth-field", "");
      input.dataset.workbuddyPlaceholder = input.placeholder;
      for (const nativeNode of field.children) nativeNode.hidden = true;
      Object.assign(field.style, { display: "block", width: "100%", boxSizing: "border-box" });
      const controls = document.createElement("div");
      controls.setAttribute(MARKER, "");
      controls.className = "wb-auth-controls";
      controls.setAttribute("role", "group");
      controls.setAttribute("aria-label", "WorkBuddy 认证方式");
      Object.assign(controls.style, {
        display: "flex",
        flexDirection: "column",
        alignItems: "stretch",
        gap: "8px",
        width: "100%",
        maxWidth: "100%",
        paddingTop: "4px",
        boxSizing: "border-box",
        color: "var(--dsw-text-primary, inherit)",
      });
      const heading = document.createElement("div");
      heading.className = "wb-section-heading";
      const title = document.createElement("strong"), description = document.createElement("span");
      title.textContent = "连接与认证";
      description.textContent = "管理账号、API Key 和会话独立凭据";
      heading.append(title, description);
      const modeRow = row();
      modeRow.className = "wb-mode-tabs";
      const keySection = section();
      const keySourceRow = row();
      const keyAddRow = row();
      const tokenSection = section();
      keySourceRow.className = "wb-key-source";
      keyAddRow.className = "wb-key-add";
      const accountRow = row();
      accountRow.className = "wb-token-account";
      const tokenActionRow = row();
      tokenActionRow.className = "wb-token-actions";
      const keyButton = button("API Key");
      const tokenButton = button("令牌登录");
      const keySelect = accountPicker();
      keySelect.setAttribute("aria-label", "WorkBuddy API Key 来源");
      const keySourceLabel = fieldLabel("当前 API Key");
      const newKeyLabel = fieldLabel("新增 API Key");
      const newKeyInput = textInput("password", "粘贴新的 API Key", "新增 WorkBuddy API Key");
      const newKeyLabelInput = textInput("text", "名称（可选）", "API Key 名称");
      const keyHint = document.createElement("span");
      Object.assign(keyHint.style, {
        display: "block",
        width: "100%",
        minWidth: "0",
        overflowWrap: "anywhere",
        whiteSpace: "normal",
        fontSize: "12px",
        lineHeight: "18px",
        color: "var(--dsw-text-secondary, #667085)",
      });
      const saveKeyButton = button("添加并使用");
      saveKeyButton.classList.add("wb-button-primary");
      const removeKeyButton = button("删除");
      removeKeyButton.classList.add("wb-button-danger");
      const accountSelect = accountPicker();
      const accountName = document.createElement("span");
      accountName.className = "wb-current-account-name";
      Object.assign(accountName.style, {
        flex: "1 1 220px",
        minWidth: "0",
        overflowWrap: "anywhere",
        whiteSpace: "normal",
        fontSize: "13px",
        color: "var(--dsw-text-secondary, #667085)",
      });
      const addButton = button("令牌登录");
      addButton.classList.add("wb-button-primary");
      const removeButton = button("删除账号");
      removeButton.classList.add("wb-button-danger");
      const accountLabel = fieldLabel("令牌账号");
      const accountStats = document.createElement("div");
      accountStats.className = "wb-account-stats";
      accountStats.setAttribute("role", "status");
      accountStats.setAttribute("aria-live", "polite");
      Object.assign(accountStats.style, {
        display: "flex",
        alignItems: "center",
        gap: "8px",
        flexWrap: "wrap",
        width: "100%",
        minHeight: "24px",
        fontSize: "13px",
        color: "var(--dsw-text-secondary, #667085)",
      });
      const tokenHint = document.createElement("span");
      tokenHint.textContent = "令牌登录后可切换账号，并查看积分与今日请求量。";
      Object.assign(tokenHint.style, {
        display: "block",
        width: "100%",
        fontSize: "12px",
        lineHeight: "18px",
        color: "var(--dsw-text-secondary, #667085)",
      });
      const creditStat = document.createElement("span");
      creditStat.dataset.workbuddyStat = "credits";
      const usageStat = document.createElement("span");
      usageStat.dataset.workbuddyStat = "usage";
      const expiryStat = document.createElement("span");
      expiryStat.dataset.workbuddyStat = "expiry";
      const batches = document.createElement("div");
      batches.dataset.workbuddyBatches = "";
      batches.style.width = "100%";
      accountStats.append(creditStat, usageStat, expiryStat, batches);
      const routingRow = row();
      routingRow.className = "wb-routing-row";
      const routingToggle = document.createElement("input");
      routingToggle.type = "checkbox";
      routingToggle.id = "wb-routing-" + Math.random().toString(36).slice(2);
      routingToggle.setAttribute("aria-label", "启用会话级账号/API Key");
      routingToggle.style.accentColor = "var(--dsw-accent, #2563eb)";
      const routingLabel = document.createElement("label");
      routingLabel.textContent = "会话级账号/API Key";
      routingLabel.htmlFor = routingToggle.id;
      routingLabel.style.fontSize = "13px";
      routingLabel.style.color = "var(--dsw-text-secondary, #667085)";
      const routingHint = document.createElement("span");
      routingHint.textContent = "关闭时保持原有全局认证方式";
      routingHint.style.fontSize = "12px";
      routingHint.style.color = "var(--dsw-text-tertiary, #98a2b3)";
      routingRow.append(routingToggle, routingLabel, routingHint);
      const message = document.createElement("span");
      message.setAttribute("role", "status");
      message.setAttribute("aria-live", "polite");
      Object.assign(message.style, { fontSize: "12px", minHeight: "18px", lineHeight: "18px" });
      message.className = "wb-auth-status";
      modeRow.append(keyButton, tokenButton);
      keySourceRow.append(keySourceLabel, keySelect, removeKeyButton);
      keyAddRow.append(newKeyLabel, newKeyInput, newKeyLabelInput, saveKeyButton);
      keySection.append(keySourceRow, keyAddRow, keyHint);
      accountRow.append(accountLabel, accountSelect, accountName, removeButton);
      tokenActionRow.append(addButton);
      tokenSection.append(tokenHint, accountRow, accountStats, tokenActionRow);
      controls.append(heading, modeRow, keySection, tokenSection, routingRow, message);
      field.append(controls);
      let current = { mode: "api-key", authenticated: false, accounts: [], apiKeys: [], credits: undefined, segments: [], creditLoading: false, creditError: null, todayUsage: null, todayUsageError: null };
      const render = (status) => {
        const previousMode = current.mode;
        const previousAccountId = current.activeAccountId;
        const previousApiKeyId = current.activeApiKeyId;
        const previousAccounts = current.accounts;
        const previousApiKeys = current.apiKeys;
        const previousRouting = current.routingEnabled;
        current = { ...current, ...status };
        applyMode(input, keyButton, tokenButton, keySection, keySourceRow, keySelect, keyHint, newKeyInput, newKeyLabelInput, saveKeyButton, removeKeyButton, tokenSection, accountRow, accountSelect, accountName, addButton, removeButton, accountStats, routingRow, routingToggle, message, current);
        if (previousMode !== current.mode || previousAccountId !== current.activeAccountId || previousApiKeyId !== current.activeApiKeyId || previousAccounts !== current.accounts || previousApiKeys !== current.apiKeys || previousRouting !== current.routingEnabled) notifyAuthState();
      };
      render(current);
      mountAccountOverview(controls, () => current, (balance) => render(balance));
      let creditRequestId = 0;
      const loadCredits = async (accountId) => {
        const requestId = ++creditRequestId;
        if (current.mode !== "token" || !accountId) {
          render({ credits: undefined, segments: [], creditLoading: false, creditError: null, todayUsage: null, todayUsageError: null });
          return;
        }
        render({ credits: undefined, segments: [], creditLoading: true, creditError: null, todayUsage: null, todayUsageError: null });
        try {
          const result = await request("credits", { accountId });
          if (requestId !== creditRequestId || current.activeAccountId !== accountId) return;
          render({ ...result, creditLoading: false });
        } catch (error) {
          if (requestId !== creditRequestId || current.activeAccountId !== accountId) return;
          render({ credits: null, segments: [], creditLoading: false, creditError: error instanceof Error ? error.message : "查询 WorkBuddy 积分失败", todayUsage: null, todayUsageError: "查询 WorkBuddy 今日请求量失败" });
        }
      };

      const setBusy = (busy) => {
        keyButton.disabled = busy;
        tokenButton.disabled = busy;
        keySelect.disabled = busy;
        newKeyInput.disabled = busy || current.mode === "token";
        newKeyLabelInput.disabled = busy || current.mode === "token";
        saveKeyButton.disabled = busy;
        removeKeyButton.disabled = busy;
        accountSelect.disabled = busy;
        addButton.disabled = busy;
        removeButton.disabled = busy;
        routingToggle.disabled = busy;
        keyButton.style.cursor = busy ? "progress" : "pointer";
        tokenButton.style.cursor = busy ? "progress" : "pointer";
        saveKeyButton.style.cursor = busy ? "progress" : "pointer";
        removeKeyButton.style.cursor = busy ? "progress" : "pointer";
        addButton.style.cursor = busy ? "progress" : "pointer";
        removeButton.style.cursor = busy ? "progress" : "pointer";
      };
      keyButton.addEventListener("click", async () => {
        setBusy(true);
        message.textContent = "正在切换…";
        try {
          render(await request("api-key", current.activeApiKeyId ? { keyId: current.activeApiKeyId } : undefined));
          newKeyInput.focus();
        } catch (error) {
          message.textContent = error instanceof Error ? error.message : "切换失败";
          message.style.color = "var(--dsw-text-danger, light-dark(#c62828,#fda4af))";
        } finally {
          setBusy(false);
        }
      });
      keySelect.addEventListener("change", async () => {
        setBusy(true);
        message.textContent = "正在切换 API Key…";
        try {
          render(await request("api-key", { keyId: keySelect.value }));
        } catch (error) {
          message.textContent = error instanceof Error ? error.message : "切换失败";
          message.style.color = "var(--dsw-text-danger, light-dark(#c62828,#fda4af))";
        } finally {
          setBusy(false);
        }
      });
      saveKeyButton.addEventListener("click", async () => {
        const value = newKeyInput.value.trim();
        if (!value) {
          message.textContent = "请输入新的 API Key";
          message.style.color = "var(--dsw-text-danger, light-dark(#c62828,#fda4af))";
          newKeyInput.focus();
          return;
        }
        setBusy(true);
        saveKeyButton.textContent = "添加中…";
        message.textContent = "正在保存 API Key…";
        try {
          const label = newKeyLabelInput.value.trim();
          const next = await request("api-key/add", { key: value, ...(label ? { label } : {}) });
          newKeyInput.value = "";
          newKeyLabelInput.value = "";
          render(next);
        } catch (error) {
          message.textContent = error instanceof Error ? error.message : "保存失败";
          message.style.color = "var(--dsw-text-danger, light-dark(#c62828,#fda4af))";
        } finally {
          setBusy(false);
        }
      });
      newKeyInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !saveKeyButton.disabled) {
          event.preventDefault();
          saveKeyButton.click();
        }
      });
      removeKeyButton.addEventListener("click", async () => {
        if (!current.activeApiKeyId || !window.confirm("确定删除当前 DSH 保存的 API Key 吗？")) return;
        setBusy(true);
        message.textContent = "正在删除 API Key…";
        try {
          render(await request("api-key/remove", { keyId: current.activeApiKeyId }));
        } catch (error) {
          message.textContent = error instanceof Error ? error.message : "删除失败";
          message.style.color = "var(--dsw-text-danger, light-dark(#c62828,#fda4af))";
        } finally {
          setBusy(false);
        }
      });
      tokenButton.addEventListener("click", async () => {
        setBusy(true);
        tokenButton.textContent = "切换中…";
        message.textContent = current.accounts?.length ? "正在切换令牌账号…" : "请在浏览器中完成 WorkBuddy 中国站登录";
        try {
          const next = await request(current.accounts?.length ? "token" : "login");
          render(next);
          await loadCredits(next.activeAccountId);
        } catch (error) {
          message.textContent = error instanceof Error ? error.message : "登录失败";
          message.style.color = "var(--dsw-text-danger, light-dark(#c62828,#fda4af))";
        } finally {
          setBusy(false);
        }
      });
      addButton.addEventListener("click", async () => {
        setBusy(true);
        addButton.textContent = "等待浏览器登录…";
        message.textContent = "请在浏览器中完成 WorkBuddy 中国站登录";
        try {
          const next = await request("login");
          render(next);
          await loadCredits(next.activeAccountId);
        } catch (error) {
          message.textContent = error instanceof Error ? error.message : "登录失败";
          message.style.color = "var(--dsw-text-danger, light-dark(#c62828,#fda4af))";
        } finally {
          setBusy(false);
        }
      });
      accountSelect.addEventListener("change", async () => {
        setBusy(true);
        message.textContent = "正在切换令牌账号…";
        try {
          const next = await request("token", { accountId: accountSelect.value });
          render(next);
          await loadCredits(next.activeAccountId);
        } catch (error) {
          message.textContent = error instanceof Error ? error.message : "切换失败";
          message.style.color = "var(--dsw-text-danger, light-dark(#c62828,#fda4af))";
        } finally {
          setBusy(false);
        }
      });
      removeButton.addEventListener("click", async () => {
        if (!current.activeAccountId || !window.confirm("确定删除这个 WorkBuddy 登录账号吗？令牌将从 DSH 凭据中移除。")) return;
        setBusy(true);
        message.textContent = "正在删除账号…";
        try {
          const next = await request("remove", { accountId: current.activeAccountId });
          render(next);
          await loadCredits(next.activeAccountId);
        } catch (error) {
          message.textContent = error instanceof Error ? error.message : "删除失败";
          message.style.color = "var(--dsw-text-danger, light-dark(#c62828,#fda4af))";
        } finally {
          setBusy(false);
        }
      });
      routingToggle.addEventListener("change", async () => {
        setBusy(true);
        message.textContent = routingToggle.checked ? "正在启用会话级认证…" : "正在关闭会话级认证…";
        try {
          render(await authRequest("routing", { enabled: routingToggle.checked }));
        } catch (error) {
          routingToggle.checked = !routingToggle.checked;
          message.textContent = error instanceof Error ? error.message : "切换会话级认证失败";
          message.style.color = "var(--dsw-text-danger, light-dark(#c62828,#fda4af))";
        } finally {
          setBusy(false);
        }
      });
      fetch(`${ROUTE}/status`, { cache: "no-store" })
        .then((response) => response.json())
        .then((status) => {
          render(status);
          return loadCredits(status.activeAccountId);
        })
        .catch(() => {
          message.textContent = "认证状态读取失败";
          message.style.color = "var(--dsw-text-danger, light-dark(#c62828,#fda4af))";
        });
    }

    function installAccountVisualStyles() {
      if (document.querySelector("style[data-workbuddy-dashboard]")) return;
      const style = document.createElement("style");
      style.dataset.workbuddyDashboard = "";
      style.textContent = `
.wb-credit-mini-trigger{display:inline-grid;place-items:center;width:24px;height:24px;padding:2px;border:0;border-radius:50%;background:transparent;cursor:pointer;color:inherit;flex-shrink:0}
.wb-credit-mini-trigger:focus-visible{outline:2px solid #818cf8;outline-offset:2px}.wb-credit-mini-ring{width:17px;height:17px;border-radius:50%;position:relative;display:block;box-shadow:0 0 7px #818cf830}.wb-credit-mini-ring:after{content:"";position:absolute;inset:4px;border-radius:50%;background:var(--dsw-surface,#fff)}
.wb-credit-bubble{display:flex;flex-direction:column;position:fixed;z-index:2147483000;box-sizing:border-box;padding:16px;border-radius:16px;border:1px solid var(--dsw-border,#dbe2ee);background:var(--dsw-surface,#fff);color:var(--dsw-text-primary,#1e293b);box-shadow:0 18px 60px #0f172a35;overflow:auto;font:13px/1.6 var(--dsw-font-family,system-ui,"Segoe UI","Microsoft YaHei",sans-serif);overflow-wrap:anywhere}.wb-credit-bubble[hidden]{display:none}.wb-credit-bubble>strong{font-size:15px}.wb-credit-bubble-owner{color:var(--dsw-text-secondary,#64748b);font-size:12px;margin-top:2px}
.wb-credit-bubble-visual{flex-shrink:0;display:flex;align-items:center;gap:16px;margin:16px 0}.wb-credit-big-ring{width:112px;height:112px;border-radius:50%;display:grid;place-items:center;flex-shrink:0;box-shadow:0 0 20px #818cf818}.wb-credit-ring-center{width:88px;height:88px;background:var(--dsw-surface,#fff);border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center}.wb-credit-ring-center strong{font-size:18px;line-height:1.4;font-variant-numeric:tabular-nums}.wb-credit-ring-center small{font-size:12px;color:var(--dsw-text-secondary,#64748b)}
.wb-credit-bubble-legend{font-size:12px;display:grid;gap:8px}.wb-credit-bubble-legend>div{display:flex;gap:6px;align-items:center}.wb-credit-bubble-legend i{width:8px;height:8px;border-radius:50%;flex-shrink:0}.wb-credit-upcoming{flex-shrink:0;padding:9px 10px;border-radius:8px;background:#f9731612;color:var(--dsw-text-warning,light-dark(#9a4b15,#fdba74));font-size:12px;font-weight:600}
.wb-credit-bubble-batches{min-height:0;flex-shrink:1;max-height:230px;overflow:auto;margin-top:10px;overscroll-behavior:contain}.wb-credit-bubble-batches>div{padding:9px 0;border-bottom:1px solid var(--dsw-border,#e2e8f0)}.wb-credit-bubble-batches small{display:block;color:var(--dsw-text-secondary,#64748b);font-size:12px;margin-top:3px}
.wb-button{border-radius:10px!important;border-color:var(--dsw-border,#dbe2ee)!important;background:var(--dsw-surface,#fff)!important;color:var(--dsw-text-primary,#334155)!important;box-shadow:0 2px 5px #18274804;transition:background-color 120ms,border-color 120ms,box-shadow 120ms!important}
.wb-button:hover:not(:disabled){border-color:#a5b4fc!important;background:var(--dsw-accent-subtle,#eef2ff)!important;box-shadow:0 3px 10px #6366f110}.wb-button:focus-visible,.wb-field-control:focus-visible,.wb-model-editor textarea:focus-visible{outline:2px solid #818cf8;outline-offset:2px}.wb-button:disabled{opacity:.5;cursor:default!important}
.wb-button-primary{background:linear-gradient(135deg,#394daf,#6961c9)!important;border-color:transparent!important;color:#fff!important;box-shadow:0 4px 12px #4f46e522}.wb-button-primary:hover:not(:disabled){background:linear-gradient(135deg,#32449d,#5e55bf)!important;color:#fff!important}.wb-button-danger{color:var(--dsw-text-danger,light-dark(#b54454,#fda4af))!important;background:var(--dsw-surface,#fff)!important}.wb-button-danger:hover:not(:disabled){border-color:#f3acb8!important;background:#f43f5e0c!important}.wb-button-quiet{background:transparent!important;box-shadow:none}
.wb-field-control,.wb-model-editor textarea{border:1px solid var(--dsw-border,#dbe2ee)!important;border-radius:10px!important;background:var(--dsw-surface,#fff)!important;color:var(--dsw-text-primary,#334155)!important;max-width:100%;box-sizing:border-box}.wb-field-control::placeholder{color:var(--dsw-text-tertiary,#8793a5)}
.wb-section{border:1px solid var(--dsw-border,#dbe2ee)!important;border-radius:14px!important;background:var(--dsw-surface-subtle,#f6f8fc)!important;padding:14px!important;gap:12px!important;min-width:0}
.wb-settings-surface{border:0!important;padding:0!important;background:transparent!important;box-shadow:none}
.wb-auth-controls{gap:12px!important}.wb-section-heading{display:flex;flex-direction:column;gap:3px;padding:4px 0 0}.wb-section-heading strong,.wb-model-heading{font-size:15px;color:var(--dsw-text-primary,#26354d);font-weight:650}.wb-section-heading strong:before,.wb-model-heading:before{content:"";display:inline-block;width:4px;height:13px;background:linear-gradient(#818cf8,#4f46e5);border-radius:4px;margin-right:8px;vertical-align:-1px}.wb-section-heading>span{font-size:12px;color:var(--dsw-text-secondary,#64748b)}
.wb-mode-tabs{width:fit-content!important;max-width:100%;gap:4px!important;padding:4px;background:var(--dsw-surface-subtle,#edf0f8);border:1px solid var(--dsw-border,#dbe2ee);border-radius:12px;box-sizing:border-box}.wb-mode-tabs .wb-button{min-height:36px!important;padding:0 18px!important;background:transparent!important;border-color:transparent!important;box-shadow:none}.wb-mode-tabs .wb-button[aria-pressed="true"]{background:linear-gradient(135deg,#394daf,#6961c9)!important;color:white!important;box-shadow:0 3px 9px #4f46e526}
.wb-routing-row{padding:10px 12px;border:1px solid var(--dsw-border,#dbe2ee);border-radius:12px;background:var(--dsw-surface-subtle,#f6f8fc);box-sizing:border-box}.wb-routing-row label{font-weight:600;cursor:pointer}.wb-routing-row input{width:16px;height:16px;margin:0;accent-color:#6366f1}
.wb-account-stats{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px!important}.wb-account-stats>[data-workbuddy-stat]{display:flex;align-items:center;min-height:52px;box-sizing:border-box;padding:10px;border-radius:10px;background:var(--dsw-surface,#fff);border:1px solid var(--dsw-border,#dbe2ee);font-size:12px;line-height:1.6}.wb-account-stats>[data-workbuddy-stat="expiry"]{color:var(--dsw-text-warning,light-dark(#9a4b15,#fdba74));background:#f9731608}.wb-account-stats>[data-workbuddy-batches]{grid-column:1/-1}.wb-auth-status{padding:7px 10px;background:var(--dsw-surface-subtle,#f6f8fc);border-radius:9px;border:1px solid var(--dsw-border,#dbe2ee)}
.wb-model-editor{margin-top:16px}.wb-model-heading{display:block;padding:3px 0}.wb-model-card{background:var(--dsw-surface,#fff)!important;border-left:3px solid #818cf8!important}.wb-model-card-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;font-weight:650;color:var(--dsw-text-secondary,#64748b)}.wb-model-fields{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));align-items:end!important;gap:10px!important}.wb-model-field{display:flex;flex-direction:column;gap:5px;min-width:0;font-size:12px;color:var(--dsw-text-secondary,#64748b)}.wb-model-field input{width:100%;min-width:0;flex:none!important}.wb-model-fields>label:not(.wb-model-field){font-size:12px;display:flex;align-items:center;gap:6px;min-height:44px}.wb-model-editor details{font-size:12px;color:var(--dsw-text-secondary,#64748b)}.wb-model-editor textarea{padding:10px;min-height:72px;margin-top:8px;font:12px/1.6 monospace}.wb-model-candidates:empty{display:none}.wb-model-candidates:not(:empty){padding:12px;border:1px dashed #a5b4fc;border-radius:12px;background:var(--dsw-accent-subtle,#eef2ff)}.wb-model-candidates label{padding:5px 0;overflow-wrap:anywhere}
.wb-pending-selector{padding:8px 10px!important;gap:8px!important;border:1px solid var(--dsw-border,#dbe2ee);border-radius:12px;background:var(--dsw-surface-subtle,#f6f8fc)}.wb-pending-selector select,[data-workbuddy-session-controls] select{border:1px solid var(--dsw-border,#dbe2ee)!important;border-radius:8px!important;background:var(--dsw-surface,#fff)!important;padding:3px 7px!important;color:var(--dsw-text-primary,#475569)!important}.wb-pending-selector select:focus-visible,[data-workbuddy-session-controls] select:focus-visible{outline:2px solid #818cf8;outline-offset:2px}[data-workbuddy-session-controls]>span:first-child{padding:2px 7px;border-radius:7px;background:#6366f110;color:var(--dsw-text-secondary,#64748b)}[data-workbuddy-session-controls] button{border-radius:7px!important;border:1px solid var(--dsw-border,#dbe2ee)!important;padding:2px 7px!important;text-decoration:none!important}
.wb-select{appearance:none!important;-webkit-appearance:none!important;cursor:pointer;border:1px solid var(--dsw-border,#dbe2ee)!important;border-radius:10px!important;color:var(--dsw-text-primary,#334155)!important;background-color:var(--dsw-surface,#fff)!important;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23818cf8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")!important;background-repeat:no-repeat!important;background-position:right 10px center!important;padding:0 34px 0 12px!important;box-shadow:0 2px 5px #18274804;transition:border-color 120ms,box-shadow 120ms;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
.wb-select:hover:not(:disabled){border-color:#a5b4fc!important;box-shadow:0 3px 10px #6366f112}.wb-select:focus-visible,.wb-select:open{outline:2px solid #818cf8;outline-offset:2px;border-color:#a5b4fc!important}.wb-select:disabled{opacity:.5;cursor:default;box-shadow:none}.wb-select-compact{min-height:28px;padding:3px 28px 3px 9px!important;border-radius:9px!important;background-position:right 7px center!important}
@supports(appearance:base-select){
.wb-select,.wb-select::picker(select){appearance:base-select!important;-webkit-appearance:base-select!important}
.wb-select{background-image:none!important;display:inline-flex;align-items:center;gap:9px;padding-right:12px!important}.wb-select-compact{padding-right:9px!important}
.wb-select::picker-icon{content:"";width:7px;height:7px;border-right:2px solid #818cf8;border-bottom:2px solid #818cf8;transform:rotate(45deg);margin:0 2px 4px auto;flex-shrink:0;transition:transform 120ms}
.wb-select:open::picker-icon{transform:rotate(225deg);margin-bottom:0}
.wb-select::picker(select){box-sizing:border-box;min-width:anchor-size(width);max-width:min(420px,calc(100vw - 24px));max-height:280px;padding:6px;margin-block:7px;border:1px solid var(--dsw-border,#dbe2ee);border-radius:13px;background:var(--dsw-surface,#fff);color:var(--dsw-text-primary,#334155);box-shadow:0 14px 40px #1e293b25;overflow:auto;font:13px/1.5 system-ui}
.wb-select option{display:flex;align-items:center;gap:10px;min-height:36px;padding:8px 10px;box-sizing:border-box;border:0;border-radius:8px;white-space:normal;overflow-wrap:anywhere;cursor:pointer;color:var(--dsw-text-primary,#334155);background:transparent}
.wb-select option:checked{background:linear-gradient(120deg,#6366f118,#8b5cf610);color:var(--dsw-text-primary,#383b86);font-weight:600}.wb-select option:hover:not(:disabled),.wb-select option:focus-visible{background:var(--dsw-accent-subtle,#eef2ff);outline:none}.wb-select option:disabled{opacity:.45;cursor:default}.wb-select option::checkmark{order:1;margin-left:auto;color:#818cf8;font-weight:700}
}
@media(prefers-reduced-motion:reduce){.wb-select,.wb-select::picker-icon{transition:none}}
@media(max-width:500px){.wb-account-stats{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){.wb-button{transition:none!important}}
.wb-usage-panel{margin-bottom:0;color:var(--dsw-text-primary,#334155)}.wb-usage-panel>summary{font-size:15px;font-weight:650;cursor:pointer;padding:3px 0}.wb-usage-note{font-size:12px;line-height:1.7;color:var(--dsw-text-secondary,#64748b);overflow-wrap:anywhere}.wb-usage-note[data-warning="true"]{color:var(--dsw-text-warning,light-dark(#9a4b15,#fdba74))}.wb-usage-filter{flex:1 1 180px}.wb-usage-filters{align-items:flex-end!important}.wb-usage-filter select{width:100%;max-width:100%!important;min-width:0!important;flex:none!important;height:44px}.wb-usage-panel>div{margin-top:10px}.wb-usage-metrics{grid-template-columns:repeat(auto-fit,minmax(145px,1fr))}.wb-usage-metrics .wb-usage-period{font:inherit;text-align:left;cursor:pointer;display:block;border:2px solid transparent;min-height:100px}.wb-usage-period:nth-child(4){background:linear-gradient(135deg,#58418d,#8a57aa)}.wb-usage-period[aria-pressed="true"]{border-color:#c7d2fe;box-shadow:0 0 0 2px #818cf840}.wb-usage-period:focus-visible{outline:2px solid #818cf8;outline-offset:3px}.wb-usage-panel .wb-button[aria-pressed="true"]{border-color:#818cf8!important;background:var(--dsw-accent-subtle,#eef2ff)!important}
.wb-usage-tooltip-rows{display:grid;gap:6px;margin-top:12px}.wb-usage-tooltip-rows>div{display:flex;justify-content:space-between;gap:20px}.wb-usage-tooltip-rows span{color:var(--dsw-text-secondary,#64748b)}.wb-usage-tooltip-rows strong{font-variant-numeric:tabular-nums;text-align:right}.wb-usage-tooltip-rows>div:first-child{padding-bottom:8px;margin-bottom:2px;border-bottom:1px solid var(--dsw-border,#dbe2ee);color:var(--dsw-accent,#6366f1)}.wb-usage-column:hover .wb-usage-bar,.wb-usage-column:focus .wb-usage-bar{filter:brightness(1.12)}
.wb-usage-chart{display:flex;align-items:flex-end;gap:5px;min-height:160px;padding:14px 8px 8px;border:1px solid var(--dsw-border,#dbe2ee);border-radius:12px;background:var(--dsw-surface,#fff);overflow-x:auto;box-sizing:border-box}.wb-usage-column{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;flex:1 0 18px;min-width:18px;height:136px}.wb-usage-column:focus-visible{outline:2px solid #818cf8;border-radius:4px}.wb-usage-bar{width:100%;max-width:38px;background:linear-gradient(#a5b4fc,#6366f1);border-radius:5px 5px 1px 1px}.wb-usage-axis{font-size:11px;writing-mode:vertical-rl;margin-top:5px;height:32px;color:var(--dsw-text-secondary,#64748b)}
.wb-usage-providers{padding:12px;border:1px solid var(--dsw-border,#dbe2ee);border-radius:12px;background:var(--dsw-surface,#fff)}.wb-usage-provider-row{display:grid;grid-template-columns:minmax(70px,1fr) minmax(30px,2fr) minmax(50px,auto);align-items:center;gap:10px;margin-top:9px;font-size:12px}.wb-usage-provider-row>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wb-usage-provider-fill{height:100%;background:linear-gradient(90deg,#818cf8,#a78bfa)}.wb-usage-speed-fill{height:100%;background:linear-gradient(90deg,#14b8a6,#67e8f9)}.wb-usage-table-scroll{overflow:auto;max-height:380px;border:1px solid var(--dsw-border,#dbe2ee);border-radius:12px;margin-top:10px;background:var(--dsw-surface,#fff)}.wb-usage-table{width:100%;border-collapse:collapse;font-size:12px;min-width:440px}.wb-usage-table th{position:sticky;top:0;text-align:left;background:var(--dsw-surface-subtle,#f6f8fc);font-weight:600;z-index:1}.wb-usage-table th,.wb-usage-table td{padding:10px;border-bottom:1px solid var(--dsw-border,#e2e8f0);overflow-wrap:anywhere}.wb-usage-table td:last-child{min-width:125px}.wb-usage-table td .wb-credit-track{height:5px;margin-top:5px}.wb-usage-table td:nth-child(3){font-variant-numeric:tabular-nums;white-space:nowrap}
.wb-account-panel{padding:12px;border:1px solid var(--dsw-border,#dbe2ee);border-radius:14px;background:var(--dsw-surface-subtle,#f6f8fc);box-sizing:border-box}
.wb-account-panel>summary{font-weight:650;cursor:pointer;padding:3px 0}
.wb-dashboard{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:12px 0}
.wb-metric{border-radius:12px;padding:14px;color:#f8fafc;background:linear-gradient(135deg,#253d86,#5354be);box-shadow:0 5px 15px #313d7614;display:flex;gap:12px;align-items:center;min-width:0}
.wb-metric:nth-child(2){background:linear-gradient(135deg,#3f478a,#5a61aa)}
.wb-metric:nth-child(3){background:linear-gradient(135deg,#4f458f,#7462b5)}
.wb-metric small{display:block;color:#e2e8f0;font-size:12px}.wb-metric strong{display:block;font-size:24px;line-height:1.3;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.wb-metric p{margin:4px 0 0;font-size:12px;color:#e2e8f0}
.wb-progress-ring{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;flex-shrink:0;background:conic-gradient(#a5b4fc var(--wb-progress),#ffffff24 0)}
.wb-progress-ring span{display:grid;place-items:center;width:42px;height:42px;border-radius:50%;background:#34438e;color:white;font-weight:700;font-size:12px}
.wb-account-card{padding:14px;margin-top:10px;border:1px solid var(--dsw-border,#dbe2ee);border-radius:12px;background:var(--dsw-surface,#fff);position:relative;overflow:hidden}
.wb-account-card:before{content:"";position:absolute;inset:0 auto 0 0;width:3px;background:#818cf8}
.wb-account-header{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px}.wb-account-badge{padding:3px 9px;border-radius:20px;font-size:12px;font-weight:600;background:#64748b20;color:var(--dsw-text-secondary,#475569)}
.wb-account-badge[data-tone="success"]{background:#10b98120;color:var(--dsw-text-success,light-dark(#12714d,#86efac))}.wb-account-badge[data-tone="warning"]{background:#f9731620;color:var(--dsw-text-warning,light-dark(#a34b0e,#fdba74))}
.wb-account-balance{font-size:14px;font-weight:600;color:var(--dsw-text-primary,#1e293b);margin:5px 0}.wb-account-time{font-size:12px;color:var(--dsw-text-secondary,#667085);margin:6px 0}
.wb-credit-chart{margin:10px 0 8px}.wb-credit-track{height:9px;display:flex;gap:2px;border-radius:8px;overflow:hidden;background:var(--dsw-border,#e2e8f0)}.wb-credit-track span{display:block;min-width:2px;border-radius:2px}
.wb-credit-legend{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12px;color:var(--dsw-text-secondary,#64748b);margin-top:7px}.wb-credit-legend span{display:inline-flex;align-items:center;gap:4px}.wb-credit-legend i{display:inline-block;width:7px;height:7px;border-radius:50%;flex-shrink:0}
.wb-credit-details{font-size:12px;margin:6px 0}.wb-credit-details summary{cursor:pointer;color:var(--dsw-text-secondary,#475569)}.wb-credit-details>div:not(.wb-credit-chart){padding:5px 0;border-bottom:1px solid var(--dsw-border,#e2e8f0)}
.wb-account-panel button{min-height:44px}.wb-account-panel button:disabled{opacity:.5;cursor:default!important}.wb-account-panel summary:focus-visible{outline:2px solid #818cf8;outline-offset:3px;border-radius:4px}

/* Size the settings content against its dialog, independently of browser width. */
.wb-settings-root{--wb-font-body:13px;--wb-font-note:12px;--wb-font-heading:14px;container:workbuddy / inline-size;min-width:0;width:100%;max-width:100%;font:var(--wb-font-body)/1.6 var(--dsw-font-family,system-ui,"Segoe UI","Microsoft YaHei",sans-serif);color:var(--dsw-text-primary,#334155);overflow-wrap:anywhere}
.wb-settings-root,.wb-settings-root *{box-sizing:border-box}
.wb-settings-root :is(button,input,select,textarea){font-family:inherit!important;font-size:var(--wb-font-body)!important;line-height:1.5}
.wb-settings-root :is(.wb-section-heading strong,.wb-model-heading,.wb-account-panel>summary,.wb-usage-panel>summary){font-size:var(--wb-font-heading);line-height:1.6;font-weight:650}
.wb-settings-root .wb-select{padding-right:32px!important;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wb-settings-root :is(.wb-button,.wb-field-control){min-height:44px;border-radius:10px!important}
.wb-settings-root .wb-section{padding:12px!important;gap:10px!important;border-radius:12px!important}
.wb-settings-root .wb-settings-surface{padding:0!important}
.wb-settings-root .wb-auth-controls{gap:10px!important}
.wb-settings-root .wb-field-label{min-width:0!important;font-size:var(--wb-font-note)!important;font-weight:600}
.wb-settings-root :is(.wb-key-add,.wb-key-source,.wb-token-account){display:grid!important;align-items:center!important;gap:8px!important}
.wb-key-add{grid-template-columns:minmax(0,1fr) minmax(0,.7fr) auto}
.wb-settings-root :is(.wb-key-add,.wb-key-source,.wb-token-account)>.wb-field-label{grid-column:1/-1}
.wb-key-source,.wb-token-account{grid-template-columns:minmax(0,1fr) auto}
.wb-settings-root :is(.wb-key-add,.wb-key-source,.wb-token-account)>.wb-field-control{width:100%;min-width:0!important;max-width:100%!important;flex:none!important}
.wb-current-account-name{grid-column:1/-1;grid-row:3;font-size:var(--wb-font-note)!important;line-height:1.6}
.wb-token-account>.wb-button{grid-column:2;grid-row:2}
.wb-settings-root .wb-routing-row{display:grid!important;grid-template-columns:16px minmax(0,1fr);column-gap:8px;row-gap:2px;padding:10px}
.wb-routing-row>span{grid-column:2;font-size:var(--wb-font-note)!important}
.wb-settings-root :is(.wb-auth-status,.wb-model-editor>[role="status"]):empty{display:none}
.wb-settings-root .wb-account-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
.wb-settings-root .wb-account-stats>[data-workbuddy-stat="expiry"]{grid-column:1/-1}
.wb-settings-root :is(.wb-account-panel,.wb-usage-panel){padding:12px!important;border-radius:12px}
.wb-settings-root :is(.wb-account-panel,.wb-usage-panel)>summary{padding:2px 0;outline-offset:4px}
.wb-settings-root .wb-account-panel[open]>summary{margin-bottom:10px}
.wb-settings-root .wb-dashboard{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:10px 0}
.wb-settings-root .wb-usage-metrics{grid-template-columns:repeat(4,minmax(0,1fr))}
.wb-settings-root .wb-metric{padding:12px;gap:10px;box-shadow:none;border-radius:10px}
.wb-settings-root .wb-metric strong{font-size:22px;line-height:1.35}
.wb-settings-root .wb-metric :is(small,p){font-size:var(--wb-font-note);line-height:1.6}
.wb-settings-root .wb-usage-period{min-height:100px}
.wb-settings-root .wb-usage-filters{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:8px!important}
.wb-settings-root .wb-usage-toolbar{display:grid!important;grid-template-columns:auto repeat(3,minmax(0,1fr));gap:6px!important;align-items:center}
.wb-usage-toolbar>.wb-usage-note{grid-column:1/-1}
.wb-settings-root .wb-usage-toolbar .wb-button{padding:0 8px!important;min-width:0}
.wb-settings-root .wb-usage-chart{min-height:158px}
.wb-settings-root .wb-usage-table-scroll{max-height:300px}
.wb-settings-root .wb-account-header strong{min-width:0;overflow-wrap:anywhere}
.wb-settings-root .wb-account-badge{max-width:100%;overflow-wrap:anywhere}
.wb-settings-root .wb-model-editor{margin-top:18px;padding-top:14px!important;border-top:1px solid var(--dsw-border,#dbe2ee)!important;background:transparent!important;border-left:0!important;border-right:0!important;border-bottom:0!important;border-radius:0!important;padding-left:0!important;padding-right:0!important}
.wb-model-actions,.wb-model-save-row{justify-content:space-between}
.wb-settings-root .wb-model-actions>.wb-button{flex:1 1 0;min-width:0}
.wb-settings-root .wb-model-save-row{padding-top:10px;border-top:1px solid var(--dsw-border,#dbe2ee)}
.wb-settings-root .wb-model-save-row>.wb-button{min-width:112px}
.wb-settings-root .wb-model-card{border-left:1px solid var(--dsw-border,#dbe2ee)!important}
.wb-settings-root .wb-model-fields>label:not(.wb-model-field){grid-column:1/-1;min-height:44px;font-size:var(--wb-font-body)}
.wb-settings-root .wb-model-editor textarea{font-family:ui-monospace,Consolas,monospace!important;font-size:var(--wb-font-note)!important}
@container workbuddy (max-width:640px){
 .wb-settings-root .wb-usage-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
 .wb-settings-root .wb-usage-filters{grid-template-columns:repeat(2,minmax(0,1fr))}
 .wb-usage-filters>.wb-button{grid-column:1/-1;justify-self:stretch}
 .wb-settings-root .wb-account-panel .wb-dashboard{grid-template-columns:repeat(2,minmax(0,1fr))}
 .wb-account-panel .wb-dashboard>.wb-metric:first-child{grid-column:1/-1}
}
@container workbuddy (max-width:460px){
 .wb-key-add{grid-template-columns:minmax(0,1fr) auto}
 .wb-key-add>input[type="password"]{grid-column:1/-1}
 .wb-settings-root .wb-section{padding:10px!important}
 .wb-settings-root .wb-settings-surface{padding:0!important}
 .wb-settings-root :is(.wb-account-panel,.wb-usage-panel){padding:10px!important}
 .wb-settings-root .wb-usage-toolbar{grid-template-columns:repeat(3,minmax(0,1fr))}
 .wb-usage-toolbar>strong{grid-column:1/-1}
 .wb-settings-root .wb-model-editor{padding-left:0!important;padding-right:0!important}
}
@container workbuddy (max-width:340px){
 .wb-settings-root :is(.wb-model-fields,.wb-usage-filters,.wb-account-stats){grid-template-columns:minmax(0,1fr)}
 .wb-settings-root .wb-metric strong{font-size:20px}
 .wb-settings-root .wb-model-save-row>.wb-button{flex:1 1 100%;min-width:0}
}
@container workbuddy (min-width:680px){.wb-settings-root .wb-model-fields{grid-template-columns:repeat(4,minmax(0,1fr))}}

`;
      document.head.append(style);
    }

    function mountAccountOverview(host, getState, onBalance) {
      installAccountVisualStyles();
      const panel = document.createElement("details"), summary = document.createElement("summary");
      summary.textContent = "全部账号 · 每日签到与积分";
      Object.assign(panel.style, { width: "100%", fontSize: "13px", lineHeight: "1.6", overflowWrap: "anywhere" });
      panel.className = "wb-account-panel";
      panel.open = false;
      const dashboard = document.createElement("div");
      dashboard.className = "wb-dashboard";
      const hint = document.createElement("div");
      hint.textContent = "仅插件保存的登录账号；DSH 启动和跨日自动签到。API Key 不支持签到。";
      const actions = row(), all = button("全部签到"), refresh = button("刷新全部余额");
      const message = document.createElement("div"), list = document.createElement("div");
      message.setAttribute("role", "status");
      message.setAttribute("aria-live", "polite");
      actions.append(all, refresh);
      panel.append(summary, hint, dashboard, actions, message, list);
      host.append(panel);
      let busy = false, requestId = 0, loaded = false, lastOverview = "", renderedAt = 0;
      function renderOverview(data) {
        lastOverview = JSON.stringify(data);
        renderedAt = Date.now();
        const accounts = getState().accounts ?? [];
        const records = data.accounts ?? [];
        const complete = records.filter((a) => a.checkin?.date === data.date && a.checkin.ok).length;
        const eligible = records.filter((a) => !a.checkin?.unsupported).length;
        const known = records.filter((a) => typeof a.credits === "number" && Number.isFinite(a.credits));
        const total = known.reduce((sum, a) => sum + a.credits, 0);
        const soon = records.flatMap((a) => creditDistribution(a.segments).slice(0, 2)).reduce((sum, g) => sum + g.value, 0);
        dashboard.replaceChildren();
        const tiles = [
          ["今日签到", complete + " / " + eligible, "按北京时间每日检查"],
          ["已知总余额", known.length ? formatCredits(total) : "—", "已读取 " + known.length + " / " + records.length + " 个账号"],
          ["7 天内到期", known.length ? formatCredits(soon) : "—", "积分到期后由上游清理"],
        ];
        tiles.forEach(([label, value, note], i) => {
          const tile = document.createElement("div"), text = document.createElement("div"), title = document.createElement("small"), amount = document.createElement("strong"), foot = document.createElement("p");
          tile.className = "wb-metric";
          title.textContent = label; amount.textContent = value; foot.textContent = note;
          if (i === 0) {
            const ring = document.createElement("div"), percent = document.createElement("span");
            ring.className = "wb-progress-ring";
            ring.style.setProperty("--wb-progress", (eligible ? complete / eligible * 100 : 0) + "%");
            percent.textContent = eligible ? Math.round(complete / eligible * 100) + "%" : "—";
            ring.setAttribute("aria-hidden", "true");
            ring.append(percent);tile.append(ring);
          }
          text.append(title, amount, foot);tile.append(text);dashboard.append(tile);
        });
        summary.textContent = "全部账号 · 今日已签到 " + complete + "/" + records.filter((a) => !a.checkin?.unsupported).length + (records.some((a) => a.checkin?.unsupported) ? " · 含不支持签到的账号" : "");
        all.disabled = refresh.disabled = busy || data.running;
        all.title = refresh.title = data.running ? "正在处理账号，请稍候" : "";
        const expanded = new Set(Array.from(list.querySelectorAll("[data-account-id]" )).filter((card) => card.querySelector("details")?.open).map((card) => card.dataset.accountId));
        list.replaceChildren();
        if (!records.length) list.append("尚无登录账号，请先添加账号。");
        for (const item of records) {
          const card = document.createElement("div"), name = document.createElement("strong"), status = document.createElement("div"), balance = document.createElement("div"), last = document.createElement("div"), retry = button("签到 / 重试");
          card.className = "wb-account-card";
          const header = document.createElement("div");
          header.className = "wb-account-header";
          status.className = "wb-account-badge";
          balance.className = "wb-account-balance";
          last.className = "wb-account-time";
          card.dataset.accountId = item.id;
          name.textContent = accountText(accounts.find((a) => a.id === item.id) ?? { id: item.id });
          const checkin = item.checkin;
          status.textContent = checkin?.date === data.date ? checkin.message + (checkin.ok && checkin.reward != null ? " · 获得 " + formatCredits(checkin.reward) + " 积分" : "") : "今日待签到";
          status.dataset.tone = checkin?.date === data.date && checkin.ok ? "success" : checkin?.unsupported ? "neutral" : "warning";
          balance.textContent = item.creditError || (item.unlimited ? "剩余积分：不限量" : typeof item.credits === "number" ? "剩余积分：" + formatCredits(item.credits) + " · " + expiryText(item.segments) : "余额待刷新");
          last.textContent = "最近执行：" + (checkin?.checkedAt ? expiryDate(checkin.checkedAt) : "尚未执行") + (item.balanceAt ? " · 余额更新：" + expiryDate(item.balanceAt) : "");
          retry.disabled = busy || data.running || checkin?.unsupported === true || checkin?.date === data.date && checkin.ok;
          retry.title = checkin?.unsupported ? "企业账号不支持签到，可正常查询余额" : checkin?.date === data.date && checkin.ok ? "今日已完成，无需重复签到" : "为此账号签到，不切换当前账号";
          retry.addEventListener("click", () => run({ accountId: item.id }));
          const batches = creditDetails(item.segments, false);
          batches.open = expanded.has(item.id);
          header.append(name, status);
          card.append(header, balance, creditChart(item.segments), last, batches, retry);
          list.append(card);
        }
        message.textContent = busy || data.running ? "正在处理账号…" : "签到记录日期：" + data.date + "（北京时间）";
      }
      async function load() {
        const id = ++requestId;
        try { const data = await request("accounts", {}); if (id === requestId && (JSON.stringify(data) !== lastOverview || Date.now() - renderedAt >= 60000 && !panel.contains(document.activeElement))) renderOverview(data); }
        catch { if (id === requestId) message.textContent = "读取签到记录失败，请刷新重试"; }
      }
      async function run(body) {
        if (busy) return;
        busy = true;
        all.disabled = refresh.disabled = true;
        list.querySelectorAll("button").forEach((b) => { b.disabled = true; });
        ++requestId;
        message.textContent = "正在处理账号…";
        try {
          const data = await request("checkin", body);
          const active = data.accounts?.find((a) => a.id === getState().activeAccountId);
          if (active?.balanceAt) onBalance({ ...active, creditLoading: false });
          busy = false;
          renderOverview(data);
        } catch (error) { busy = false; await load(); message.textContent = error.message || "操作失败，请重试"; }
      }
      all.addEventListener("click", () => run({}));
      refresh.addEventListener("click", () => run({ refreshOnly: true }));
      panel.addEventListener("toggle", () => { if (panel.open && !loaded) { loaded = true; run({ refreshOnly: true }); } else if (panel.open) load(); });
      const changed = () => { loaded = false; lastOverview = ""; if (!busy) load(); };
      window.addEventListener(AUTH_STATE_EVENT, changed);
      const timer = window.setInterval(() => {
        if (!panel.isConnected) { window.clearInterval(timer); window.removeEventListener(AUTH_STATE_EVENT, changed); }
        else if (panel.open && !busy) load();
      }, 15000);
      load();
    }

    function mountModelEditor(host) {
      installAccountVisualStyles();
      host.classList.add("wb-model-editor");
      const heading = document.createElement("strong");
      heading.textContent = "模型目录";
      heading.className = "wb-model-heading";
      const actions = row();
      actions.className = "wb-model-actions";
      const saveActions = row();
      saveActions.className = "wb-model-save-row";
      const fetchButton = button("获取可用模型");
      const addButton = button("添加模型");
      const resetButton = button("恢复在线目录");
      resetButton.classList.add("wb-button-quiet");
      const saveButton = button("保存模型");
      saveButton.classList.add("wb-button-primary");
      const list = document.createElement("div");
      const candidates = document.createElement("div");
      candidates.className = "wb-model-candidates";
      const message = document.createElement("span");
      message.setAttribute("role", "status");
      message.setAttribute("aria-live", "polite");
      Object.assign(host.style, { display: "flex", flexDirection: "column", gap: "10px", width: "100%" });
      Object.assign(list.style, { display: "flex", flexDirection: "column", gap: "8px" });
      Object.assign(message.style, { fontSize: "12px", minHeight: "18px" });
      actions.append(fetchButton, addButton);
      saveActions.append(resetButton, saveButton);
      host.append(heading, actions, list, candidates, saveActions, message);
      let models = null;
      let revision;
      let busy = false;
      const invalidReasoning = new Set();
      const say = (value, error = false) => {
        message.textContent = value;
        message.style.color = error ? "var(--dsw-text-danger, light-dark(#c62828,#fda4af))" : "var(--dsw-text-secondary, #667085)";
      };
      const setBusy = (value) => {
        busy = value;
        for (const control of [fetchButton, addButton, resetButton, saveButton]) control.disabled = value;
      };
      const makeInput = (value, label, onChange, type = "text") => {
        const input = textInput(type, label, label);
        input.value = value ?? "";
        input.title = label;
        input.addEventListener("input", () => onChange(input.value));
        return input;
      };
      const render = () => {
        list.replaceChildren();
        if (models === null) {
          const hint = document.createElement("span");
          hint.textContent = "使用当前账号的在线模型目录；获取后可选择模型进行自定义。";
          list.append(hint);
          return;
        }
        for (const [index, model] of models.entries()) {
          const item = section();
          item.classList.add("wb-model-card");
          const modelHeading = document.createElement("strong");
          modelHeading.className = "wb-model-card-heading";
          modelHeading.textContent = "模型 " + String(index + 1).padStart(2, "0");
          item.append(modelHeading);
          const fields = row();
          fields.className = "wb-model-fields";
          const id = makeInput(model.id, "模型 ID", (value) => { model.id = value.trim(); });
          const name = makeInput(model.name, "显示名称", (value) => { model.name = value; });
          const context = makeInput(model.contextWindow, "上下文窗口", (value) => {
            if (value) model.contextWindow = Number(value);
            else delete model.contextWindow;
          }, "number");
          const output = makeInput(model.maxTokens, "最大输出 Token", (value) => {
            if (value) model.maxTokens = Number(value);
            else delete model.maxTokens;
          }, "number");
          for (const input of [id, name, context, output]) {
            input.style.flex = "1 1 140px";
            const field = document.createElement("label"), label = document.createElement("span");
            field.className = "wb-model-field";
            label.textContent = input.getAttribute("aria-label");
            field.append(label, input);
            fields.append(field);
          }
          const imageLabel = document.createElement("label");
          const images = document.createElement("input");
          images.type = "checkbox";
          images.checked = model.input?.includes("image") === true;
          images.addEventListener("change", () => { model.input = images.checked ? ["text", "image"] : ["text"]; });
          imageLabel.append(images, " 图片输入");
          const remove = button("删除");
          remove.classList.add("wb-button-danger");
          remove.addEventListener("click", () => { invalidReasoning.delete(model); models.splice(index, 1); render(); });
          modelHeading.append(remove);
          fields.append(imageLabel);
          item.append(fields);
          if (model.reasoningEfforts !== undefined) {
            const thinking = document.createElement("details");
            const summary = document.createElement("summary");
            summary.textContent = "模型思考档位";
            const editor = document.createElement("textarea");
            editor.setAttribute("aria-label", `${model.id} 思考档位 JSON`);
            editor.value = JSON.stringify(model.reasoningEfforts);
            editor.style.width = "100%";
            editor.addEventListener("change", () => {
              try {
                const value = JSON.parse(editor.value);
                if (value !== false && (!value || typeof value !== "object" || Array.isArray(value))) throw new Error();
                model.reasoningEfforts = value;
                invalidReasoning.delete(model);
                say("");
              } catch { invalidReasoning.add(model); say("思考档位 JSON 格式无效", true); }
            });
            thinking.append(summary, editor);
            item.append(thinking);
          }
          list.append(item);
        }
      };
      fetch(`${ROUTE}/models`, { cache: "no-store" })
        .then((response) => response.json())
        .then((state) => {
          if (!state.ok) throw new Error(state.message);
          models = state.models?.map((model) => ({ ...model })) ?? null;
          revision = state.revision;
          render();
        })
        .catch((error) => say(error instanceof Error ? error.message : "读取模型失败", true));
      addButton.addEventListener("click", () => {
        models ??= [];
        models.push({ id: "", name: "" });
        render();
        list.lastElementChild?.querySelector('input[aria-label="模型 ID"]')?.focus();
      });
      fetchButton.addEventListener("click", async () => {
        if (busy) return;
        setBusy(true);
        say("正在获取模型…");
        try {
          const result = await request("models", { action: "discover" });
          candidates.replaceChildren();
          const choices = result.models.filter((model) => !models?.some((existing) => existing.id === model.id));
          if (!choices.length) return say("没有新的可用模型");
          const selected = new Set();
          for (const model of choices) {
            const label = document.createElement("label");
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.addEventListener("change", () => checkbox.checked ? selected.add(model.id) : selected.delete(model.id));
            label.append(checkbox, ` ${model.name || model.id} (${model.id})`);
            Object.assign(label.style, { display: "block", fontSize: "13px" });
            candidates.append(label);
          }
          const addSelected = button("添加选中模型");
          addSelected.addEventListener("click", () => {
            models ??= [];
            models.push(...choices.filter((model) => selected.has(model.id)).map((model) => ({ ...model })));
            candidates.replaceChildren();
            render();
          });
          candidates.append(addSelected);
          say(`获取到 ${result.models.length} 个模型，请选择后保存`);
        } catch (error) { say(error instanceof Error ? error.message : "获取模型失败", true); }
        finally { setBusy(false); }
      });
      saveButton.addEventListener("click", async () => {
        if (busy || models === null) return;
        if (invalidReasoning.size) return say("请先修正模型思考档位 JSON", true);
        if (models.some((model) => !model.id || !Number.isSafeInteger(model.contextWindow ?? 1)
          || !Number.isSafeInteger(model.maxTokens ?? 1))) return say("请检查模型 ID 和 Token 数值", true);
        setBusy(true);
        try {
          const result = await request("models", { action: "save", models, revision });
          revision = result.revision;
          say("模型已保存");
        } catch (error) { say(error instanceof Error ? error.message : "保存模型失败", true); }
        finally { setBusy(false); }
      });
      resetButton.addEventListener("click", async () => {
        if (busy || !window.confirm("恢复在线模型目录？自定义模型列表会被移除。")) return;
        setBusy(true);
        try {
          const result = await request("models", { action: "reset", revision });
          models = null;
          revision = result.revision;
          candidates.replaceChildren();
          render();
          say("已恢复在线模型目录");
        } catch (error) { say(error instanceof Error ? error.message : "恢复失败", true); }
        finally { setBusy(false); }
      });
      render();
    }

    let __doubaoModule = null;
    function WorkBuddyProviderCard(props) {
      const providerId = props?.provider?.provider;
      const root = useRef(null);
      useEffect(() => {
        if (providerId !== "doubao" || !root.current) return;
        const host = root.current;
        const scope = host.closest("li") ?? host.closest('[role="tabpanel"]') ?? host.closest('[class*="_addPanel"]');
        const hidden = new Map();
        const hideNative = () => {
          if (!scope) return;
          for (const node of scope.querySelectorAll('[class*="_editor"], [class*="_rowActions"]')) {
            if (node.contains(host) || host.contains(node) || hidden.has(node)) continue;
            hidden.set(node, {
              hidden: node.hidden,
              display: node.style.getPropertyValue("display"),
              priority: node.style.getPropertyPriority("display"),
            });
            node.hidden = true;
            node.style.setProperty("display", "none", "important");
          }
        };
        const observer = scope ? new MutationObserver(hideNative) : undefined;
        observer?.observe(scope, { childList: true, subtree: true });
        hideNative();
        return () => {
          observer?.disconnect();
          for (const [node, previous] of hidden) {
            node.hidden = previous.hidden;
            if (previous.display) node.style.setProperty("display", previous.display, previous.priority);
            else node.style.removeProperty("display");
          }
        };
      }, [providerId]);
      if (providerId === "doubao") {
        const m = __doubaoModule;
        const p = m && m.__doubaoModelsProps;
        if (!p) return null;
        return createElement("div", { ref: root, className: "wb-doubao-root" },
          createElement(p.DoubaoQuotaCard, { t: p.t, settingsScope: p.settingsScope }));
      }
      if (providerId === "workbuddy-cn") return createElement(WorkBuddySettingsCard, props);
      return null;
    }

    function WorkBuddySettingsCard({ provider, embedded = false }) {
      const root = useRef(null);
      useEffect(() => {
        if (provider?.provider !== "workbuddy-cn" || !root.current) return;
        const host = root.current;
        const field = section();
        field.classList.add("wb-settings-surface");
        const input = document.createElement("input");
        input.setAttribute("aria-label", "API 密钥");
        field.append(input);
        host.append(field);
        mount(input);
        const accountPanel = field.querySelector(".wb-account-panel");
        const disposeUsage = mountUsagePanel(accountPanel?.parentElement ?? field);
        const models = section();
        host.append(models);
        mountModelEditor(models);
        const scope = embedded ? null : host.closest("li") ?? host.closest('[role="tabpanel"]') ?? host.closest('[class*="_addPanel"]');
        const hidden = new Map();
        const hideNative = () => {
          if (!scope) return;
          for (const node of scope.querySelectorAll('[class*="_editor"], [class*="_rowActions"]')) {
            if (node.contains(host) || host.contains(node) || hidden.has(node)) continue;
            hidden.set(node, {
              hidden: node.hidden,
              display: node.style.getPropertyValue("display"),
              priority: node.style.getPropertyPriority("display"),
            });
            node.hidden = true;
            node.style.setProperty("display", "none", "important");
          }
        };
        const observer = scope ? new MutationObserver(hideNative) : undefined;
        observer?.observe(scope, { childList: true, subtree: true });
        hideNative();
        return () => {
          observer?.disconnect();
          disposeUsage?.();
          for (const [node, previous] of hidden) {
            node.hidden = previous.hidden;
            if (previous.display) node.style.setProperty("display", previous.display, previous.priority);
            else node.style.removeProperty("display");
          }
        };
      }, [provider?.provider]);
      return provider?.provider === "workbuddy-cn"
        ? createElement("div", { ref: root, "data-workbuddy-settings-card": "", className: "wb-settings-root" })
        : null;
    }

    function compactTokens(value) {
      const n = Number(value) || 0;
      return n >= 1e8 ? (n / 1e8).toFixed(2) + " 亿" : n >= 1e4 ? (n / 1e4).toFixed(2) + " 万" : formatCredits(n);
    }

    function mountUsageTooltip() {
      const bubble = document.createElement("div");
      bubble.className = "wb-credit-bubble wb-usage-tooltip";
      bubble.id = "wb-usage-tooltip-" + Math.random().toString(36).slice(2);
      bubble.setAttribute("role", "tooltip");bubble.hidden = true;document.body.append(bubble);
      let anchor, timer;
      function hide() {
        window.clearTimeout(timer);bubble.hidden = true;
        anchor?.removeAttribute("aria-describedby");anchor = undefined;
      }
      function later() { window.clearTimeout(timer);timer = window.setTimeout(hide, 160); }
      function show(column, point, caption) {
        hide();anchor = column;
        const heading = document.createElement("strong"), scope = document.createElement("small"), rows = document.createElement("div");
        heading.textContent = point.bucket + " · " + caption;
        scope.className = "wb-credit-bubble-owner";scope.textContent = "当前服务商 / 模型筛选范围内 · 北京时间";
        rows.className = "wb-usage-tooltip-rows";
        const values = [["Token 总量",formatCredits(point.totalTokens)],["未缓存输入",formatCredits(point.inputTokens)],["输出",formatCredits(point.outputTokens)],["缓存读取",formatCredits(point.cacheReadTokens)],["缓存写入",formatCredits(point.cacheWriteTokens)],["请求次数",formatCredits(point.calls)],["生成速度",point.speed === null ? "暂无有效计时" : formatCredits(point.speed) + " Token/s"],["有效速度样本",formatCredits(point.speedSamples)]];
        if(point.missingUsage)values.push(["缺少用量的响应",formatCredits(point.missingUsage)]);
        for(const [name,value] of values){const line=document.createElement("div"),label=document.createElement("span"),amount=document.createElement("strong");label.textContent=name;amount.textContent=value;line.append(label,amount);rows.append(line)}
        bubble.replaceChildren(heading,scope,rows);bubble.hidden = false;
        column.setAttribute("aria-describedby",bubble.id);
        bubble.style.width = Math.min(300,window.innerWidth-24)+"px";
        bubble.style.maxHeight = Math.max(100,window.innerHeight-24)+"px";
        const rect=column.getBoundingClientRect(),size=bubble.getBoundingClientRect();
        bubble.style.left=Math.max(12,Math.min(rect.left+rect.width/2-size.width/2,window.innerWidth-size.width-12))+"px";
        bubble.style.top=Math.max(12,Math.min(rect.top-size.height-10>=12?rect.top-size.height-10:rect.bottom+10,window.innerHeight-size.height-12))+"px";
      }
      const escape = (event) => { if(event.key === "Escape")hide(); };
      const scroll = (event) => { if(!bubble.contains(event.target))hide(); };
      bubble.addEventListener("mouseenter",()=>window.clearTimeout(timer));bubble.addEventListener("mouseleave",later);
      window.addEventListener("keydown",escape);window.addEventListener("resize",hide);window.addEventListener("scroll",scroll,true);
      return {show,hide,later,dispose(){hide();bubble.remove();window.removeEventListener("keydown",escape);window.removeEventListener("resize",hide);window.removeEventListener("scroll",scroll,true)}};
    }

    function mountUsagePanel(host) {
      installAccountVisualStyles();
      const panel = document.createElement("details"), summary = document.createElement("summary"), intro = document.createElement("div"), filters = row(), metrics = document.createElement("div"), toolbar = row(), status = document.createElement("div"), chart = document.createElement("div"), providers = document.createElement("div"), models = document.createElement("div");
      const tooltip = mountUsageTooltip();
      panel.className = "wb-usage-panel wb-section";
      panel.open = false;
      summary.textContent = "用量统计 · 全部 DSH";
      intro.className = status.className = "wb-usage-note";
      intro.textContent = "按北京时间统计整个 DSH 的历史用量；仅使用日志已报告的计量数据，包含缓存 Token。";
      status.setAttribute("role", "status");status.setAttribute("aria-live", "polite");
      metrics.className = "wb-dashboard wb-usage-metrics";
      const provider = accountPicker(), model = accountPicker(), refresh = button("刷新统计");
      refresh.classList.add("wb-button-primary");
      provider.setAttribute("aria-label", "统计服务商");model.setAttribute("aria-label", "统计模型");
      for (const [title, input] of [["服务商", provider], ["模型", model]]) {
        const label = document.createElement("label"), text = document.createElement("span");
        label.className = "wb-model-field wb-usage-filter";text.textContent = title;label.append(text,input);filters.append(label);
      }
      filters.className = "wb-usage-filters";
      filters.append(refresh);
      let query = { provider: "", model: "", period: "all", granularity: "day" }, requestId = 0, disposed = false, lastSignature = "";
      const periodNames = { today: "今日", week: "本周", month: "本月", all: "累计" };
      const periodButtons = new Map(), tabs = new Map();
      for (const [key, label] of Object.entries(periodNames)) {
        const tile = document.createElement("button"), title = document.createElement("small"), value = document.createElement("strong"), detail = document.createElement("p");
        tile.type = "button";tile.className = "wb-metric wb-usage-period";title.textContent = label + " Token";value.textContent = "—";detail.textContent = "等待读取";tile.append(title,value,detail);metrics.append(tile);
        tile.addEventListener("click", () => { query.period = key; load(); });
        periodButtons.set(key, { tile, value, detail });
      }
      const trendTitle = document.createElement("strong"), rangeNote = document.createElement("span");
      trendTitle.textContent = "Token 趋势";rangeNote.className = "wb-usage-note";
      toolbar.className = "wb-usage-toolbar";
      toolbar.append(trendTitle);
      for (const [key,label] of [["day","按日"],["week","按周"],["month","按月"]]) {
        const tab = button(label);tab.addEventListener("click",()=>{query.granularity=key;load()});tabs.set(key,tab);toolbar.append(tab);
      }
      toolbar.append(rangeNote);
      panel.append(summary,intro,filters,metrics,status,toolbar,chart,providers,models);host.append(panel);
      function options(select, values, first, selected) {
        const choices = [["", first], ...values.map((v) => [v, v === "unknown" ? "未知（日志未记录）" : v])];
        const signature = JSON.stringify(choices);
        if (select.dataset.options !== signature) {
          select.replaceChildren(...choices.map(([value,label]) => { const option=document.createElement("option");option.value=value;option.textContent=label;return option; }));
          select.dataset.options = signature;
        }
        if (select.value !== selected) select.value = selected;
      }
      function render(data) {
        options(provider,data.filters.providers,"全部服务商",query.provider);options(model,data.filters.models,"全部模型",query.model);
        summary.textContent = query.provider || query.model ? "用量统计 · 整个 DSH · 已按条件筛选" : "用量统计 · " + data.filters.providers.length + " 个服务商 / " + data.filters.models.length + " 个模型";
        for (const [key, item] of periodButtons) {
          const totals = data.summary[key];
          item.value.textContent = compactTokens(totals.totalTokens);item.value.title = formatCredits(totals.totalTokens) + " Token";
          item.tile.setAttribute("aria-pressed",String(query.period===key));
          item.detail.textContent = "输入 " + compactTokens(totals.inputTokens) + " · 输出 " + compactTokens(totals.outputTokens) + " · 缓存 " + compactTokens(totals.cacheReadTokens+totals.cacheWriteTokens);
        }
        for(const [key,tab] of tabs)tab.setAttribute("aria-pressed",String(query.granularity===key));
        const scan=data.scan, all=data.summary.all;
        const warnings=[scan.supportsZstd===false?"当前 DSH 运行时不能读取压缩日志，请升级 DSH":"",scan.failedFiles?scan.failedFiles+" 份日志读取失败（保留上次有效数据）":"",scan.incompleteFiles?scan.incompleteFiles+" 份日志尾部未完成（稍后自动重读）":"",scan.badLines?scan.badLines+" 行损坏数据已跳过":"",scan.readError?"部分日志目录无法读取，统计可能不完整":"",scan.cacheError?"统计缓存暂不可用，重启后将重新扫描":"",all.missingUsage?all.missingUsage+" 次响应缺少用量，未计入 Token":""].filter(Boolean);
        status.textContent=(scan.scanning?"正在扫描 "+scan.done+" / "+scan.totalFiles+" 份日志；当前为阶段结果。":"已扫描 "+scan.totalFiles+" 份日志；"+(scan.lastScanAt?"更新于 "+expiryDate(scan.lastScanAt):"等待首次扫描"))+ (warnings.length?" · "+warnings.join("；"):"");
        status.dataset.warning=String(warnings.length>0);
        refresh.disabled=scan.scanning;refresh.textContent=scan.scanning?"扫描中…":"刷新统计";
        rangeNote.textContent=periodNames[query.period]+"范围 · 最多显示最近 30 个"+({day:"日",week:"周",month:"月"}[query.granularity])+"周期";
        tooltip.hide();chart.replaceChildren();chart.className="wb-usage-chart";
        const max=Math.max(1,...data.trend.map(p=>p.totalTokens));
        if(!all.calls&&!scan.scanning)chart.append("尚未找到可统计的会话记录。");
        else for(const point of data.trend){
          const column=document.createElement("div"), bar=document.createElement("div"), label=document.createElement("span");
          column.className="wb-usage-column";bar.className="wb-usage-bar";label.className="wb-usage-axis";
          bar.style.height=(point.totalTokens/max*112)+"px";bar.style.minHeight=point.totalTokens?"3px":"0";
          label.textContent=query.granularity==="month"?point.bucket.slice(2):point.bucket.slice(5);
          const description=point.bucket+" · "+formatCredits(point.totalTokens)+" Token";
          column.setAttribute("role","img");column.setAttribute("aria-label",description);column.tabIndex=0;
          const open=()=>tooltip.show(column,point,({day:"按日",week:"周一开始的周",month:"按月"}[query.granularity]));
          column.addEventListener("mouseenter",open);column.addEventListener("mouseleave",tooltip.later);
          column.addEventListener("focus",open);column.addEventListener("blur",tooltip.later);column.addEventListener("click",open);
          column.append(bar,label);chart.append(column);
        }
        providers.replaceChildren();providers.className="wb-usage-providers";
        const providerTitle=document.createElement("strong");providerTitle.textContent=periodNames[query.period]+"服务商用量";providers.append(providerTitle);
        const providerMax=Math.max(1,...data.providers.map(p=>p.totalTokens));
        if(!data.providers.length)providers.append("当前范围暂无数据");
        for(const row of data.providers){
          const line=document.createElement("div"), name=document.createElement("span"), track=document.createElement("div"), fill=document.createElement("div"), value=document.createElement("span");
          line.className="wb-usage-provider-row";track.className="wb-credit-track";fill.className="wb-usage-provider-fill";
          name.textContent=row.provider==="unknown"?"未知服务商":row.provider;name.title=name.textContent;
          value.textContent=compactTokens(row.totalTokens);value.title=formatCredits(row.totalTokens)+" Token";fill.style.width=(row.totalTokens/providerMax*100)+"%";track.append(fill);line.append(name,track,value);providers.append(line);
        }
        models.replaceChildren();
        const title=document.createElement("strong"), note=document.createElement("div"), viewport=document.createElement("div"), table=document.createElement("table"), thead=document.createElement("thead"), header=document.createElement("tr"), tbody=document.createElement("tbody");
        title.textContent=periodNames[query.period]+"模型用量与速度";
        note.className="wb-usage-note";note.textContent="生成速度 = 有效样本输出 Token 总量 ÷ 流式耗时总和，包含思考及工具参数；计时不足或用量缺失时不估算。";
        viewport.className="wb-usage-table-scroll";table.className="wb-usage-table";
        for(const name of ["服务商","模型","Token","生成速度"]){const th=document.createElement("th");th.textContent=name;th.scope="col";header.append(th)}thead.append(header);
        const maxSpeed=Math.max(1,...data.models.map(m=>m.speed??0));
        for(const row of data.models){
          const tr=document.createElement("tr");
          for(const value of [row.provider==="unknown"?"未知服务商":row.provider,row.model==="unknown"?"未知模型":row.model,formatCredits(row.totalTokens)]){const td=document.createElement("td");td.textContent=value;tr.append(td)}
          const speed=document.createElement("td"), label=document.createElement("span"), track=document.createElement("div"), fill=document.createElement("div");
          label.textContent=row.speed===null?"暂无有效计时":formatCredits(row.speed)+" Token/s";
          speed.title="有效速度样本 "+row.speedSamples+" 次；缺少用量 "+row.missingUsage+" 次";track.className="wb-credit-track";fill.className="wb-usage-speed-fill";fill.style.width=((row.speed??0)/maxSpeed*100)+"%";track.append(fill);speed.append(label,track);tr.append(speed);tbody.append(tr);
        }
        if(!data.models.length){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=4;td.textContent="当前范围暂无模型记录";tr.append(td);tbody.append(tr)}
        table.append(thead,tbody);viewport.append(table);models.append(title,note,viewport);
      }
      async function load(action) {
        const id=++requestId;
        if(action==="refresh"){lastSignature="";refresh.disabled=true;status.textContent="正在刷新统计…"}
        try {
          const response=await fetch("/dsh-llm-workbuddy/usage",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...query,...(action?{action}:{})}),cache:"no-store"});
          const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.message||"读取统计失败");
          if(disposed||id!==requestId)return;
          const signature=JSON.stringify(data);if(signature===lastSignature)return;lastSignature=signature;render(data);
        }catch(error){if(!disposed&&id===requestId){status.textContent=error.message||"读取用量统计失败，请重试";status.dataset.warning="true";refresh.disabled=false;refresh.textContent="刷新统计"}}
      }
      provider.addEventListener("change",()=>{query.provider=provider.value;query.model="";load()});model.addEventListener("change",()=>{query.model=model.value;load()});
      refresh.addEventListener("click",()=>load("refresh"));panel.addEventListener("toggle",()=>{tooltip.hide();if(panel.open)load()});
      const timer=window.setInterval(()=>{if(panel.isConnected&&panel.open)load()},5000);load();
      return ()=>{disposed=true;++requestId;window.clearInterval(timer);tooltip.dispose();panel.remove()};
    }

    function WorkBuddyPluginDetails({ subject }) {
      return subject?.kind === "bundle" && subject.pkg?.name === "@axiaohungry/dsh-llm-workbuddy"
        ? createElement("div", null, createElement(WorkBuddySettingsCard, { provider: { provider: "workbuddy-cn" }, embedded: true }))
        : null;
    }

    function enhance() {
      for (const input of document.querySelectorAll('input[aria-label="API 密钥"]')) {
        if (isWorkBuddy(input)) mount(input);
      }
      mountPendingSelector();
    }

/* ===== 豆包卡片模块（融合自 dsh-connect-doubao-plus@1.4.0，MIT）=====
       内容与上游 lib/client.js 的 factory 函数体一致，只是包成一个局部工厂，
       由本插件的 client 在同一 ctx 上调用 apply。 */
    const createDoubaoClientModule = (require) => {
        let module = { exports: {} };
        let exports = module.exports;
        Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
let react = require("react");
		let react_jsx_runtime = require("react/jsx-runtime");
		let react_dom = require("react-dom");
		// src/client/contract.ts
		/**
		* Shared contract between the host routes and the browser card.
		*
		* The types here are a MIRROR of what `src/doubao-status.ts` actually sends.
		* They are duplicated rather than imported so the browser bundle never pulls in
		* a Node module (`node:http`, the cookie jar) — importing the real route file
		* from client code would drag DPAPI and the filesystem into the renderer.
		*
		* SECURITY: this is a NUMBER view. No cookie, no token, no account id, no email
		* or phone ever crosses this boundary, and the card renders nothing else.
		*
		* @module dsh-connect-doubao-plus/client-contract
		*/
		/** Route the card reads, relative to the Harness web server origin. */
		const DOUBAO_QUOTA_PATH = "/plugins/dsh-workbuddy-suite-doubao/quota";
		/** Daily check-in: GET reads the panel, POST claims today's grant. */
		const DOUBAO_CHECKIN_PATH = "/plugins/dsh-workbuddy-suite-doubao/checkin";
		/**
		* Classify the payload into one account state.
		*
		* Classification is done from the HOST's error text plus the view's own shape,
		* because the host is the only side that can see the upstream error class. The
		* text is matched loosely on purpose: the host owns the wording, this side owns
		* the presentation, and a wording change must degrade to `network` rather than
		* crash the card.
		*/
		function classifyQuotaView(view, options) {
			if (view === void 0) {
				if (options?.loading === true) return "loading";
				if (options?.auth?.signedIn === false) {
					const detail = options.auth.detail ?? "";
					if (/dpapi|decrypt|无法解密|无法读取|格式损坏/i.test(detail)) return "unreadable";
					return "signed_out";
				}
				if (options?.routeError !== void 0 && options.routeError !== null && options.routeError !== "") return "network";
				return "unreadable";
			}
			if (view.ok) return view.exhausted ? "exhausted" : "ok";
			const text = (view.error ?? "").toLowerCase();
			if (/dpapi|decrypt|unprotect|password data|encrypted_key|local state|无法解密|无法读取|格式损坏/i.test(text)) return "unreadable";
			if (/710012001|session_dead|session rejected|http 401/i.test(text)) return "session_dead";
			if (/http 403|risk.?control|waf/i.test(text)) return "risk_challenge";
			if (/session cookie|sign in|login|还没有浏览器登录态|credentials unavailable|登录态|重新登录/i.test(text)) return "signed_out";
			if (/710022004|risk|slider|captcha|rate.?limit|风控|滑块/i.test(text)) return "risk_challenge";
			return "network";
		}
		/** Milliseconds → a compact 「3 小时 12 分」 style countdown. */
		function formatCountdown(ms) {
			if (!Number.isFinite(ms) || ms <= 0) return "—";
			const totalMinutes = Math.floor(ms / 6e4);
			const days = Math.floor(totalMinutes / 1440);
			const hours = Math.floor(totalMinutes % 1440 / 60);
			const minutes = totalMinutes % 60;
			if (days > 0) return `${days}d ${hours}h`;
			if (hours > 0) return `${hours}h ${minutes}m`;
			if (minutes > 0) return `${minutes}m`;
			return "<1m";
		}
		/** Host-side route serving the catalog for the checklist. */
		const DOUBAO_CATALOG_PATH = "/plugins/dsh-workbuddy-suite-doubao/catalog";
		/**
		* The Host-side settings WRITE route.
		*
		* The card cannot persist through its injected `settingsScope`: on this host
		* line `set()` resolves successfully and stores nothing (see
		* `DoubaoQuotaCard.persistField`). This endpoint does the write in the Host
		* process with `settings.mutate` — the path `dsh-connect-workbuddy` and
		* `dsh-connect-trae` also use.
		*/
		const DOUBAO_SAVE_PATH = "/plugins/dsh-workbuddy-suite-doubao/__save";
		/** Settings field holding the ticked entry ids. */
		const DOUBAO_ENABLED_MODELS_FIELD = "enabledModelIds";
		/** Settings field holding the daily check-in scheduler switch. */
		const DOUBAO_AUTO_CHECKIN_FIELD = "autoCheckin";
		/** Read the check-in switch out of a settings snapshot; absent means OFF. */
		function autoCheckinOf(configured) {
			return configured?.autoCheckin === true;
		}
		/**
		* Read the ticked ids out of a settings snapshot.
		*
		* A snapshot that has never been saved carries `undefined`, which means "never
		* configured" — NOT "nothing ticked". The caller seeds the draft from the
		* catalog in that case so a first-time user sees a usable, fully-ticked list
		* rather than an empty one they might mistake for a bug.
		*/
		function enabledModelIdsOf(configured) {
			const value = configured?.enabledModelIds;
			if (!Array.isArray(value)) return void 0;
			return value.filter((entry) => typeof entry === "string");
		}
		/**
		* Read the tool-emulation switch out of a settings snapshot.
		*
		* `undefined` (never saved) means OFF — the emulation is opt-in, so an
		* unconfigured install must not silently start letting the model touch files.
		*/
		function toolEmulationOf(configured) {
			return configured?.toolEmulation === true;
		}
		/** Clamp a percentage into the 0-100 range the bars render. */
		function clampPercent(value) {
			if (typeof value !== "number" || !Number.isFinite(value)) return 0;
			return Math.min(100, Math.max(0, value));
		}
		/** Host route that reports the session and runs a browser sign-in on POST. */
		const DOUBAO_AUTH_PATH = "/plugins/dsh-workbuddy-suite-doubao/auth";
		/** Host route reporting where the plugin's images endpoint actually landed. */
		const DOUBAO_IMAGEGEN_PATH = "/plugins/dsh-workbuddy-suite-doubao/imagegen";
		/** Host route serving runtime session & token usage statistics. */
		const DOUBAO_STATS_PATH = "/plugins/dsh-workbuddy-suite-doubao/stats";
		/** Format large token totals compactly for the card UI. */
		function formatCompactTokens(value) {
			if (!Number.isFinite(value) || value <= 0) return "0";
			if (value >= 1e6) return `${(value / 1e6).toFixed(2)}M`;
			if (value >= 1e4) return `${(value / 1e3).toFixed(1)}k`;
			return Math.round(value).toLocaleString("en-US");
		}
		/** Account registry route: GET lists, POST mutates. */
		const DOUBAO_ACCOUNTS_PATH = "/plugins/dsh-workbuddy-suite-doubao/accounts";
		/** Activity route: GET lists, POST clears. */
		const DOUBAO_ACTIVITY_PATH = "/plugins/dsh-workbuddy-suite-doubao/activity";
		// src/client/styles.ts
		/**
		* Card styling, delivered as one scoped stylesheet string.
		*
		* A string (not a CSS import) because the browser bundle is injected into the
		* host page at runtime: a `import './x.css'` would need a bundler plugin the
		* client build deliberately does not use, and a `<style>` element inserted on
		* mount keeps the card self-contained.
		*
		* Every selector is namespaced under `dbq-` so nothing here can reach a host
		* element, and every rule uses explicit colours rather than host tokens — a
		* card that inherited the host's theme variables would render unreadable the
		* moment the host renames one.
		*
		* Colours are checked for contrast against their own background (all text
		* pairs are >= 4.5:1, the WCAG AA threshold for body text).
		*
		* Visual hierarchy: one soft surface for the card, one raised panel per quota
		* window, a hairline between sections, and exactly one loud element per row
		* (the "what is left" figure). Numbers use tabular figures so a countdown
		* ticking every second does not make the line jitter.
		*
		* @module dsh-connect-doubao-plus/client-styles
		*/
		const DOUBAO_CARD_CSS = `
.dbq-card { display: flex; flex-direction: column; gap: 16px; padding: 16px 18px;
  border: 1px solid #262b33; border-radius: 14px; color: #e8eaed;
  background:
    radial-gradient(120% 150% at 0% 0%, rgba(74, 158, 255, .12), transparent 58%),
    linear-gradient(180deg, #191c22 0%, #14161b 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .04), 0 12px 30px -14px rgba(0, 0, 0, .8);
  font-size: 13px; line-height: 1.55; font-variant-numeric: tabular-nums; }

.dbq-head { display: flex; align-items: baseline; justify-content: space-between;
  gap: 12px; padding-bottom: 2px; }
.dbq-title { font-weight: 600; font-size: 15px; letter-spacing: .01em; }
.dbq-sub { color: #9aa0a6; font-size: 12px; }

.dbq-section { display: flex; flex-direction: column; gap: 10px; }
/* Hairline instead of a box per section: five bordered boxes read as a form,
   one card with dividers reads as a panel. */
.dbq-section + .dbq-section { padding-top: 16px; border-top: 1px solid #21252c; }
.dbq-section-title { font-weight: 600; font-size: 12px; letter-spacing: .05em;
  color: #b6bdc7; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
/* Counts and the plan name double as a pill, so they stop competing with the
   section label for the same visual weight. */
.dbq-count { color: #a8bdd4; font-size: 11px; font-weight: 500; letter-spacing: 0;
  background: #1e242c; border: 1px solid #2b323c; border-radius: 999px; padding: 1px 8px; }
.dbq-note { color: #9aa0a6; font-size: 12px; }

/* One raised panel per window: the row is the unit of the quota area, so it
   carries the surface instead of sitting bare on the card. */
.dbq-row { display: flex; flex-direction: column; gap: 8px; padding: 10px 12px;
  background: #13161b; border: 1px solid #20242b; border-radius: 10px;
  transition: border-color .15s ease, background .15s ease; }
.dbq-row:hover { border-color: #2c333d; background: #151920; }
.dbq-row-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.dbq-label { font-weight: 500; font-size: 12.5px; color: #dfe3e8; }
/* The loud element of the row: what is left, at a size the eye lands on first. */
.dbq-figure { font-size: 14px; font-weight: 600; color: #eef2f7; white-space: nowrap; }
.dbq-figure-sub { color: #9aa0a6; font-size: 12px; font-weight: 400; }
.dbq-row-foot { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.dbq-meta { color: #9aa0a6; font-size: 11.5px; white-space: nowrap; }
.dbq-bar { height: 8px; border-radius: 999px; background: #1c2027; overflow: hidden;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .03); }
.dbq-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #3b82f6, #60a5fa);
  box-shadow: 0 0 10px rgba(74, 158, 255, .4);
  transition: width .5s cubic-bezier(.22, .61, .36, 1), background .2s ease; }
.dbq-fill.dbq-warn { background: linear-gradient(90deg, #d97706, #fbbf24);
  box-shadow: 0 0 10px rgba(245, 166, 35, .38); }
.dbq-fill.dbq-full { background: linear-gradient(90deg, #dc2626, #ef4444);
  box-shadow: 0 0 10px rgba(229, 83, 75, .42); }

.dbq-state { display: flex; align-items: center; gap: 8px; }
.dbq-dot { width: 8px; height: 8px; border-radius: 999px; flex: none; background: #4a9eff;
  box-shadow: 0 0 0 3px rgba(74, 158, 255, .18); }
.dbq-dot.dbq-warn { background: #f5a623; box-shadow: 0 0 0 3px rgba(245, 166, 35, .18); }
.dbq-dot.dbq-bad { background: #e5534b; box-shadow: 0 0 0 3px rgba(229, 83, 75, .2); }
.dbq-state-text { color: #e8eaed; }
.dbq-profile { color: #8b929b; font-size: 11.5px; word-break: break-all; }

.dbq-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.dbq-btn { appearance: none; border: 1px solid #333a44; background: #20242b; color: #e8eaed;
  border-radius: 8px; padding: 6px 11px; font-size: 12px; font-weight: 500; cursor: pointer;
  transition: background .15s ease, border-color .15s ease, transform .06s ease; }
.dbq-btn:hover:not(:disabled) { background: #272d36; border-color: #3f4956; }
.dbq-btn:active:not(:disabled) { transform: translateY(1px); }
.dbq-btn:focus-visible { outline: 2px solid #60a5fa; outline-offset: 2px; }
.dbq-btn:disabled { opacity: .45; cursor: not-allowed; }
.dbq-btn.dbq-primary { border-color: #3b82f6; background: #2563eb; color: #fff; }
.dbq-btn.dbq-primary:hover:not(:disabled) { background: #2f6ff0; border-color: #60a5fa; }
.dbq-btn.dbq-dirty { border-color: #f5a623; background: #3a2c15; color: #ffd79a; }
.dbq-dirty-flag { color: #f5a623; font-size: 12px; }

.dbq-models { display: flex; flex-direction: column; gap: 6px; }
.dbq-model { display: flex; align-items: flex-start; gap: 9px; padding: 7px 10px; cursor: pointer;
  border: 1px solid #20242b; border-radius: 8px; background: #13161b;
  transition: background .15s ease, border-color .15s ease; }
.dbq-model:hover { background: #161a20; border-color: #2b323c; }
.dbq-model input[type=checkbox] { margin: 2px 0 0; flex: none; accent-color: #4a9eff; }
.dbq-model-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.dbq-model-name { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.dbq-badge { font-size: 11px; color: #9fb2c8; background: #1e242c; border: 1px solid #2f3641;
  border-radius: 999px; padding: 0 7px; }
/* The multiplier the client menu prints next to a model. Monospace-ish and
   narrow so a column of them lines up; a campaign tag is outlined instead of
   filled so a temporary promo cannot read as the standing price. */
.dbq-rate { font-size: 11px; color: #ffcf7a; background: #2a2418; border: 1px solid #4a3c22;
  border-radius: 999px; padding: 0 7px; font-variant-numeric: tabular-nums; }
.dbq-rate-promo { color: #ffb4a8; background: transparent; border-style: dashed; }
/* The thinking ladder a model offers. A level the client declares but no real
   request has exercised yet is dimmed and dotted, never silently dropped. */
.dbq-levels { display: inline-flex; gap: 4px; flex-wrap: wrap; }
.dbq-level { font-size: 11px; color: #8fa6bd; border: 1px solid #2f3641; border-radius: 6px;
  padding: 0 5px; }
.dbq-level-unverified { color: #7b8a99; border-style: dotted; }
.dbq-model-desc { color: #9aa0a6; font-size: 11px; }
.dbq-saved { color: #7fd18a; font-size: 12px; }
.dbq-error { color: #ff9d99; font-size: 12px; }

@media (prefers-reduced-motion: reduce) {
  .dbq-fill, .dbq-btn, .dbq-row, .dbq-model, .dbq-rate-trigger { transition: none; }
}

/* ---- dialog composer model-selector & toolbar multiplier control ---- */
.dbq-host-badged {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  vertical-align: baseline;
  white-space: nowrap;
}
.dbq-host-badged-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dbq-host-badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 1px 8px;
  font-size: 11px;
  line-height: 17px;
  font-weight: 500;
  white-space: nowrap;
}
.dbq-host-badge[data-tone="outline"] {
  border: 0.5px solid var(--dsw-alias-border-l4, #3a404a);
  color: var(--dsw-alias-label-tertiary, #9aa0a6);
}
.dbq-host-badge[data-tone="solid"] {
  background: var(--dsw-alias-label-primary, #e6e8eb);
  color: var(--dsw-alias-bg-layer-3, #181a1f);
}
.dbq-host-badge[data-tone="neutral"] {
  background: var(--dsw-alias-bg-module-platform, rgba(128, 128, 128, 0.14));
  color: var(--dsw-alias-label-secondary, #9aa0a6);
}
.dbq-host-badge[data-tone="quiet"] {
  color: var(--dsw-alias-label-tertiary, #9aa0a6);
}
.dbq-host-badge[data-tone="success"] {
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #3fb950) 10%, transparent);
  color: var(--dsw-alias-state-success-primary, #3fb950);
}
.dbq-host-badge[data-tone="info"] {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4a9eff) 10%, transparent);
  color: var(--dsw-alias-state-business-primary, #4a9eff);
}
.dbq-host-badge[data-tone="warning"] {
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d29922) 12%, transparent);
  color: var(--dsw-alias-state-warn-primary, #d29922);
}
.dbq-host-badge[data-tone="danger"] {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f85149) 10%, transparent);
  color: var(--dsw-alias-state-error-primary, #f85149);
}

.dbq-picker-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  vertical-align: middle;
}
.dbq-picker-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dbq-picker-rate {
  flex: none;
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 0 6px;
  font-size: 11px;
  line-height: 16px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  color: var(--dsw-alias-state-warn-primary, #e0a838);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #e0a838) 12%, transparent);
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #e0a838) 32%, transparent);
}
.dbq-picker-rate-promo {
  color: var(--dsw-alias-state-error-primary, #ff7b72);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #ff7b72) 10%, transparent);
  border-style: dashed;
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #ff7b72) 45%, transparent);
}

.dbq-rate-control {
  position: relative;
  display: inline-flex;
  align-items: center;
  flex: none;
}
.dbq-rate-trigger {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 8px;
  border-radius: var(--dsw-radius-sm, 6px);
  border: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, 0.25));
  background: transparent;
  color: var(--dsw-alias-label-secondary, #9aa0a6);
  font-size: 12px;
  line-height: 18px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  cursor: pointer;
  outline: none;
  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
}
@media (hover: hover) {
  .dbq-rate-trigger:hover {
    background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.12));
    color: var(--dsw-alias-label-primary, #e6e8eb);
  }
}
.dbq-rate-trigger-open {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.14));
  color: var(--dsw-alias-label-primary, #e6e8eb);
}
.dbq-rate-trigger-promo {
  color: var(--dsw-alias-state-error-primary, #ff7b72);
  border-style: dashed;
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #ff7b72) 45%, transparent);
}
.dbq-rate-trigger-caret {
  font-size: 10px;
  opacity: 0.75;
}

.dbq-rate-popover {
  position: fixed;
  z-index: 9999;
  width: min(340px, calc(100vw - 24px));
  max-height: min(380px, calc(100vh - 96px));
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-bg-layer-3, #1e2127);
  color: var(--dsw-alias-label-primary, #e6e8eb);
  border: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, 0.3));
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.28);
  font-size: 12px;
}
.dbq-rate-popover-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.dbq-rate-popover-title {
  font-weight: 600;
  font-size: 13px;
}
.dbq-rate-popover-refresh {
  padding: 2px 8px;
  border-radius: var(--dsw-radius-sm, 6px);
  border: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, 0.3));
  background: transparent;
  color: var(--dsw-alias-label-secondary, #9aa0a6);
  font-size: 11px;
  cursor: pointer;
}
.dbq-rate-popover-refresh:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.14));
  color: var(--dsw-alias-label-primary, #e6e8eb);
}
.dbq-rate-popover-search {
  width: 100%;
  box-sizing: border-box;
  margin-bottom: 6px;
  padding: 5px 8px;
  font-size: 12px;
  color: inherit;
  background: var(--dsw-alias-bg-l2, rgba(128, 128, 128, 0.12));
  border: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, 0.24));
  border-radius: 6px;
  outline: none;
}
.dbq-rate-popover-search:focus {
  border-color: var(--dsw-alias-border-l3, rgba(128, 128, 128, 0.5));
}
.dbq-rate-popover-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  overflow-y: auto;
  max-height: 250px;
}
.dbq-rate-popover-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 8px;
  border-radius: var(--dsw-radius-sm, 6px);
}
.dbq-rate-popover-row-active {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.16));
}
.dbq-rate-popover-model {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.dbq-rate-popover-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dbq-rate-current-tag {
  flex: none;
  font-size: 10px;
  padding: 0 5px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4a9eff) 14%, transparent);
  color: var(--dsw-alias-state-business-primary, #4a9eff);
}
.dbq-rate-popover-missing,
.dbq-rate-popover-empty {
  color: var(--dsw-alias-label-tertiary, #9aa0a6);
}
.dbq-rate-popover-note {
  font-size: 11px;
  line-height: 1.4;
  color: var(--dsw-alias-label-tertiary, #9aa0a6);
  border-top: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, 0.2));
  padding-top: 6px;
}

/* ---- accounts & activity ---- */
.dbq-account-list { display: flex; flex-direction: column; gap: 8px; margin: 8px 0; }
.dbq-account-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 6px 10px;
  padding: 8px;
  border: 1px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, .2));
  border-radius: var(--dsw-radius-sm, 6px);
}
.dbq-account-row-active {
  border-color: var(--dsw-alias-state-business-primary, #4a9eff);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4a9eff) 6%, transparent);
}
.dbq-account-main { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.dbq-account-name { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; }
.dbq-account-label { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dbq-account-nick { font-size: 11px; color: var(--dsw-alias-label-tertiary, #9aa0a6); }
.dbq-account-meta { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12px; color: var(--dsw-alias-label-secondary, #b6bec8); }
.dbq-account-actions { display: flex; align-items: flex-start; gap: 4px; flex-wrap: wrap; justify-content: flex-end; }
.dbq-account-pool { grid-column: 1 / -1; display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--dsw-alias-label-secondary, #b6bec8); }
.dbq-account-auto { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; }
.dbq-account-toolbar { flex-wrap: wrap; }
.dbq-account-rename { width: 150px; }
.dbq-input {
  padding: 3px 6px;
  border-radius: var(--dsw-radius-sm, 6px);
  border: 1px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, .3));
  background: var(--dsw-alias-bg-l1, transparent);
  color: inherit;
  font: inherit;
}
.dbq-file-input { display: none; }
.dbq-btn-small { padding: 2px 8px; font-size: 12px; }
.dbq-badge-warn { color: #f5a623; border-color: rgba(245, 166, 35, .35); }
.dbq-dot-ok { background: #3fb950; box-shadow: 0 0 0 3px rgba(63, 185, 80, .16); }
.dbq-dot-bad { background: #e5534b; box-shadow: 0 0 0 3px rgba(229, 83, 75, .2); }
.dbq-dot-warn { background: #f5a623; box-shadow: 0 0 0 3px rgba(245, 166, 35, .18); }
.dbq-activity-toolbar { flex-wrap: wrap; }
.dbq-activity-list { display: flex; flex-direction: column; gap: 2px; margin: 8px 0; max-height: 320px; overflow: auto; }
.dbq-activity-row {
  display: grid;
  grid-template-columns: 8px 44px minmax(0, 1fr) auto;
  align-items: start;
  gap: 8px;
  padding: 6px 2px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, .16));
}
.dbq-activity-time { font-size: 11px; color: var(--dsw-alias-label-tertiary, #9aa0a6); font-variant-numeric: tabular-nums; }
.dbq-activity-body { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.dbq-activity-title { display: flex; align-items: center; gap: 6px; font-size: 13px; }
.dbq-activity-detail { font-size: 12px; color: var(--dsw-alias-label-secondary, #b6bec8); overflow-wrap: anywhere; }
.dbq-activity-suggestion { font-size: 11px; color: #f5a623; overflow-wrap: anywhere; }
.dbq-activity-account { font-size: 11px; color: var(--dsw-alias-label-tertiary, #9aa0a6); max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* ---- composer credits chip ---- */
.dbq-account-chip-wrap { position: relative; display: inline-flex; align-items: center; flex: none; }
.dbq-account-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  border: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, .3));
  background: transparent;
  color: var(--dsw-alias-label-secondary, #b6bec8);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
.dbq-account-chip:hover,
.dbq-account-chip-open {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, .16));
  color: var(--dsw-alias-label-primary, #e6e8eb);
}
.dbq-account-popover {
  position: fixed;
  z-index: 9999;
  width: min(300px, calc(100vw - 24px));
  max-height: min(360px, calc(100vh - 96px));
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-bg-layer-3, #1e2127);
  color: var(--dsw-alias-label-primary, #e6e8eb);
  border: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, .3));
  box-shadow: 0 8px 28px rgba(0, 0, 0, .28);
  font-size: 12px;
  overflow: auto;
}
.dbq-account-popover-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-weight: 600; }
.dbq-account-popover-total { display: flex; align-items: center; gap: 6px; font-size: 13px; }
.dbq-account-popover-list { display: flex; flex-direction: column; gap: 2px; }
.dbq-account-popover-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 6px;
  padding: 5px 4px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, .16));
}
.dbq-account-popover-name { display: inline-flex; align-items: center; gap: 5px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dbq-account-popover-value { font-variant-numeric: tabular-nums; color: var(--dsw-alias-label-secondary, #b6bec8); }


/* ===== 融合后统一到「模型」设置页的 WorkBuddy 卡片风格 ===== */
.wb-doubao-root { container-type: inline-size; width: 100%; min-width: 0; color: var(--dsw-text-primary, var(--dsw-alias-label-primary, #26354d));
  font: 13px/1.6 var(--dsw-font-family, system-ui, "Segoe UI", "Microsoft YaHei", sans-serif); overflow-wrap: anywhere; }
.wb-doubao-root .dbq-card { display: flex; flex-direction: column; gap: 12px; padding: 0 !important; border: 0 !important; border-radius: 0 !important;
  color: inherit !important; background: transparent !important; box-shadow: none !important; font-size: inherit; line-height: inherit; }
.wb-doubao-root .dbq-head { display: none !important; }
.wb-doubao-root .dbq-section { display: flex; flex-direction: column; gap: 10px; padding: 12px !important;
  border: 1px solid var(--dsw-border, #dbe2ee) !important; border-radius: 14px !important;
  background: var(--dsw-surface-subtle, #f6f8fc) !important; min-width: 0; }
.wb-doubao-root .dbq-section + .dbq-section { padding-top: 12px !important; border-top: 1px solid var(--dsw-border, #dbe2ee) !important; }
.wb-doubao-root .dbq-section-title { font-weight: 650; font-size: 14px; letter-spacing: 0; color: var(--dsw-text-primary, #26354d);
  display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.wb-doubao-root .dbq-sub, .wb-doubao-root .dbq-note, .wb-doubao-root .dbq-meta, .wb-doubao-root .dbq-profile,
.wb-doubao-root .dbq-figure-sub, .wb-doubao-root .dbq-model-desc, .wb-doubao-root .dbq-activity-time,
.wb-doubao-root .dbq-activity-detail, .wb-doubao-root .dbq-activity-suggestion, .wb-doubao-root .dbq-account-meta,
.wb-doubao-root .dbq-account-nick, .wb-doubao-root .dbq-rate-popover-note, .wb-doubao-root .dbq-rate-popover-missing,
.wb-doubao-root .dbq-rate-popover-empty { color: var(--dsw-text-secondary, var(--dsw-alias-label-secondary, #64748b)); }
.wb-doubao-root .dbq-label, .wb-doubao-root .dbq-figure, .wb-doubao-root .dbq-state-text,
.wb-doubao-root .dbq-activity-title, .wb-doubao-root .dbq-activity-account { color: var(--dsw-text-primary, #26354d); }
.wb-doubao-root .dbq-row { padding: 10px 12px; background: var(--dsw-surface, #fff); border: 1px solid var(--dsw-border, #dbe2ee); border-radius: 10px; }
.wb-doubao-root .dbq-row:hover { border-color: var(--dsw-border, #dbe2ee); background: var(--dsw-surface, #fff); }
.wb-doubao-root .dbq-bar { background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,.14)); box-shadow: none; }
.wb-doubao-root .dbq-btn { appearance: none; border: 1px solid var(--dsw-border, #dbe2ee); background: var(--dsw-surface, #fff);
  color: var(--dsw-text-primary, #334155); border-radius: 10px; padding: 6px 12px; font-size: 13px; font-weight: 500; cursor: pointer;
  box-shadow: 0 2px 5px rgba(24,39,72,.03); }
.wb-doubao-root .dbq-btn:hover:not(:disabled) { background: var(--dsw-surface-subtle, #f6f8fc); border-color: var(--dsw-border, #dbe2ee); }
.wb-doubao-root .dbq-btn:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary, #4a9eff); outline-offset: 2px; }
.wb-doubao-root .dbq-btn.dbq-primary { border-color: transparent; background: linear-gradient(135deg, #394daf, #6961c9); color: #fff; }
.wb-doubao-root .dbq-btn.dbq-primary:hover:not(:disabled) { background: linear-gradient(135deg, #394daf, #6961c9); opacity: .92; }
.wb-doubao-root .dbq-btn.dbq-dirty { border-color: #f5a623; background: #fff7e6; color: #8a5a00; }
.wb-doubao-root .dbq-model { padding: 7px 10px; background: var(--dsw-surface, #fff); border: 1px solid var(--dsw-border, #dbe2ee); border-radius: 8px; }
.wb-doubao-root .dbq-model:hover { background: var(--dsw-surface-subtle, #f6f8fc); border-color: var(--dsw-border, #dbe2ee); }
.wb-doubao-root .dbq-model input[type=checkbox] { accent-color: var(--dsw-alias-state-business-primary, #4a9eff); }
.wb-doubao-root .dbq-badge, .wb-doubao-root .dbq-level, .wb-doubao-root .dbq-count {
  color: var(--dsw-text-secondary, #64748b); background: var(--dsw-surface, #fff); border: 1px solid var(--dsw-border, #dbe2ee); }
.wb-doubao-root .dbq-count { font-size: 11px; font-weight: 500; border-radius: 999px; padding: 1px 8px; }
.wb-doubao-root .dbq-account-row-active { background: var(--dsw-surface-subtle, #f6f8fc); }
.wb-doubao-root .dbq-saved { color: var(--dsw-alias-state-success-primary, #3fb950); }
.wb-doubao-root .dbq-error { color: var(--dsw-alias-state-error-primary, #f85149); }
.wb-doubao-root .dbq-input { color: inherit; }
.wb-doubao-root .dbq-activity-list { max-height: 260px; }
/* 兼容宿主浅色/深色主题变量；暗色词义变量补丁 */
.wb-doubao-root .dbq-card { --wb-l10: var(--dsw-alias-bg-l1, transparent); }
.wb-doubao-root .dbq-btn.dbq-dirty { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d29922) 12%, transparent); color: var(--dsw-alias-state-warn-primary, #d29922); border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d29922) 40%, transparent); }
.wb-doubao-root .dbq-badge-warn { color: var(--dsw-alias-state-warn-primary, #d29922); }
.wb-doubao-root .dbq-account-pool, .wb-doubao-root .dbq-account-auto { color: var(--dsw-text-secondary, #64748b); }
.wb-doubao-root .dbq-activity-suggestion { color: var(--dsw-alias-state-warn-primary, #d29922); }
.wb-doubao-root .dbq-account-row { border: 1px solid var(--dsw-border, #dbe2ee); }
.wb-doubao-root .dbq-account-row-active { border-color: var(--dsw-alias-state-business-primary, #4a9eff); background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4a9eff) 6%, transparent); }
.wb-doubao-root .dbq-activity-row { border-bottom: 0.5px solid var(--dsw-border, #dbe2ee); }
.wb-doubao-root .dbq-rate, .wb-doubao-root .dbq-rate-promo { color: var(--dsw-text-secondary, #64748b); background: var(--dsw-surface, #fff); border-color: var(--dsw-border, #dbe2ee); }
.wb-doubao-root .dbq-host-badge, .wb-doubao-root .dbq-picker-rate { font-variant-numeric: tabular-nums; }
.wb-doubao-root .dbq-state .dbq-dot { background: var(--dsw-alias-state-business-primary, #4a9eff); }
.wb-doubao-root .dbq-state .dbq-dot.dbq-bad { background: var(--dsw-alias-state-error-primary, #f85149); }
.wb-doubao-root .dbq-state .dbq-dot.dbq-warn { background: var(--dsw-alias-state-warn-primary, #d29922); }
@media (max-width: 520px) {
  .wb-doubao-root .dbq-section { padding: 10px !important; }
}

`;
		// src/client/DoubaoAccountsSection.tsx
		/**
		* Account pool + activity log, rendered inside the settings card.
		*
		* Kept out of `DoubaoQuotaCard.tsx` on purpose: the card already carries quota,
		* check-in, model checklist and stats, and this block has its own fetch/write
		* lifecycle. One component per surface keeps a failed account read from
		* blanking the quota bars.
		*
		* @module dsh-connect-doubao-plus/client-accounts
		*/
		const WRITE_HEADERS$2 = { "x-dsh-doubao-write": "1" };
		async function readJson(response) {
			const body = await response.json().catch(() => ({}));
			if (!response.ok) throw new Error(typeof body.error === "string" ? body.error : `HTTP ${String(response.status)}`);
			return body;
		}
		function formatTime(epoch) {
			try {
				return new Date(epoch).toLocaleTimeString([], {
					hour: "2-digit",
					minute: "2-digit"
				});
			} catch {
				return "—";
			}
		}
		function outcomeClass(outcome) {
			if (outcome === "success") return "dbq-dot dbq-dot-ok";
			if (outcome === "error") return "dbq-dot dbq-dot-bad";
			if (outcome === "partial") return "dbq-dot dbq-dot-warn";
			return "dbq-dot";
		}
		function DoubaoAccountsSection({ t, canWrite, revision = 0, onChanged }) {
			const [accounts, setAccounts] = (0, react.useState)(void 0);
			const [accountsError, setAccountsError] = (0, react.useState)(null);
			const [busy, setBusy] = (0, react.useState)(null);
			const [notice, setNotice] = (0, react.useState)(null);
			const [renamingId, setRenamingId] = (0, react.useState)(null);
			const [renameDraft, setRenameDraft] = (0, react.useState)("");
			const [activity, setActivity] = (0, react.useState)(void 0);
			const [activityError, setActivityError] = (0, react.useState)(null);
			const [onlyErrors, setOnlyErrors] = (0, react.useState)(false);
			const fileRef = (0, react.useRef)(null);
			const loadAccounts = (0, react.useCallback)(async () => {
				try {
					const view = await readJson(await fetch(DOUBAO_ACCOUNTS_PATH));
					setAccounts(view);
					setAccountsError(view.ok ? null : view.error);
				} catch (error) {
					setAccountsError(error.message);
				}
			}, []);
			const loadActivity = (0, react.useCallback)(async (errorsOnly) => {
				try {
					const body = await readJson(await fetch(`${DOUBAO_ACTIVITY_PATH}?limit=30${errorsOnly ? "&errors=1" : ""}`));
					setActivity(body.entries);
					setActivityError(null);
				} catch (error) {
					setActivityError(error.message);
				}
			}, []);
			(0, react.useEffect)(() => {
				(async () => {
					await fetch(DOUBAO_QUOTA_PATH).catch(() => void 0);
					await loadAccounts();
				})();
				loadActivity(false);
			}, [
				loadAccounts,
				loadActivity,
				revision
			]);
			const post = (0, react.useCallback)(async (action, payload = {}) => {
				return readJson(await fetch(DOUBAO_ACCOUNTS_PATH, {
					method: "POST",
					headers: {
						...WRITE_HEADERS$2,
						"content-type": "application/json"
					},
					body: JSON.stringify({
						action,
						...payload
					})
				}));
			}, []);
			const mutate = (0, react.useCallback)(async (action, payload, after) => {
				if (!canWrite) return;
				setBusy(action);
				setNotice(null);
				try {
					const body = await post(action, payload);
					if (body !== void 0 && body !== null && typeof body === "object" && "accounts" in body) setAccounts(body);
					else await loadAccounts();
					after?.(body);
					onChanged?.();
					loadActivity(onlyErrors);
				} catch (error) {
					setAccountsError(error.message);
				} finally {
					setBusy(null);
				}
			}, [
				canWrite,
				loadAccounts,
				loadActivity,
				onChanged,
				onlyErrors,
				post
			]);
			const active = (0, react.useMemo)(() => accounts?.accounts.find((account) => account.active), [accounts]);
			const onTogglePool = (account, checked) => {
				if (accounts === void 0) return;
				const ids = new Set(accounts.poolIds);
				if (checked) ids.add(account.id);
				else ids.delete(account.id);
				mutate("pool", {
					ids: [...ids],
					autoSwitch: accounts.autoSwitch && ids.size > 0
				});
			};
			const onToggleAuto = (checked) => {
				if (accounts === void 0) return;
				const ids = accounts.poolIds.length > 0 ? accounts.poolIds : accounts.accounts.filter((account) => account.signedIn).map((account) => account.id);
				if (checked && ids.length === 0) {
					setAccountsError(t("accounts.needPool"));
					return;
				}
				mutate("pool", {
					ids,
					autoSwitch: checked
				});
			};
			const onExport = async () => {
				if (!canWrite) return;
				if (typeof window !== "undefined" && !window.confirm(t("accounts.exportWarning"))) return;
				setBusy("export");
				setNotice(null);
				try {
					const body = await post("export");
					if (body.backup === void 0) throw new Error(t("accounts.exportEmpty"));
					const blob = new Blob([JSON.stringify(body.backup, null, 2)], { type: "application/json" });
					const url = URL.createObjectURL(blob);
					const anchor = document.createElement("a");
					anchor.href = url;
					anchor.download = `dsh-doubao-accounts-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`;
					document.body.appendChild(anchor);
					anchor.click();
					anchor.remove();
					setTimeout(() => URL.revokeObjectURL(url), 2e3);
					if ((body.skipped ?? 0) > 0) setNotice(t("accounts.exportSkipped", { count: body.skipped ?? 0 }));
					loadActivity(onlyErrors);
				} catch (error) {
					setAccountsError(error.message);
				} finally {
					setBusy(null);
				}
			};
			const onImportFile = async (file) => {
				if (file === void 0 || !canWrite) return;
				setBusy("import");
				setNotice(null);
				setAccountsError(null);
				try {
					const parsed = JSON.parse(await file.text());
					const body = await post("import", { backup: parsed });
					await loadAccounts();
					setNotice(t("accounts.importResult", {
						added: body.added,
						updated: body.updated,
						failed: body.failed.length
					}));
					if (body.failed.length > 0) setAccountsError(body.failed.map((row) => `${row.label}: ${row.reason}`).join("；"));
					onChanged?.();
					loadActivity(onlyErrors);
				} catch (error) {
					setAccountsError(error.message);
				} finally {
					setBusy(null);
					if (fileRef.current !== null) fileRef.current.value = "";
				}
			};
			const onClearActivity = async () => {
				if (!canWrite) return;
				if (typeof window !== "undefined" && !window.confirm(t("activity.clearConfirm"))) return;
				try {
					await readJson(await fetch(DOUBAO_ACTIVITY_PATH, {
						method: "POST",
						headers: {
							...WRITE_HEADERS$2,
							"content-type": "application/json"
						},
						body: JSON.stringify({ action: "clear" })
					}));
					setActivity([]);
					setNotice(t("activity.cleared"));
				} catch (error) {
					setActivityError(error.message);
				}
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "dbq-section",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-section-title",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("accounts.title") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dbq-count",
							children: t("accounts.count", { count: accounts?.accounts.length ?? 0 })
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-note",
						children: t("accounts.note")
					}),
					accountsError !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-note dbq-warn",
						children: accountsError
					}),
					notice !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-note",
						children: notice
					}),
					accounts === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-note",
						children: t("accounts.loading")
					}) : accounts.accounts.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-note",
						children: t("accounts.empty")
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-account-list",
						children: accounts.accounts.map((account) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: `dbq-account-row${account.active ? " dbq-account-row-active" : ""}`,
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "dbq-account-main",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
										className: "dbq-account-name",
										children: renamingId === account.id ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
												className: "dbq-input dbq-account-rename",
												value: renameDraft,
												maxLength: 40,
												onChange: (event) => setRenameDraft(event.target.value),
												"aria-label": t("accounts.renamePrompt")
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: "dbq-btn dbq-btn-small",
												disabled: busy !== null,
												onClick: () => {
													const label = renameDraft.trim();
													if (label === "") return;
													setRenamingId(null);
													mutate("rename", {
														id: account.id,
														label
													});
												},
												children: t("accounts.save")
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: "dbq-btn dbq-btn-small",
												onClick: () => setRenamingId(null),
												children: t("accounts.cancel")
											})
										] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "dbq-account-label",
												children: account.label
											}),
											account.active && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "dbq-badge",
												children: t("accounts.active")
											}),
											!account.signedIn && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "dbq-badge dbq-badge-warn",
												children: t("accounts.signedOut")
											}),
											account.nickname !== null && account.nickname !== account.label && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "dbq-account-nick",
												children: account.nickname
											})
										] })
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "dbq-account-meta",
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("accounts.credits", { value: account.quota === null || account.quota.available === null ? "—" : String(account.quota.available) }) }),
											account.quota?.plan != null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: account.quota.plan }),
											account.quota?.exhausted === true && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "dbq-warn",
												children: t("accounts.exhausted")
											})
										]
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "dbq-account-actions",
									children: [
										!account.active && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: "dbq-btn dbq-btn-small",
											disabled: !canWrite || !account.signedIn || busy !== null,
											onClick: () => void mutate("activate", { id: account.id }),
											children: t("accounts.switch")
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: "dbq-btn dbq-btn-small",
											disabled: !canWrite || busy !== null,
											onClick: () => {
												setRenamingId(account.id);
												setRenameDraft(account.label);
											},
											children: t("accounts.rename")
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: "dbq-btn dbq-btn-small",
											disabled: !canWrite || busy !== null,
											onClick: () => {
												if (typeof window !== "undefined" && !window.confirm(t("accounts.removeConfirm", { label: account.label }))) return;
												mutate("remove", { id: account.id });
											},
											children: t("accounts.remove")
										})
									]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "dbq-account-pool",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										type: "checkbox",
										checked: account.inPool,
										disabled: !canWrite || !account.signedIn || busy !== null,
										onChange: (event) => onTogglePool(account, event.target.checked)
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("accounts.inPool") })]
								})
							]
						}, account.id))
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-actions dbq-account-toolbar",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dbq-account-auto",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: accounts?.autoSwitch === true,
									disabled: !canWrite || accounts === void 0 || busy !== null,
									onChange: (event) => onToggleAuto(event.target.checked)
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("accounts.autoSwitch") })]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "dbq-btn",
								disabled: !canWrite || busy !== null || accounts === void 0,
								onClick: () => void mutate("refresh", {}),
								children: busy === "refresh" ? t("accounts.refreshing") : t("accounts.refreshAll")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "dbq-btn",
								disabled: !canWrite || busy !== null,
								onClick: () => void onExport(),
								children: t("accounts.export")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "dbq-btn",
								disabled: !canWrite || busy !== null,
								onClick: () => fileRef.current?.click(),
								children: busy === "import" ? t("accounts.importing") : t("accounts.import")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								ref: fileRef,
								type: "file",
								accept: "application/json,.json",
								className: "dbq-file-input",
								onChange: (event) => void onImportFile(event.target.files?.[0])
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-note",
						children: t("accounts.autoNote")
					}),
					active !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-note",
						children: t("accounts.current", { label: active.label })
					})
				]
			}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "dbq-section",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-section-title",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("activity.title") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dbq-count",
							children: t("activity.count", { count: activity?.length ?? 0 })
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-actions dbq-activity-toolbar",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dbq-account-auto",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: onlyErrors,
									onChange: (event) => {
										setOnlyErrors(event.target.checked);
										loadActivity(event.target.checked);
									}
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("activity.onlyErrors") })]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "dbq-btn dbq-btn-small",
								onClick: () => void loadActivity(onlyErrors),
								children: t("activity.refresh")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "dbq-btn dbq-btn-small",
								disabled: !canWrite || (activity?.length ?? 0) === 0,
								onClick: () => void onClearActivity(),
								children: t("activity.clear")
							})
						]
					}),
					activityError !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-note dbq-warn",
						children: activityError
					}),
					activity === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-note",
						children: t("activity.loading")
					}) : activity.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-note",
						children: t("activity.empty")
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-activity-list",
						children: activity.map((entry) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "dbq-activity-row",
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: outcomeClass(entry.outcome) }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dbq-activity-time",
									children: formatTime(entry.time)
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "dbq-activity-body",
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: "dbq-activity-title",
											children: [entry.title, entry.source === "auto" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "dbq-badge",
												children: t("activity.auto")
											})]
										}),
										entry.detail !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
											className: "dbq-activity-detail",
											children: entry.detail
										}),
										entry.suggestion !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
											className: "dbq-activity-suggestion",
											children: entry.suggestion
										})
									]
								}),
								entry.accountLabel !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dbq-activity-account",
									children: entry.accountLabel
								})
							]
						}, entry.id))
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-note",
						children: t("activity.note")
					})
				]
			})] });
		}
		// src/client/DoubaoImagegenSection.tsx
		const REQUEST_TIMEOUT_MS$1 = 1e4;
		async function requestImagegen(action, signal) {
			const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS$1);
			const response = await fetch(DOUBAO_IMAGEGEN_PATH, {
				signal: signal === void 0 ? timeout : AbortSignal.any([signal, timeout]),
				...action === void 0 ? {} : {
					method: "POST",
					headers: {
						"content-type": "application/json",
						"x-dsh-doubao-write": "1"
					},
					body: JSON.stringify(action)
				}
			});
			const reply = await response.json().catch(() => null);
			if (!response.ok || reply?.ok !== true) throw new Error(reply?.error ?? `HTTP ${response.status}`);
			return reply;
		}
		function DoubaoImagegenSection({ t }) {
			const [view, setView] = (0, react.useState)();
			const [pending, setPending] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)();
			const [feedback, setFeedback] = (0, react.useState)();
			const [portDraft, setPortDraft] = (0, react.useState)();
			const [keyDraft, setKeyDraft] = (0, react.useState)("");
			const [manualKey, setManualKey] = (0, react.useState)();
			const load = (0, react.useCallback)(async (signal) => {
				setPending(true);
				setError(void 0);
				try {
					const status = await requestImagegen(void 0, signal);
					if (!signal?.aborted) setView(status);
				} catch (failure) {
					if (!signal?.aborted) setError(failure.message);
				} finally {
					if (!signal?.aborted) setPending(false);
				}
			}, []);
			(0, react.useEffect)(() => {
				const controller = new AbortController();
				load(controller.signal);
				return () => controller.abort();
			}, [load]);
			const update = async (action) => {
				setPending(true);
				setError(void 0);
				setFeedback(void 0);
				setManualKey(void 0);
				try {
					setView(await requestImagegen(action));
					setPortDraft(void 0);
					setKeyDraft("");
					if (action.action === "configure") setFeedback(t("imagegen.saved"));
				} catch (failure) {
					setError(failure.message);
				} finally {
					setPending(false);
				}
			};
			const copy = async (value, isKey = false) => {
				try {
					await navigator.clipboard.writeText(value);
					setManualKey(void 0);
					setFeedback(t("imagegen.copied"));
				} catch {
					if (isKey) setManualKey(value);
					setFeedback(t("imagegen.copyManually"));
				}
			};
			const copyKey = async () => {
				setPending(true);
				setError(void 0);
				setFeedback(void 0);
				setManualKey(void 0);
				try {
					const { key } = await requestImagegen({ action: "copy-key" });
					await copy(key, true);
				} catch (failure) {
					setError(failure.message);
				} finally {
					setPending(false);
				}
			};
			const port = portDraft ?? String(view?.port ?? 0);
			const baseUrl = view?.baseUrl ?? null;
			const save = () => {
				const value = Number(port);
				if (!/^\d+$/.test(port.trim()) || value !== 0 && (value < 1024 || value > 65535)) {
					setError(t("imagegen.invalidPort"));
					return;
				}
				const token = keyDraft.trim();
				if (token !== "" && !/^[\x21-\x7e]+$/.test(token)) {
					setError(t("imagegen.invalidKey"));
					return;
				}
				update({
					action: "configure",
					port: value,
					...token === "" ? {} : { token }
				});
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "dbq-section",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-section-title",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("imagegen.title") }), view && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dbq-count",
							children: t(view.enabled ? "imagegen.enabled" : "imagegen.disabled")
						})]
					}),
					view === void 0 ? error === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "dbq-note",
						role: "status",
						children: t("imagegen.loading")
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-actions",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "dbq-btn",
							onClick: () => void load(),
							children: t("imagegen.retry")
						})
					}) : !view.enabled ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-note",
						children: t("imagegen.note")
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-actions",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "dbq-btn dbq-primary",
							disabled: pending,
							onClick: () => void update({ action: "enable" }),
							children: pending ? t("imagegen.saving") : t("imagegen.enable")
						})
					})] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "dbq-note",
							children: t("imagegen.connect")
						}),
						baseUrl === null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "dbq-actions",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "dbq-note",
								children: t("imagegen.actualUnknown")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "dbq-btn",
								disabled: pending,
								onClick: () => void load(),
								children: t("imagegen.retry")
							})]
						}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: "dbq-row",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "dbq-label",
								children: "Base URL"
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: "dbq-input",
								value: baseUrl,
								readOnly: true,
								onFocus: (event) => event.currentTarget.select()
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "dbq-actions",
							children: [
								baseUrl !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "dbq-btn dbq-primary",
									disabled: pending,
									onClick: () => void copy(baseUrl),
									children: t("imagegen.copyUrl")
								}),
								view.keyAvailable && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "dbq-btn",
									disabled: pending,
									onClick: () => void copyKey(),
									children: t("imagegen.copyKey")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									className: "dbq-note",
									children: [
										t("imagegen.model"),
										" ",
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", { children: view.model })
									]
								})
							]
						}),
						!view.keyAvailable && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "dbq-note",
							children: t("imagegen.externalKey")
						}),
						manualKey !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: "dbq-row",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "dbq-label",
								children: "API Key"
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: "dbq-input",
								value: manualKey,
								autoComplete: "off",
								readOnly: true,
								onFocus: (event) => event.currentTarget.select()
							})]
						}),
						view.restartRequired ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "dbq-note",
							children: t("imagegen.restartNeeded")
						}) : view.port !== 0 && baseUrl !== null && view.origin !== `http://127.0.0.1:${view.port}` ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "dbq-note",
							children: t("imagegen.portFallback", { port: view.port })
						}) : null,
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("summary", { children: t("imagegen.advanced") }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "dbq-row",
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "dbq-row-head",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "dbq-label",
										children: t("imagegen.port")
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										className: "dbq-input",
										type: "number",
										min: 0,
										max: 65535,
										step: 1,
										value: port,
										disabled: pending,
										onChange: (event) => setPortDraft(event.currentTarget.value)
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "dbq-row-head",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "dbq-label",
										children: t("imagegen.token")
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										className: "dbq-input",
										type: "password",
										value: keyDraft,
										disabled: pending,
										autoComplete: "off",
										placeholder: t("imagegen.tokenPlaceholder"),
										onChange: (event) => setKeyDraft(event.currentTarget.value)
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "dbq-actions",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dbq-btn",
										disabled: pending || port === String(view.port) && keyDraft.trim() === "",
										onClick: save,
										children: t("imagegen.apply")
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dbq-btn",
										disabled: pending,
										onClick: () => void update({ action: "disable" }),
										children: t("imagegen.disable")
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: "dbq-note",
									children: t("imagegen.disableNote")
								})
							]
						})] })
					] }),
					error !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "dbq-error",
						role: "alert",
						children: error
					}),
					feedback !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "dbq-saved",
						role: "status",
						children: feedback
					})
				]
			});
		}
		// src/client/DoubaoCatalogStore.ts
		/**
		* Shared client-side store for the Doubao model catalog & active trigger mirror.
		*
		* Fetches `DOUBAO_CATALOG_PATH` lazily on mount, throttles background refreshes
		* on focus/visibility/interval, and exposes `useSyncExternalStore` hooks so
		* both the Settings checklist and dialog composer controls stay in sync.
		*/
		const REFRESH_INTERVAL_MS = 6e4;
		const MIN_FOCUS_REFRESH_GAP_MS = 15e3;
		const REQUEST_TIMEOUT_MS = 2e4;
		const listeners = /* @__PURE__ */ new Set();
		let catalogSnapshot;
		let inflight;
		let lastFetchedAt = 0;
		let intervalTimer;
		let listenersAttached = false;
		const triggerBySession = /* @__PURE__ */ new Map();
		const triggerListeners = /* @__PURE__ */ new Set();
		function emitCatalog() {
			for (const listener of listeners) listener();
		}
		function emitTrigger() {
			for (const listener of triggerListeners) listener();
		}
		function isDoubaoProviderId(providerId) {
			return typeof providerId === "string" && /doubao/i.test(providerId);
		}
		function normalizeDoubaoModelId(modelId) {
			if (typeof modelId !== "string") return void 0;
			const trimmed = modelId.trim();
			if (trimmed === "") return void 0;
			return trimmed.replace(/^doubao\//i, "");
		}
		function findCatalogModelEntry(catalog, modelId) {
			if (catalog === void 0 || !catalog.ok) return void 0;
			const normalized = normalizeDoubaoModelId(modelId);
			if (normalized === void 0) return void 0;
			return catalog.models.find((entry) => entry.id === normalized || entry.id === modelId);
		}
		function resolveClientText(value, hostResolveText) {
			if (typeof value === "string") return value;
			if (value === null || value === void 0 || typeof value !== "object") return "";
			if (hostResolveText !== void 0) try {
				const resolved = hostResolveText(value);
				if (typeof resolved === "string" && resolved !== "") return resolved;
			} catch {}
			const dict = value;
			const lang = typeof navigator !== "undefined" && typeof navigator.language === "string" ? navigator.language.toLowerCase() : "en";
			const candidates = lang.startsWith("zh") ? [
				"zh",
				"zh-CN",
				"zh-Hans",
				"en"
			] : [
				lang,
				lang.split("-")[0] ?? "",
				"en",
				"zh"
			];
			for (const key of candidates) if (key && typeof dict[key] === "string" && dict[key] !== "") return dict[key];
			for (const entry of Object.values(dict)) if (typeof entry === "string" && entry !== "") return entry;
			return "";
		}
		async function requestCatalog(reload, force = false) {
			if (typeof fetch !== "function") return;
			if (inflight !== void 0 && (inflight.reload || !reload)) return inflight.promise;
			if (!reload && !force && catalogSnapshot !== void 0 && Date.now() - lastFetchedAt < MIN_FOCUS_REFRESH_GAP_MS) return;
			const promise = Promise.resolve().then(async () => {
				try {
					const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
					const response = await fetch(DOUBAO_CATALOG_PATH, reload ? {
						method: "POST",
						headers: { "x-dsh-doubao-write": "1" },
						signal
					} : { signal });
					if (!response.ok) return;
					const catalog = await response.json();
					if (inflight?.promise === promise && catalog?.ok === true && Array.isArray(catalog.models)) setDoubaoCatalogSnapshot(catalog);
				} catch {}
			});
			inflight = {
				reload,
				promise
			};
			try {
				await promise;
			} finally {
				if (inflight?.promise === promise) inflight = void 0;
			}
		}
		function refreshDoubaoCatalog(force = false) {
			return requestCatalog(false, force);
		}
		function reloadDoubaoCatalog() {
			return requestCatalog(true);
		}
		function setDoubaoCatalogSnapshot(next) {
			inflight = void 0;
			catalogSnapshot = next;
			lastFetchedAt = next === void 0 ? 0 : Date.now();
			emitCatalog();
		}
		function handleWindowActive() {
			if (typeof document !== "undefined" && document.hidden) return;
			refreshDoubaoCatalog(false);
		}
		function startPollingIfNeeded() {
			if (typeof window === "undefined" || typeof document === "undefined") return;
			if (intervalTimer === void 0) intervalTimer = setInterval(() => {
				if (!document.hidden) refreshDoubaoCatalog(false);
			}, REFRESH_INTERVAL_MS);
			if (!listenersAttached) {
				listenersAttached = true;
				window.addEventListener("focus", handleWindowActive);
				document.addEventListener("visibilitychange", handleWindowActive);
			}
		}
		function stopPollingIfUnused() {
			if (listeners.size > 0) return;
			if (intervalTimer !== void 0) {
				clearInterval(intervalTimer);
				intervalTimer = void 0;
			}
			if (listenersAttached && typeof window !== "undefined" && typeof document !== "undefined") {
				listenersAttached = false;
				window.removeEventListener("focus", handleWindowActive);
				document.removeEventListener("visibilitychange", handleWindowActive);
			}
		}
		function subscribeCatalog(listener) {
			listeners.add(listener);
			startPollingIfNeeded();
			refreshDoubaoCatalog();
			return () => {
				listeners.delete(listener);
				stopPollingIfUnused();
			};
		}
		function getCatalogSnapshot() {
			return catalogSnapshot;
		}
		function useDoubaoCatalog() {
			return (0, react.useSyncExternalStore)(subscribeCatalog, getCatalogSnapshot, getCatalogSnapshot);
		}
		function recordObservedTriggerModel(sessionId, selection) {
			const key = sessionId ?? "__default__";
			const prev = triggerBySession.get(key);
			if (prev?.provider === selection.provider && prev?.model === selection.model) return;
			triggerBySession.set(key, selection);
			emitTrigger();
		}
		function getObservedTriggerModel(sessionId) {
			return triggerBySession.get(sessionId ?? "__default__");
		}
		function useObservedTriggerModel(sessionId) {
			return (0, react.useSyncExternalStore)((listener) => {
				triggerListeners.add(listener);
				return () => {
					triggerListeners.delete(listener);
				};
			}, () => getObservedTriggerModel(sessionId), () => getObservedTriggerModel(sessionId));
		}
		// src/client/DoubaoQuotaCard.tsx
		/**
		* The Doubao quota + model card, rendered into the host's Plugin
		* configuration surface.
		*
		* SCOPE: two quota bars with reset countdowns, the plan name, the account
		* status line, a refresh button with a 5-minute poll, four distinct error
		* states, the model checklist, check-in, and the account pool / activity
		* section (rendered by `DoubaoAccountsSection`). No region tabs and no credit
		* multipliers in this card.
		*
		* THE ONE HONESTY REQUIREMENT: Doubao is content-driven. The request body
		* carries `bot_id`, never a model id — the server picks the model after reading
		* the prompt (see `../doubao-catalog.ts`). So the checklist does NOT choose a
		* model. Ticking an entry decides whether that ENTRY appears in DSH's model
		* picker. Every label in the model block says so, because a checklist that
		* looked like model selection would be a lie the user acts on.
		*
		* SECURITY: this component renders only the allow-listed fields of
		* `DoubaoQuotaView` / `DoubaoCatalogView`. It never reads, stores or displays a
		* cookie, token or account id, and it never reads a setting other than the
		* ticked model ids.
		*
		* @module dsh-connect-doubao-plus/client-card
		*/
		const EMPTY_MODELS = [];
		/**
		* How often the quota is re-read while the card is on screen.
		*
		* The point of the card is "how much is left", so a five-minute-old "782" is
		* indistinguishable from a frozen panel — but the original thirty seconds was
		* measured against the wrong budget: each tick issues a FORCED summary read
		* plus a stats read, i.e. two requests every thirty seconds (~120/hour) from
		* every open settings pane, for a number that moves by a few hundred units
		* across a whole day. Ninety seconds keeps the panel visibly live at a third of
		* the traffic, and every remove of the tab, tab switch, manual refresh and quota
		* change still updates immediately.
		*/
		const POLL_INTERVAL_MS = 9e4;
		/**
		* Whether this poll may spend an upstream request, or only read the host cache.
		*
		* `force` bypasses the host's five-minute quota cache, so a force per tick is a
		* network round trip per tick, from every open settings pane. Automatic polls
		* (the interval and the tab becoming visible again) read the cache instead: the
		* route answers in single-digit milliseconds, the number is at most five
		* minutes old -- the same freshness the card has always had between
		* refreshes -- and the manual 刷新 button and the post-claim refresh still force.
		*/
		const AUTO_POLL_FORCES = false;
		/**
		* How often the local clock ticks, so countdowns move without any request.
		*
		* The card used to tick once a SECOND while `formatCountdown` only ever renders
		* minutes (`<1m` below one) — so 59 of every 60 re-renders changed nothing,
		* and each one re-rendered the whole settings pane: quota bars, the stats
		* block and a checklist of every discovered model. Thirty seconds is finer than
		* the text it drives, which makes the display identical at a 30th of the
		* renders.
		*/
		const TICK_MS = 3e4;
		/**
		* Fallback translator: renders the key itself.
		*
		* Better than throwing. If the locale registration failed, the card still shows
		* its structure (bars, state dot, controls) with visible key names, which is
		* diagnosable — a thrown render would blank the slot and hide the failure.
		*/
		const fallbackT = (key) => key;
		/** Inject the stylesheet once per document. */
		function useCardStyles() {
			(0, react.useEffect)(() => {
				if (typeof document === "undefined") return;
				const id = "dbq-card-styles";
				if (document.getElementById(id) !== null) return;
				const el = document.createElement("style");
				el.id = id;
				el.textContent = DOUBAO_CARD_CSS;
				document.head?.appendChild(el);
			}, []);
		}
		/**
		* Header every write carries.
		*
		* Not a secret: it makes the request non-simple, so a hostile page cannot send
		* it without a CORS preflight — which these routes never approve. Without it the
		* host rejects the write, which is exactly what should happen to a cross-site
		* request that has no business flipping settings.
		*/
		const WRITE_HEADERS$1 = { "x-dsh-doubao-write": "1" };
		async function readQuotaResponse(response) {
			if (!response.ok) {
				const detail = await response.json().catch(() => null);
				const message = typeof detail?.error === "string" && detail.error !== "" ? detail.error : `HTTP ${String(response.status)}`;
				throw new Error(message);
			}
			return await response.json();
		}
		/**
		* GET the quota view. Throws with the route error message on HTTP/network failure
		* so the card can distinguish a loading or route error from a DPAPI failure.
		*/
		async function fetchQuota(signal) {
			return readQuotaResponse(await fetch(DOUBAO_QUOTA_PATH, {
				method: "GET",
				credentials: "same-origin",
				signal,
				headers: { accept: "application/json" }
			}));
		}
		/** POST forces a host-side cache bypass. Same error contract as {@link fetchQuota}. */
		async function refreshQuota(signal) {
			return readQuotaResponse(await fetch(DOUBAO_QUOTA_PATH, {
				method: "POST",
				credentials: "same-origin",
				...signal === void 0 ? {} : { signal },
				headers: {
					accept: "application/json",
					...WRITE_HEADERS$1
				}
			}));
		}
		/** Read runtime session & token statistics. Never throws. */
		async function fetchStats(signal) {
			const response = await fetch(DOUBAO_STATS_PATH, {
				method: "GET",
				credentials: "same-origin",
				...signal === void 0 ? {} : { signal },
				headers: { accept: "application/json" }
			});
			if (!response.ok) return void 0;
			return await response.json();
		}
		/** Reset runtime session & token statistics on the host. */
		async function resetStatsRequest() {
			const response = await fetch(DOUBAO_STATS_PATH, {
				method: "POST",
				credentials: "same-origin",
				headers: {
					"Content-Type": "application/json",
					accept: "application/json",
					...WRITE_HEADERS$1
				},
				body: JSON.stringify({ action: "reset" })
			});
			if (!response.ok) return void 0;
			return await response.json();
		}
		function formatLatencyMs(ms) {
			if (ms === null || !Number.isFinite(ms)) return "--";
			if (ms >= 1e3) return `${(ms / 1e3).toFixed(2)}s`;
			return `${Math.round(ms)}ms`;
		}
		function formatRatePercent(rate) {
			if (rate === null || !Number.isFinite(rate)) return "--";
			return `${Math.round(rate * 100)}%`;
		}
		/**
		* The trailing half of a bar's meta line: when the instant is known, when it
		* is not, or why it is not.
		*
		* "Not started yet" is not the same statement as "unknown": Doubao opens a
		* window on first use, and saying 「开始使用后计时」 is the truth the app
		* itself shows, while 「重置时间未知」 would read as a server problem.
		*/
		function instantLabel(t, resetsInMs, kind) {
			if (resetsInMs !== null && resetsInMs !== void 0) return kind === "expire" ? t("quota.expiresIn", { time: formatCountdown(resetsInMs) }) : t("quota.resetsIn", { time: formatCountdown(resetsInMs) });
			return t("quota.resetUnknown");
		}
		/** One quota bar: label, used percent, bar, reset countdown. */
		function QuotaBar(props) {
			const { label, usedPercent, resetsAt, resetsInMs, startsOnUse, usedAmount, totalAmount, instantKind, t, now } = props;
			if (usedPercent === void 0) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: "dbq-row",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "dbq-row-head",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "dbq-label",
						children: label
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "dbq-meta",
						children: t("quota.windowMissing")
					})]
				})
			});
			const used = clampPercent(usedPercent);
			const percent = clampPercent(100 - used);
			const liveMs = (resetsAt !== null && resetsAt !== void 0 && resetsAt > 0 ? Math.max(0, resetsAt - now) : null) ?? resetsInMs;
			const remainingAmount = totalAmount !== null && totalAmount !== void 0 && totalAmount > 0 ? Math.max(0, totalAmount - (usedAmount ?? 0)) : null;
			const tone = percent <= 0 ? " dbq-full" : percent <= 20 ? " dbq-warn" : "";
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "dbq-row",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-row-head",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dbq-label",
							children: label
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dbq-figure",
							children: remainingAmount !== null ? t("quota.remainingAmount", {
								remaining: remainingAmount,
								total: totalAmount ?? 0
							}) : t("quota.remainingPercent", { percent })
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-bar",
						role: "progressbar",
						"aria-valuenow": percent,
						"aria-valuetext": t("quota.remainingPercent", { percent }),
						"aria-valuemin": 0,
						"aria-valuemax": 100,
						"aria-label": label,
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: `dbq-fill${tone}`,
							style: { width: `${percent}%` }
						})
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-row-foot",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dbq-meta",
							children: startsOnUse === true && (liveMs === null || liveMs === void 0) ? t("quota.startsOnUse") : instantLabel(t, liveMs, instantKind === "expire" ? "expire" : "reset")
						}), remainingAmount !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dbq-figure-sub",
							children: t("quota.usedAmounts", {
								used: usedAmount ?? used,
								total: totalAmount ?? 0
							})
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "dbq-meta",
						hidden: true,
						children: `now=${now}`
					})
				]
			});
		}
		function DoubaoQuotaCard(props) {
			const t = props.t ?? fallbackT;
			const scope = props.settingsScope;
			useCardStyles();
			const [quota, setQuota] = (0, react.useState)(void 0);
			const [quotaLoading, setQuotaLoading] = (0, react.useState)(true);
			const [quotaFetchError, setQuotaFetchError] = (0, react.useState)(null);
			const [busy, setBusy] = (0, react.useState)(false);
			const [stats, setStats] = (0, react.useState)(void 0);
			const [statsBusy, setStatsBusy] = (0, react.useState)(false);
			const catalog = useDoubaoCatalog();
			const [catalogBusy, setCatalogBusy] = (0, react.useState)(false);
			/** Ticking `settingsScope` bumps this so the model block re-reads the snapshot. */
			const [settingsRevision, setSettingsRevision] = (0, react.useState)(0);
			/** Only set once the settings write has been read back and confirmed. */
			const [saved, setSaved] = (0, react.useState)(false);
			const [saveError, setSaveError] = (0, react.useState)(null);
			/** Bumped after a sign-in so the account section re-reads the registry. */
			const [accountsRevision, setAccountsRevision] = (0, react.useState)(0);
			/**
			* The settings snapshot, used ONLY as a fallback.
			*
			* The authoritative copy is now the plugin's own file, read through
			* `DOUBAO_SAVE_PATH` below: this plugin's fiber never reaches ACTIVE on DSH
			* 0.2.1, so the host neither lists nor writes its namespace (`No configurable
			* plugin entry`). A snapshot that cannot see a save is worse than no
			* snapshot, hence the file wins when both are available.
			*/
			const scopedValue = (0, react.useMemo)(() => {
				if (scope === void 0) return void 0;
				try {
					return scope.getSnapshot().value;
				} catch {
					return;
				}
			}, [scope, settingsRevision]);
			/** Settings as persisted by the plugin itself. `undefined` = not read yet. */
			const [stored, setStored] = (0, react.useState)(void 0);
			const [storeError, setStoreError] = (0, react.useState)(null);
			const loadSettings = (0, react.useCallback)(async () => {
				try {
					const response = await fetch(DOUBAO_SAVE_PATH, { method: "GET" });
					if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
					const body = await response.json();
					setStored(body.value);
					setStoreError(null);
				} catch (error) {
					setStoreError(error?.message ?? "unknown error");
					setStored(scope === void 0 ? void 0 : scopedValue);
				}
			}, [scope, scopedValue]);
			(0, react.useEffect)(() => {
				loadSettings();
			}, [loadSettings]);
			const configured = stored ?? scopedValue;
			/**
			* Writes go through the plugin's own endpoint, so they do NOT depend on the
			* host's `writable` flag — that flag is exactly what was false here.
			*/
			const canWrite = stored !== void 0 || storeError === null;
			(0, react.useEffect)(() => {
				if (scope === void 0) return;
				return scope.subscribe(() => setSettingsRevision((value) => value + 1));
			}, [scope]);
			const [now, setNow] = (0, react.useState)(() => Date.now());
			(0, react.useEffect)(() => {
				const timer = setInterval(() => setNow(Date.now()), TICK_MS);
				return () => clearInterval(timer);
			}, []);
			(0, react.useEffect)(() => {
				let alive = true;
				const controller = new AbortController();
				const hidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";
				const loadQuota = async (force) => {
					try {
						const quotaView = await (force ? refreshQuota(controller.signal) : fetchQuota(controller.signal));
						if (!alive) return;
						setQuota(quotaView);
						setQuotaFetchError(null);
					} catch (error) {
						if (!alive || controller.signal.aborted) return;
						setQuotaFetchError(error?.message ?? "unknown error");
					} finally {
						if (alive && !controller.signal.aborted) setQuotaLoading(false);
					}
				};
				const loadStats = async () => {
					const statsView = await fetchStats(controller.signal).catch(() => void 0);
					if (alive && statsView !== void 0) setStats(statsView);
				};
				loadQuota(false);
				loadStats();
				const timer = setInterval(() => {
					if (!hidden()) {
						loadQuota(AUTO_POLL_FORCES);
						loadStats();
					}
				}, POLL_INTERVAL_MS);
				const onVisible = () => {
					if (!hidden()) {
						loadQuota(AUTO_POLL_FORCES);
						loadStats();
					}
				};
				document.addEventListener("visibilitychange", onVisible);
				return () => {
					alive = false;
					controller.abort();
					clearInterval(timer);
					document.removeEventListener("visibilitychange", onVisible);
				};
			}, []);
			const onRefresh = (0, react.useCallback)(async () => {
				setBusy(true);
				setQuotaLoading(true);
				setQuotaFetchError(null);
				try {
					const [quotaResult, statsResult] = await Promise.allSettled([refreshQuota(), fetchStats()]);
					if (quotaResult.status === "fulfilled") {
						setQuota(quotaResult.value);
						setQuotaFetchError(null);
					} else setQuotaFetchError(quotaResult.reason?.message ?? "unknown error");
					if (statsResult.status === "fulfilled" && statsResult.value !== void 0) setStats(statsResult.value);
				} finally {
					setQuotaLoading(false);
					setBusy(false);
				}
			}, []);
			const onRefreshStats = (0, react.useCallback)(async () => {
				setStatsBusy(true);
				try {
					const next = await fetchStats();
					if (next !== void 0) setStats(next);
				} catch {} finally {
					setStatsBusy(false);
				}
			}, []);
			const onResetStats = (0, react.useCallback)(async () => {
				setStatsBusy(true);
				try {
					const next = await resetStatsRequest();
					if (next !== void 0) setStats(next);
				} catch {} finally {
					setStatsBusy(false);
				}
			}, []);
			const loadCatalog = (0, react.useCallback)(async () => {
				setCatalogBusy(true);
				try {
					await reloadDoubaoCatalog();
				} finally {
					setCatalogBusy(false);
				}
			}, []);
			const models = catalog?.models ?? EMPTY_MODELS;
			const savedSelection = (0, react.useMemo)(() => new Set(enabledModelIdsOf(configured) ?? models.map((model) => model.id)), [configured, models]);
			const [pendingSelection, setPendingSelection] = (0, react.useState)(void 0);
			const draft = pendingSelection ?? (models.length === 0 ? void 0 : savedSelection);
			const enabledCount = draft?.size ?? 0;
			const dirty = (0, react.useMemo)(() => {
				if (pendingSelection === void 0) return false;
				if (savedSelection.size !== pendingSelection.size) return true;
				for (const id of pendingSelection) if (!savedSelection.has(id)) return true;
				return false;
			}, [pendingSelection, savedSelection]);
			const toggle = (0, react.useCallback)((id) => {
				setPendingSelection((current) => {
					const next = new Set(current ?? savedSelection);
					if (next.has(id)) next.delete(id);
					else next.add(id);
					return next;
				});
				setSaved(false);
				setSaveError(null);
			}, [savedSelection]);
			const selectAll = (0, react.useCallback)(() => {
				setPendingSelection(new Set(models.map((model) => model.id)));
				setSaved(false);
				setSaveError(null);
			}, [models]);
			const selectNone = (0, react.useCallback)(() => {
				setPendingSelection(/* @__PURE__ */ new Set());
				setSaved(false);
				setSaveError(null);
			}, []);
			/**
			* Persist one settings field through the plugin's OWN endpoint.
			*
			* Neither `scope.set()` NOR `settings.mutate` can persist this plugin: its
			* fiber never reaches ACTIVE on DSH 0.2.1, so the host reports
			* `No configurable plugin entry "dsh-connect-doubao-plus"` and drops every write.
			* The endpoint writes a JSON file the plugin owns (write-temp-then-rename),
			* and returns the value it now reads back — so a successful response is
			* proof of persistence, not a claim.
			*/
			const persistField = (0, react.useCallback)(async (field, value) => {
				let response;
				try {
					response = await fetch(DOUBAO_SAVE_PATH, {
						method: "POST",
						headers: {
							"Content-Type": "application/json",
							...WRITE_HEADERS$1
						},
						body: JSON.stringify({
							field,
							value
						})
					});
				} catch (error) {
					throw new Error(`host save endpoint unreachable: ${error?.message ?? String(error)}`);
				}
				const detail = await response.json().catch(() => ({ error: `HTTP ${String(response.status)}` }));
				if (!response.ok || detail.ok !== true) {
					const reason = `${String(detail.errorName ?? "")} ${String(detail.error ?? "")}`.trim();
					throw new Error(reason === "" ? `HTTP ${String(response.status)}` : reason);
				}
				setStored(detail.value);
				setStoreError(null);
				return detail.value;
			}, []);
			/**
			* Save the draft, then READ IT BACK.
			*
			* The endpoint reporting `ok` is the commit; the read-back only confirms the
			* page's own snapshot caught up. Here it matters more than usual because a
			* save discards the draft — so a snapshot that never refreshes is reported
			* rather than silently losing the user's edits.
			*/
			const onSave = (0, react.useCallback)(async () => {
				if (draft === void 0) return;
				setBusy(true);
				setSaveError(null);
				const ids = [...draft];
				try {
					const committed = enabledModelIdsOf(await persistField(DOUBAO_ENABLED_MODELS_FIELD, ids));
					if (!(committed !== void 0 && committed.length === ids.length && ids.every((id) => committed?.includes(id)))) {
						setSaveError(t("models.saveFailed", { reason: "已写入磁盘，但回读的值与提交的不一致" }));
						return;
					}
					setPendingSelection((current) => current === draft ? void 0 : current);
					setSaved(true);
				} catch (error) {
					setSaveError(t("models.saveFailed", { reason: error?.message ?? "unknown error" }));
				} finally {
					setBusy(false);
				}
			}, [
				persistField,
				draft,
				t
			]);
			/**
			* The check-in panel, read from its own route.
			*
			* Separate from the quota read on purpose: the grant and the remaining quota
			* are different questions with different cache lifetimes, and a check-in
			* failure must never make the quota bars look broken.
			*/
			const [checkin, setCheckin] = (0, react.useState)(void 0);
			const [checkinBusy, setCheckinBusy] = (0, react.useState)(false);
			const loadCheckin = (0, react.useCallback)(async () => {
				try {
					const response = await fetch(DOUBAO_CHECKIN_PATH, {
						method: "GET",
						headers: { accept: "application/json" }
					});
					if (!response.ok) throw new Error("HTTP " + String(response.status));
					const view = await response.json();
					setCheckin(view);
					return view;
				} catch {
					return;
				}
			}, []);
			(0, react.useEffect)(() => {
				loadCheckin();
			}, [loadCheckin]);
			const onClaimCheckin = (0, react.useCallback)(async () => {
				setCheckinBusy(true);
				try {
					const response = await fetch(DOUBAO_CHECKIN_PATH, {
						method: "POST",
						headers: {
							"Content-Type": "application/json",
							...WRITE_HEADERS$1
						}
					});
					if (!response.ok) throw new Error("HTTP " + String(response.status));
					const view = await response.json();
					setCheckin(view);
					if (view.outcome === "claimed") onRefresh();
				} catch (error) {
					const previous = checkin;
					setCheckin({
						ok: false,
						outcome: "failed",
						continuousDays: previous?.continuousDays ?? null,
						checkedInToday: previous?.checkedInToday ?? null,
						rewardAmount: null,
						rewardType: null,
						totalAmount: null,
						day: previous?.day ?? "",
						fetchedAt: Date.now(),
						error: error?.message ?? "unknown error"
					});
				} finally {
					setCheckinBusy(false);
				}
			}, [checkin, onRefresh]);
			const checkinAuto = autoCheckinOf(configured);
			const onToggleCheckinAuto = (0, react.useCallback)(async (next) => {
				try {
					await persistField(DOUBAO_AUTO_CHECKIN_FIELD, next);
				} catch {}
			}, [persistField]);
			/**
			* The tool-emulation switch.
			*
			* Written immediately (no Save button) because it is a single independent
			* toggle: bundling it into the checklist's draft would make a model-selection
			* edit and a privilege change share one commit, and the user cannot tell which
			* one they are confirming.
			*
			* Read back for the same reason the checklist is: the host's write can resolve
			* while the value never lands (see `onSave`), and silently failing to turn OFF
			* a capability that lets a model touch files is the worse error.
			*/
			const toolsOn = toolEmulationOf(configured);
			const [toolsError, setToolsError] = (0, react.useState)(null);
			const onToggleTools = (0, react.useCallback)(async (next) => {
				setToolsError(null);
				try {
					if (toolEmulationOf(await persistField("toolEmulation", next)) !== next) setToolsError(t("models.saveFailed", { reason: "已写入磁盘，但回读的值与提交的不一致" }));
				} catch (error) {
					setToolsError(t("models.saveFailed", { reason: error?.message ?? "unknown error" }));
				}
			}, [persistField, t]);
			/**
			* The session, read from its own route.
			*
			* Deliberately NOT taken from the settings snapshot: what is signed in is not
			* a setting. The route reads the sealed session itself, so it is the only
			* honest source for "signed in / expires in N days".
			*/
			const [auth, setAuth] = (0, react.useState)(void 0);
			const [authLoading, setAuthLoading] = (0, react.useState)(true);
			const [authBusy, setAuthBusy] = (0, react.useState)(false);
			const [authError, setAuthError] = (0, react.useState)(null);
			const loadAuth = (0, react.useCallback)(async () => {
				try {
					const response = await fetch(DOUBAO_AUTH_PATH, {
						method: "GET",
						headers: { accept: "application/json" }
					});
					if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
					setAuth(await response.json());
					setAuthError(null);
				} catch (error) {
					setAuthError(error?.message ?? "unknown error");
				} finally {
					setAuthLoading(false);
				}
			}, []);
			(0, react.useEffect)(() => {
				loadAuth();
			}, [loadAuth]);
			const postAuth = (0, react.useCallback)(async () => {
				const response = await fetch(DOUBAO_AUTH_PATH, {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						...WRITE_HEADERS$1
					},
					body: JSON.stringify({ action: "login" })
				});
				const detail = await response.json().catch(() => ({ error: `HTTP ${String(response.status)}` }));
				if (!response.ok || detail.ok !== true) throw new Error(String(detail.error ?? `HTTP ${String(response.status)}`));
				setAuth(detail);
				return detail;
			}, []);
			/**
			* Start a fresh browser sign-in.
			*
			* The route holds this request open for the whole scan, so the button has to
			* survive a multi-minute wait — `authBusy` is what keeps the user from firing
			* three overlapping browser windows.
			*/
			const relogin = (0, react.useCallback)(async () => {
				setAuthError(null);
				setAuthBusy(true);
				try {
					const view = await postAuth();
					if (!view.signedIn) setAuthError(t("auth.loginFailed", { reason: view.detail ?? "unknown error" }));
					else {
						setAccountsRevision((value) => value + 1);
						onRefresh();
					}
				} catch (error) {
					setAuthError(t("auth.loginFailed", { reason: error?.message ?? "unknown error" }));
				} finally {
					setAuthBusy(false);
				}
			}, [
				postAuth,
				onRefresh,
				t
			]);
			const state = classifyQuotaView(quota, {
				loading: quotaLoading && quota === void 0,
				auth,
				routeError: quotaFetchError
			});
			const stateText = t(`account.${state}`);
			const stateTone = state === "ok" || state === "loading" ? "" : state === "exhausted" || state === "network" ? " dbq-bad" : " dbq-warn";
			const quotaFailure = quotaFetchError ?? quota?.error ?? null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "dbq-card",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-head",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dbq-title",
							children: t("card.title")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dbq-sub",
							children: t("card.subtitle")
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-section",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dbq-section-title",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("quota.plan") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dbq-count",
									children: quota?.plan ?? "—"
								})]
							}),
							quota?.available !== null && quota?.available !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dbq-row",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "dbq-row-head",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "dbq-label",
										children: t("quota.available")
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "dbq-figure",
										children: quota.available.toLocaleString("en-US")
									})]
								})
							}),
							quotaFailure !== null && quotaFailure !== "" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dbq-note dbq-error",
								children: t("quota.fetchFailed", { reason: quotaFailure })
							}),
							(quota?.windows.incentive ?? []).map((window, index) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(QuotaBar, {
								label: window.label ?? t("quota.incentive"),
								usedPercent: window.usedPercent,
								resetsInMs: window.resetsInMs,
								resetsAt: window.resetsAt,
								usedAmount: window.usedAmount,
								totalAmount: window.totalAmount,
								instantKind: "expire",
								t,
								now
							}, `incentive-${index}`)),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(QuotaBar, {
								label: t("quota.monthly"),
								usedPercent: quota?.windows.monthly?.usedPercent,
								resetsInMs: quota?.windows.monthly?.resetsInMs,
								resetsAt: quota?.windows.monthly?.resetsAt,
								startsOnUse: quota?.windows.monthly?.startsOnUse,
								usedAmount: quota?.windows.monthly?.usedAmount,
								totalAmount: quota?.windows.monthly?.totalAmount,
								t,
								now
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dbq-actions",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "dbq-btn",
									onClick: () => void onRefresh(),
									disabled: busy,
									children: busy ? t("quota.refreshing") : t("quota.refresh")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dbq-note",
									children: t("quota.autoNote")
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-section",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dbq-section-title",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("stats.title") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dbq-count",
									children: stats === void 0 ? "—" : t("stats.sessionsActive", { count: stats.activeConversations })
								})]
							}),
							stats === void 0 || stats.totals.requests === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dbq-note",
								children: stats === void 0 ? t("stats.loadFailed") : t("stats.empty")
							}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: "dbq-row",
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "dbq-row-head",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "dbq-label",
											children: t("stats.requestsLabel")
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "dbq-figure",
											children: t("stats.requestsValue", {
												succeeded: stats.totals.succeeded,
												continuations: stats.totals.continuations,
												failed: stats.totals.failed
											})
										})]
									})
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "dbq-row",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "dbq-row-head",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "dbq-label",
											children: t("stats.totalTokensLabel")
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "dbq-figure",
											children: t("stats.totalTokensValue", {
												total: formatCompactTokens(stats.totals.totalTokens),
												input: formatCompactTokens(stats.totals.promptTokens),
												output: formatCompactTokens(stats.totals.completionTokens)
											})
										})]
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "dbq-row-foot",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "dbq-meta",
											children: t("stats.tokenBreakdown", {
												uncached: formatCompactTokens(stats.totals.uncachedInputTokens),
												cached: formatCompactTokens(stats.totals.cachedInputTokens),
												reasoning: formatCompactTokens(stats.totals.reasoningTokens)
											})
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "dbq-figure-sub",
											children: t("stats.cacheHitRate", { rate: formatRatePercent(stats.totals.cacheHitRate) })
										})]
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: "dbq-row",
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "dbq-row-head",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "dbq-label",
											children: t("stats.latencyLabel")
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "dbq-figure",
											children: t("stats.latencyValue", {
												ttft: formatLatencyMs(stats.totals.avgTtftMs),
												tps: stats.totals.avgTps === null ? "--" : String(stats.totals.avgTps)
											})
										})]
									})
								}),
								stats.lastTurn?.upstreamContextWindow != null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: "dbq-row",
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "dbq-row-head",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "dbq-label",
											children: t("stats.upstreamWindowLabel")
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "dbq-meta",
											children: t("stats.upstreamWindowValue", {
												used: formatCompactTokens(stats.lastTurn.upstreamContextWindow.totalUsed),
												window: formatCompactTokens(stats.lastTurn.upstreamContextWindow.totalWindowSize),
												system: formatCompactTokens(stats.lastTurn.upstreamContextWindow.systemPrompt),
												messages: formatCompactTokens(stats.lastTurn.upstreamContextWindow.messages),
												tools: formatCompactTokens(stats.lastTurn.upstreamContextWindow.tools)
											})
										})]
									})
								})
							] }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dbq-actions",
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dbq-btn",
										onClick: () => void onRefreshStats(),
										disabled: statsBusy,
										children: statsBusy ? t("stats.refreshing") : t("stats.refresh")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dbq-btn",
										onClick: () => void onResetStats(),
										disabled: statsBusy || (stats?.totals.requests ?? 0) === 0,
										children: t("stats.reset")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "dbq-note",
										children: t("stats.note")
									})
								]
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-section",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dbq-section-title",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("account.title") })
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dbq-state",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: `dbq-dot${stateTone}` }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dbq-state-text",
									children: stateText
								})]
							}),
							quota?.profile !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dbq-profile",
								children: [
									t("account.profile"),
									": ",
									quota.profile
								]
							}),
							quota === void 0 && quotaFetchError !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dbq-profile",
								children: quotaFetchError
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-section",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dbq-section-title",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("auth.title") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dbq-count",
									children: auth === void 0 ? "—" : auth.signedIn ? t("auth.signedIn") : t("auth.signedOut")
								})]
							}),
							auth?.signedIn === true && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dbq-note",
								children: auth.expiresAt === null ? t("auth.expiryUnknown") : t("auth.expires", { days: auth.daysLeft ?? 0 })
							}),
							auth?.signedIn === false && auth.detail !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dbq-note dbq-warn",
								children: auth.detail
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dbq-actions",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "dbq-btn dbq-primary",
									onClick: () => void relogin(),
									disabled: !canWrite || authBusy || authLoading,
									children: authBusy ? t("auth.relogining") : t("auth.relogin")
								})
							}),
							authError !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "dbq-error",
								children: authError
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(DoubaoAccountsSection, {
						t,
						canWrite,
						revision: accountsRevision,
						onChanged: () => {
							onRefresh();
						}
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-section",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dbq-section-title",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("models.title") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dbq-count",
									children: t("models.enabledCount", { count: enabledCount })
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dbq-note",
								children: t("models.routingNote")
							}),
							!canWrite && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dbq-note",
								children: t("models.readOnly")
							}),
							catalog === void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dbq-note",
								children: t("models.loadFailed")
							}),
							catalog?.ok === true && models.length === 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dbq-note",
								children: t("models.empty")
							}),
							models.some((model) => model.rate !== null) && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dbq-note",
								children: t("models.rateNote")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dbq-models",
								children: models.map((model) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "dbq-model",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										type: "checkbox",
										checked: draft?.has(model.id) ?? false,
										disabled: !canWrite || draft === void 0,
										onChange: () => toggle(model.id)
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: "dbq-model-main",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
											className: "dbq-model-name",
											children: [
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: model.name }),
												model.badge !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: "dbq-badge",
													children: model.badge
												}),
												model.rate !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: model.rate.kind === "promo" ? "dbq-rate dbq-rate-promo" : "dbq-rate",
													children: model.rate.text
												})
											]
										}), model.reasoningLevels.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "dbq-levels",
											children: model.reasoningLevels.map((level) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: level.verified ? "dbq-level" : "dbq-level dbq-level-unverified",
												title: level.verified ? t("models.levelVerified") : t("models.levelUnverified"),
												children: level.name
											}, level.id))
										})]
									})]
								}, model.id))
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dbq-actions",
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dbq-btn",
										onClick: () => void loadCatalog(),
										disabled: catalogBusy,
										children: catalogBusy ? t("models.refreshing") : t("models.refresh")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dbq-btn",
										onClick: selectAll,
										disabled: !canWrite,
										children: t("models.selectAll")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dbq-btn",
										onClick: selectNone,
										disabled: !canWrite,
										children: t("models.selectNone")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: `dbq-btn dbq-primary${dirty ? " dbq-dirty" : ""}`,
										onClick: () => void onSave(),
										disabled: !canWrite || !dirty || busy,
										children: busy ? t("models.saving") : t("models.save")
									}),
									dirty && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "dbq-dirty-flag",
										children: t("models.dirty")
									}),
									!dirty && saved && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "dbq-saved",
										children: t("models.saved")
									}),
									saveError !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "dbq-error",
										children: saveError
									})
								]
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-section",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "dbq-section-title",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("checkin.title") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "dbq-count",
								children: checkin === void 0 ? "—" : t("checkin.streak", { days: checkin.continuousDays ?? 0 })
							})]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "dbq-row",
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "dbq-row-head",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "dbq-label",
										children: checkin?.outcome === "claimed" ? t("checkin.claimed", { amount: checkin.rewardAmount ?? 0 }) : checkin?.outcome === "already" ? t("checkin.already") : checkin?.outcome === "needs_login" ? t("checkin.needsLogin") : checkin?.outcome === "no_task" ? t("checkin.noTask") : "今日还未领取"
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dbq-btn",
										onClick: () => void onClaimCheckin(),
										disabled: !canWrite || checkinBusy || checkin?.checkedInToday === true,
										children: checkinBusy ? t("checkin.claiming") : t("checkin.claim")
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "dbq-model",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										type: "checkbox",
										checked: checkinAuto,
										disabled: !canWrite,
										onChange: (event) => void onToggleCheckinAuto(event.currentTarget.checked)
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "dbq-model-main",
										children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "dbq-model-name",
											children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("checkin.auto") })
										})
									})]
								}),
								checkin?.error !== null && checkin?.error !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dbq-note dbq-warn",
									children: checkin.error
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-section",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dbq-section-title",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("tools.title") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dbq-count",
									children: toolsOn ? t("tools.enabled") : t("tools.disabled")
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dbq-note",
								children: t("tools.note")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dbq-model",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: toolsOn,
									disabled: !canWrite,
									onChange: (event) => void onToggleTools(event.currentTarget.checked)
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dbq-model-main",
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "dbq-model-name",
										children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("tools.toggle") })
									})
								})]
							}),
							toolsOn && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dbq-note dbq-warn",
								children: t("tools.warning")
							}),
							toolsError !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "dbq-error",
								children: toolsError
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(DoubaoImagegenSection, { t })
				]
			});
		}
		// src/client/DoubaoRateControls.tsx
		/**
		* Composer model-selector multiplier controls for Doubao models.
		*
		* Contributes to two DSH composer slots:
		*  - `conversation.input.model.label`: adds each model's billing multiplier /
		*    promo pill inside the model picker rows (`option` and `menu` placements)
		*    while preserving host badge/name rendering for all non-Doubao providers.
		*  - `conversation.input.right`: renders an interactive multiplier pill right
		*    beside the model selector trigger when a Doubao model is active, opening
		*    a portal popover with the full model multiplier table and refresh action.
		*/
		const STYLE_ELEMENT_ID = "dsh-workbuddy-suite-doubao-styles";
		/** Ensure plugin CSS is present in `<head>` even before Settings is opened. */
		function ensureDoubaoStyles() {
			if (typeof document === "undefined" || !document.head) return;
			let existing = document.getElementById(STYLE_ELEMENT_ID);
			if (existing === null) {
				existing = document.createElement("style");
				existing.id = STYLE_ELEMENT_ID;
				document.head.appendChild(existing);
			}
			if (existing.textContent !== "\n.dbq-card { display: flex; flex-direction: column; gap: 16px; padding: 16px 18px;\n  border: 1px solid #262b33; border-radius: 14px; color: #e8eaed;\n  background:\n    radial-gradient(120% 150% at 0% 0%, rgba(74, 158, 255, .12), transparent 58%),\n    linear-gradient(180deg, #191c22 0%, #14161b 100%);\n  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .04), 0 12px 30px -14px rgba(0, 0, 0, .8);\n  font-size: 13px; line-height: 1.55; font-variant-numeric: tabular-nums; }\n\n.dbq-head { display: flex; align-items: baseline; justify-content: space-between;\n  gap: 12px; padding-bottom: 2px; }\n.dbq-title { font-weight: 600; font-size: 15px; letter-spacing: .01em; }\n.dbq-sub { color: #9aa0a6; font-size: 12px; }\n\n.dbq-section { display: flex; flex-direction: column; gap: 10px; }\n/* Hairline instead of a box per section: five bordered boxes read as a form,\n   one card with dividers reads as a panel. */\n.dbq-section + .dbq-section { padding-top: 16px; border-top: 1px solid #21252c; }\n.dbq-section-title { font-weight: 600; font-size: 12px; letter-spacing: .05em;\n  color: #b6bdc7; display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n/* Counts and the plan name double as a pill, so they stop competing with the\n   section label for the same visual weight. */\n.dbq-count { color: #a8bdd4; font-size: 11px; font-weight: 500; letter-spacing: 0;\n  background: #1e242c; border: 1px solid #2b323c; border-radius: 999px; padding: 1px 8px; }\n.dbq-note { color: #9aa0a6; font-size: 12px; }\n\n/* One raised panel per window: the row is the unit of the quota area, so it\n   carries the surface instead of sitting bare on the card. */\n.dbq-row { display: flex; flex-direction: column; gap: 8px; padding: 10px 12px;\n  background: #13161b; border: 1px solid #20242b; border-radius: 10px;\n  transition: border-color .15s ease, background .15s ease; }\n.dbq-row:hover { border-color: #2c333d; background: #151920; }\n.dbq-row-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }\n.dbq-label { font-weight: 500; font-size: 12.5px; color: #dfe3e8; }\n/* The loud element of the row: what is left, at a size the eye lands on first. */\n.dbq-figure { font-size: 14px; font-weight: 600; color: #eef2f7; white-space: nowrap; }\n.dbq-figure-sub { color: #9aa0a6; font-size: 12px; font-weight: 400; }\n.dbq-row-foot { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }\n.dbq-meta { color: #9aa0a6; font-size: 11.5px; white-space: nowrap; }\n.dbq-bar { height: 8px; border-radius: 999px; background: #1c2027; overflow: hidden;\n  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .03); }\n.dbq-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #3b82f6, #60a5fa);\n  box-shadow: 0 0 10px rgba(74, 158, 255, .4);\n  transition: width .5s cubic-bezier(.22, .61, .36, 1), background .2s ease; }\n.dbq-fill.dbq-warn { background: linear-gradient(90deg, #d97706, #fbbf24);\n  box-shadow: 0 0 10px rgba(245, 166, 35, .38); }\n.dbq-fill.dbq-full { background: linear-gradient(90deg, #dc2626, #ef4444);\n  box-shadow: 0 0 10px rgba(229, 83, 75, .42); }\n\n.dbq-state { display: flex; align-items: center; gap: 8px; }\n.dbq-dot { width: 8px; height: 8px; border-radius: 999px; flex: none; background: #4a9eff;\n  box-shadow: 0 0 0 3px rgba(74, 158, 255, .18); }\n.dbq-dot.dbq-warn { background: #f5a623; box-shadow: 0 0 0 3px rgba(245, 166, 35, .18); }\n.dbq-dot.dbq-bad { background: #e5534b; box-shadow: 0 0 0 3px rgba(229, 83, 75, .2); }\n.dbq-state-text { color: #e8eaed; }\n.dbq-profile { color: #8b929b; font-size: 11.5px; word-break: break-all; }\n\n.dbq-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }\n.dbq-btn { appearance: none; border: 1px solid #333a44; background: #20242b; color: #e8eaed;\n  border-radius: 8px; padding: 6px 11px; font-size: 12px; font-weight: 500; cursor: pointer;\n  transition: background .15s ease, border-color .15s ease, transform .06s ease; }\n.dbq-btn:hover:not(:disabled) { background: #272d36; border-color: #3f4956; }\n.dbq-btn:active:not(:disabled) { transform: translateY(1px); }\n.dbq-btn:focus-visible { outline: 2px solid #60a5fa; outline-offset: 2px; }\n.dbq-btn:disabled { opacity: .45; cursor: not-allowed; }\n.dbq-btn.dbq-primary { border-color: #3b82f6; background: #2563eb; color: #fff; }\n.dbq-btn.dbq-primary:hover:not(:disabled) { background: #2f6ff0; border-color: #60a5fa; }\n.dbq-btn.dbq-dirty { border-color: #f5a623; background: #3a2c15; color: #ffd79a; }\n.dbq-dirty-flag { color: #f5a623; font-size: 12px; }\n\n.dbq-models { display: flex; flex-direction: column; gap: 6px; }\n.dbq-model { display: flex; align-items: flex-start; gap: 9px; padding: 7px 10px; cursor: pointer;\n  border: 1px solid #20242b; border-radius: 8px; background: #13161b;\n  transition: background .15s ease, border-color .15s ease; }\n.dbq-model:hover { background: #161a20; border-color: #2b323c; }\n.dbq-model input[type=checkbox] { margin: 2px 0 0; flex: none; accent-color: #4a9eff; }\n.dbq-model-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; }\n.dbq-model-name { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }\n.dbq-badge { font-size: 11px; color: #9fb2c8; background: #1e242c; border: 1px solid #2f3641;\n  border-radius: 999px; padding: 0 7px; }\n/* The multiplier the client menu prints next to a model. Monospace-ish and\n   narrow so a column of them lines up; a campaign tag is outlined instead of\n   filled so a temporary promo cannot read as the standing price. */\n.dbq-rate { font-size: 11px; color: #ffcf7a; background: #2a2418; border: 1px solid #4a3c22;\n  border-radius: 999px; padding: 0 7px; font-variant-numeric: tabular-nums; }\n.dbq-rate-promo { color: #ffb4a8; background: transparent; border-style: dashed; }\n/* The thinking ladder a model offers. A level the client declares but no real\n   request has exercised yet is dimmed and dotted, never silently dropped. */\n.dbq-levels { display: inline-flex; gap: 4px; flex-wrap: wrap; }\n.dbq-level { font-size: 11px; color: #8fa6bd; border: 1px solid #2f3641; border-radius: 6px;\n  padding: 0 5px; }\n.dbq-level-unverified { color: #7b8a99; border-style: dotted; }\n.dbq-model-desc { color: #9aa0a6; font-size: 11px; }\n.dbq-saved { color: #7fd18a; font-size: 12px; }\n.dbq-error { color: #ff9d99; font-size: 12px; }\n\n@media (prefers-reduced-motion: reduce) {\n  .dbq-fill, .dbq-btn, .dbq-row, .dbq-model, .dbq-rate-trigger { transition: none; }\n}\n\n/* ---- dialog composer model-selector & toolbar multiplier control ---- */\n.dbq-host-badged {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  max-width: 100%;\n  vertical-align: baseline;\n  white-space: nowrap;\n}\n.dbq-host-badged-text {\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n.dbq-host-badge {\n  flex: none;\n  display: inline-flex;\n  align-items: center;\n  border-radius: 999px;\n  padding: 1px 8px;\n  font-size: 11px;\n  line-height: 17px;\n  font-weight: 500;\n  white-space: nowrap;\n}\n.dbq-host-badge[data-tone=\"outline\"] {\n  border: 0.5px solid var(--dsw-alias-border-l4, #3a404a);\n  color: var(--dsw-alias-label-tertiary, #9aa0a6);\n}\n.dbq-host-badge[data-tone=\"solid\"] {\n  background: var(--dsw-alias-label-primary, #e6e8eb);\n  color: var(--dsw-alias-bg-layer-3, #181a1f);\n}\n.dbq-host-badge[data-tone=\"neutral\"] {\n  background: var(--dsw-alias-bg-module-platform, rgba(128, 128, 128, 0.14));\n  color: var(--dsw-alias-label-secondary, #9aa0a6);\n}\n.dbq-host-badge[data-tone=\"quiet\"] {\n  color: var(--dsw-alias-label-tertiary, #9aa0a6);\n}\n.dbq-host-badge[data-tone=\"success\"] {\n  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #3fb950) 10%, transparent);\n  color: var(--dsw-alias-state-success-primary, #3fb950);\n}\n.dbq-host-badge[data-tone=\"info\"] {\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4a9eff) 10%, transparent);\n  color: var(--dsw-alias-state-business-primary, #4a9eff);\n}\n.dbq-host-badge[data-tone=\"warning\"] {\n  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d29922) 12%, transparent);\n  color: var(--dsw-alias-state-warn-primary, #d29922);\n}\n.dbq-host-badge[data-tone=\"danger\"] {\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f85149) 10%, transparent);\n  color: var(--dsw-alias-state-error-primary, #f85149);\n}\n\n.dbq-picker-label {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n  max-width: 100%;\n  vertical-align: middle;\n}\n.dbq-picker-name {\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.dbq-picker-rate {\n  flex: none;\n  display: inline-flex;\n  align-items: center;\n  border-radius: 999px;\n  padding: 0 6px;\n  font-size: 11px;\n  line-height: 16px;\n  font-weight: 500;\n  font-variant-numeric: tabular-nums;\n  white-space: nowrap;\n  color: var(--dsw-alias-state-warn-primary, #e0a838);\n  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #e0a838) 12%, transparent);\n  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #e0a838) 32%, transparent);\n}\n.dbq-picker-rate-promo {\n  color: var(--dsw-alias-state-error-primary, #ff7b72);\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #ff7b72) 10%, transparent);\n  border-style: dashed;\n  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #ff7b72) 45%, transparent);\n}\n\n.dbq-rate-control {\n  position: relative;\n  display: inline-flex;\n  align-items: center;\n  flex: none;\n}\n.dbq-rate-trigger {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  height: 28px;\n  padding: 0 8px;\n  border-radius: var(--dsw-radius-sm, 6px);\n  border: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, 0.25));\n  background: transparent;\n  color: var(--dsw-alias-label-secondary, #9aa0a6);\n  font-size: 12px;\n  line-height: 18px;\n  font-variant-numeric: tabular-nums;\n  white-space: nowrap;\n  cursor: pointer;\n  outline: none;\n  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;\n}\n@media (hover: hover) {\n  .dbq-rate-trigger:hover {\n    background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.12));\n    color: var(--dsw-alias-label-primary, #e6e8eb);\n  }\n}\n.dbq-rate-trigger-open {\n  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.14));\n  color: var(--dsw-alias-label-primary, #e6e8eb);\n}\n.dbq-rate-trigger-promo {\n  color: var(--dsw-alias-state-error-primary, #ff7b72);\n  border-style: dashed;\n  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #ff7b72) 45%, transparent);\n}\n.dbq-rate-trigger-caret {\n  font-size: 10px;\n  opacity: 0.75;\n}\n\n.dbq-rate-popover {\n  position: fixed;\n  z-index: 9999;\n  width: min(340px, calc(100vw - 24px));\n  max-height: min(380px, calc(100vh - 96px));\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding: 12px;\n  border-radius: var(--dsw-radius-md, 10px);\n  background: var(--dsw-alias-bg-layer-3, #1e2127);\n  color: var(--dsw-alias-label-primary, #e6e8eb);\n  border: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, 0.3));\n  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.28);\n  font-size: 12px;\n}\n.dbq-rate-popover-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n}\n.dbq-rate-popover-title {\n  font-weight: 600;\n  font-size: 13px;\n}\n.dbq-rate-popover-refresh {\n  padding: 2px 8px;\n  border-radius: var(--dsw-radius-sm, 6px);\n  border: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, 0.3));\n  background: transparent;\n  color: var(--dsw-alias-label-secondary, #9aa0a6);\n  font-size: 11px;\n  cursor: pointer;\n}\n.dbq-rate-popover-refresh:hover:not(:disabled) {\n  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.14));\n  color: var(--dsw-alias-label-primary, #e6e8eb);\n}\n.dbq-rate-popover-search {\n  width: 100%;\n  box-sizing: border-box;\n  margin-bottom: 6px;\n  padding: 5px 8px;\n  font-size: 12px;\n  color: inherit;\n  background: var(--dsw-alias-bg-l2, rgba(128, 128, 128, 0.12));\n  border: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, 0.24));\n  border-radius: 6px;\n  outline: none;\n}\n.dbq-rate-popover-search:focus {\n  border-color: var(--dsw-alias-border-l3, rgba(128, 128, 128, 0.5));\n}\n.dbq-rate-popover-list {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  overflow-y: auto;\n  max-height: 250px;\n}\n.dbq-rate-popover-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  padding: 5px 8px;\n  border-radius: var(--dsw-radius-sm, 6px);\n}\n.dbq-rate-popover-row-active {\n  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.16));\n}\n.dbq-rate-popover-model {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n}\n.dbq-rate-popover-name {\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.dbq-rate-current-tag {\n  flex: none;\n  font-size: 10px;\n  padding: 0 5px;\n  border-radius: 999px;\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4a9eff) 14%, transparent);\n  color: var(--dsw-alias-state-business-primary, #4a9eff);\n}\n.dbq-rate-popover-missing,\n.dbq-rate-popover-empty {\n  color: var(--dsw-alias-label-tertiary, #9aa0a6);\n}\n.dbq-rate-popover-note {\n  font-size: 11px;\n  line-height: 1.4;\n  color: var(--dsw-alias-label-tertiary, #9aa0a6);\n  border-top: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, 0.2));\n  padding-top: 6px;\n}\n\n/* ---- accounts & activity ---- */\n.dbq-account-list { display: flex; flex-direction: column; gap: 8px; margin: 8px 0; }\n.dbq-account-row {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) auto;\n  gap: 6px 10px;\n  padding: 8px;\n  border: 1px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, .2));\n  border-radius: var(--dsw-radius-sm, 6px);\n}\n.dbq-account-row-active {\n  border-color: var(--dsw-alias-state-business-primary, #4a9eff);\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4a9eff) 6%, transparent);\n}\n.dbq-account-main { min-width: 0; display: flex; flex-direction: column; gap: 4px; }\n.dbq-account-name { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; }\n.dbq-account-label { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.dbq-account-nick { font-size: 11px; color: var(--dsw-alias-label-tertiary, #9aa0a6); }\n.dbq-account-meta { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12px; color: var(--dsw-alias-label-secondary, #b6bec8); }\n.dbq-account-actions { display: flex; align-items: flex-start; gap: 4px; flex-wrap: wrap; justify-content: flex-end; }\n.dbq-account-pool { grid-column: 1 / -1; display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--dsw-alias-label-secondary, #b6bec8); }\n.dbq-account-auto { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; }\n.dbq-account-toolbar { flex-wrap: wrap; }\n.dbq-account-rename { width: 150px; }\n.dbq-input {\n  padding: 3px 6px;\n  border-radius: var(--dsw-radius-sm, 6px);\n  border: 1px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, .3));\n  background: var(--dsw-alias-bg-l1, transparent);\n  color: inherit;\n  font: inherit;\n}\n.dbq-file-input { display: none; }\n.dbq-btn-small { padding: 2px 8px; font-size: 12px; }\n.dbq-badge-warn { color: #f5a623; border-color: rgba(245, 166, 35, .35); }\n.dbq-dot-ok { background: #3fb950; box-shadow: 0 0 0 3px rgba(63, 185, 80, .16); }\n.dbq-dot-bad { background: #e5534b; box-shadow: 0 0 0 3px rgba(229, 83, 75, .2); }\n.dbq-dot-warn { background: #f5a623; box-shadow: 0 0 0 3px rgba(245, 166, 35, .18); }\n.dbq-activity-toolbar { flex-wrap: wrap; }\n.dbq-activity-list { display: flex; flex-direction: column; gap: 2px; margin: 8px 0; max-height: 320px; overflow: auto; }\n.dbq-activity-row {\n  display: grid;\n  grid-template-columns: 8px 44px minmax(0, 1fr) auto;\n  align-items: start;\n  gap: 8px;\n  padding: 6px 2px;\n  border-bottom: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, .16));\n}\n.dbq-activity-time { font-size: 11px; color: var(--dsw-alias-label-tertiary, #9aa0a6); font-variant-numeric: tabular-nums; }\n.dbq-activity-body { min-width: 0; display: flex; flex-direction: column; gap: 2px; }\n.dbq-activity-title { display: flex; align-items: center; gap: 6px; font-size: 13px; }\n.dbq-activity-detail { font-size: 12px; color: var(--dsw-alias-label-secondary, #b6bec8); overflow-wrap: anywhere; }\n.dbq-activity-suggestion { font-size: 11px; color: #f5a623; overflow-wrap: anywhere; }\n.dbq-activity-account { font-size: 11px; color: var(--dsw-alias-label-tertiary, #9aa0a6); max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n\n/* ---- composer credits chip ---- */\n.dbq-account-chip-wrap { position: relative; display: inline-flex; align-items: center; flex: none; }\n.dbq-account-chip {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  height: 24px;\n  padding: 0 8px;\n  border-radius: 999px;\n  border: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, .3));\n  background: transparent;\n  color: var(--dsw-alias-label-secondary, #b6bec8);\n  font: inherit;\n  font-size: 12px;\n  cursor: pointer;\n  white-space: nowrap;\n}\n.dbq-account-chip:hover,\n.dbq-account-chip-open {\n  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, .16));\n  color: var(--dsw-alias-label-primary, #e6e8eb);\n}\n.dbq-account-popover {\n  position: fixed;\n  z-index: 9999;\n  width: min(300px, calc(100vw - 24px));\n  max-height: min(360px, calc(100vh - 96px));\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding: 12px;\n  border-radius: var(--dsw-radius-md, 10px);\n  background: var(--dsw-alias-bg-layer-3, #1e2127);\n  color: var(--dsw-alias-label-primary, #e6e8eb);\n  border: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, .3));\n  box-shadow: 0 8px 28px rgba(0, 0, 0, .28);\n  font-size: 12px;\n  overflow: auto;\n}\n.dbq-account-popover-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-weight: 600; }\n.dbq-account-popover-total { display: flex; align-items: center; gap: 6px; font-size: 13px; }\n.dbq-account-popover-list { display: flex; flex-direction: column; gap: 2px; }\n.dbq-account-popover-row {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) auto auto;\n  align-items: center;\n  gap: 6px;\n  padding: 5px 4px;\n  border-bottom: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, .16));\n}\n.dbq-account-popover-name { display: inline-flex; align-items: center; gap: 5px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.dbq-account-popover-value { font-variant-numeric: tabular-nums; color: var(--dsw-alias-label-secondary, #b6bec8); }\n") existing.textContent = DOUBAO_CARD_CSS;
		}
		function RatePill({ rate, tooltip }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: rate.kind === "promo" ? "dbq-picker-rate dbq-picker-rate-promo" : "dbq-picker-rate",
				...tooltip !== void 0 ? { title: tooltip } : {},
				children: rate.text
			});
		}
		function HostBadge({ badge, resolveText }) {
			const label = resolveClientText(badge.text, resolveText);
			if (label === "") return null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: "dbq-host-badge",
				"data-tone": badge.tone ?? "neutral",
				children: label
			});
		}
		/**
		* Custom model label rendered inside DSH's `conversation.input.model.label`.
		*
		* Non-Doubao providers keep the exact host badge+name presentation so
		* replacing the single slot never alters other providers' appearance.
		*/
		function DoubaoModelOptionLabel({ provider, model, placement, sessionId, t, resolveText }) {
			const isDoubao = isDoubaoProviderId(provider.id);
			const catalog = useDoubaoCatalog();
			(0, react.useEffect)(() => {
				ensureDoubaoStyles();
			}, []);
			(0, react.useEffect)(() => {
				if (placement === "trigger") recordObservedTriggerModel(sessionId, {
					provider: provider.id,
					model: model.id
				});
			}, [
				placement,
				sessionId,
				provider.id,
				model.id
			]);
			if (!isDoubao) {
				if (model.badge === void 0) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(react_jsx_runtime.Fragment, { children: model.name });
				return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
					className: "dbq-host-badged",
					children: [
						placement === "trigger" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(HostBadge, {
							badge: model.badge,
							resolveText
						}), " "] }) : null,
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dbq-host-badged-text",
							children: model.name
						}),
						placement === "trigger" ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [" ", /* @__PURE__ */ (0, react_jsx_runtime.jsx)(HostBadge, {
							badge: model.badge,
							resolveText
						})] })
					]
				});
			}
			if (placement === "trigger") return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: "dbq-picker-label",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: "dbq-picker-name",
					children: model.name
				})
			});
			const rate = findCatalogModelEntry(catalog, model.id)?.rate ?? null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				className: "dbq-picker-label",
				"data-placement": placement,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "dbq-picker-name",
						children: model.name
					}),
					model.badge !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(HostBadge, {
						badge: model.badge,
						resolveText
					}),
					rate !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(RatePill, {
						rate,
						tooltip: t("picker.rateTooltip")
					})
				]
			});
		}
		function computePopoverCoords(anchor) {
			if (anchor === null || typeof window === "undefined") return {
				bottom: 64,
				right: 16
			};
			const rect = anchor.getBoundingClientRect();
			const right = Math.max(12, Math.round(window.innerWidth - rect.right));
			return {
				bottom: Math.max(12, Math.round(window.innerHeight - rect.top + 8)),
				right
			};
		}
		/**
		* Interactive multiplier control placed in `conversation.input.right`
		* directly adjacent to the dialog model selector button.
		*/
		function DoubaoComposerRateControl({ sessionId, useProjection, t }) {
			const projected = useProjection?.("modelSelection");
			const observed = useObservedTriggerModel(sessionId);
			const selection = projected?.next ?? projected?.lastUsed ?? observed;
			const isDoubao = isDoubaoProviderId(selection?.provider);
			const catalog = useDoubaoCatalog();
			const [open, setOpen] = (0, react.useState)(false);
			const [refreshing, setRefreshing] = (0, react.useState)(false);
			/** Filter for the model table: 19+ live entries made scrolling the only way to find one. */
			const [query, setQuery] = (0, react.useState)("");
			const [coords, setCoords] = (0, react.useState)({
				bottom: 64,
				right: 16
			});
			const rootRef = (0, react.useRef)(null);
			const panelRef = (0, react.useRef)(null);
			(0, react.useEffect)(() => {
				ensureDoubaoStyles();
			}, []);
			(0, react.useLayoutEffect)(() => {
				if (!open) return;
				setCoords(computePopoverCoords(rootRef.current));
				const reposition = () => setCoords(computePopoverCoords(rootRef.current));
				window.addEventListener("resize", reposition);
				return () => window.removeEventListener("resize", reposition);
			}, [open]);
			(0, react.useEffect)(() => {
				if (!open) return;
				const onPointerDown = (event) => {
					const target = event.target;
					if (target === null) return;
					if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return;
					setOpen(false);
				};
				const onKeyDown = (event) => {
					if (event.key === "Escape") setOpen(false);
				};
				document.addEventListener("pointerdown", onPointerDown, true);
				document.addEventListener("keydown", onKeyDown);
				return () => {
					document.removeEventListener("pointerdown", onPointerDown, true);
					document.removeEventListener("keydown", onKeyDown);
				};
			}, [open]);
			if (!isDoubao) return null;
			const activeModelId = selection?.model;
			const activeEntry = findCatalogModelEntry(catalog, activeModelId);
			const activeRate = activeEntry?.rate ?? null;
			const pillText = activeRate !== null ? t("picker.controlLabel", { rate: activeRate.text }) : t("picker.controlUnknown");
			const ariaLabel = t("picker.controlAria", { rate: activeRate?.text ?? t("picker.rateUnavailable") });
			const models = catalog?.ok === true ? catalog.models : [];
			const needle = query.trim().toLowerCase();
			const visibleModels = needle === "" ? models : models.filter((entry) => entry.name.toLowerCase().includes(needle) || entry.id.toLowerCase().includes(needle));
			const onRefresh = async () => {
				setRefreshing(true);
				try {
					await reloadDoubaoCatalog();
				} finally {
					setRefreshing(false);
				}
			};
			const popover = open ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				ref: panelRef,
				className: "dbq-rate-popover",
				role: "dialog",
				"aria-label": t("picker.popoverTitle"),
				style: {
					bottom: `${coords.bottom}px`,
					right: `${coords.right}px`
				},
				onMouseDown: (event) => {
					if (event.target instanceof Element && event.target.closest("button") !== null) event.preventDefault();
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-rate-popover-head",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dbq-rate-popover-title",
							children: t("picker.popoverTitle")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "dbq-rate-popover-refresh",
							onClick: () => void onRefresh(),
							disabled: refreshing,
							children: refreshing ? t("picker.refreshing") : t("picker.refresh")
						})]
					}),
					models.length >= 8 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
						type: "search",
						className: "dbq-rate-popover-search",
						value: query,
						placeholder: t("picker.search"),
						"aria-label": t("picker.search"),
						onChange: (event) => setQuery(event.target.value)
					}),
					models.length === 0 || visibleModels.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-rate-popover-empty",
						children: t("picker.empty")
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-rate-popover-list",
						children: visibleModels.map((entry) => {
							const current = activeEntry?.id === entry.id || entry.id === activeModelId;
							return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: current ? "dbq-rate-popover-row dbq-rate-popover-row-active" : "dbq-rate-popover-row",
								"data-active": current ? "true" : void 0,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									className: "dbq-rate-popover-model",
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "dbq-rate-popover-name",
											children: entry.name
										}),
										entry.badge !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "dbq-badge",
											children: entry.badge
										}),
										current && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "dbq-rate-current-tag",
											children: t("picker.currentBadge")
										})
									]
								}), entry.rate !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(RatePill, { rate: entry.rate }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dbq-rate-popover-missing",
									children: t("picker.rateUnavailable")
								})]
							}, entry.id);
						})
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-rate-popover-note",
						children: t("models.rateNote")
					})
				]
			}) : null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				ref: rootRef,
				className: "dbq-rate-control",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(DoubaoComposerAccountChip, { t }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						className: `dbq-rate-trigger${activeRate?.kind === "promo" ? " dbq-rate-trigger-promo" : ""}${open ? " dbq-rate-trigger-open" : ""}`,
						"aria-expanded": open,
						"aria-haspopup": "dialog",
						"aria-label": ariaLabel,
						title: t("picker.rateTooltip"),
						onMouseDown: (event) => event.preventDefault(),
						onClick: () => setOpen((was) => !was),
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dbq-rate-trigger-text",
							children: pillText
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dbq-rate-trigger-caret",
							"aria-hidden": "true",
							children: "▾"
						})]
					}),
					popover !== null && (typeof document !== "undefined" && document.body ? (0, react_dom.createPortal)(popover, document.body) : popover)
				]
			});
		}
		const WRITE_HEADERS = { "x-dsh-doubao-write": "1" };
		/**
		* Credits pill in the composer, next to the model selector.
		*
		* Dock's equivalent is a balance chip that opens a small account panel. Ours
		* reads the same quota route the settings card uses, so the number cannot
		* disagree with the card, and a switch here performs the SAME registry write a
		* switch in the card does.
		*/
		function DoubaoComposerAccountChip({ t }) {
			const [quota, setQuota] = (0, react.useState)(void 0);
			const [accounts, setAccounts] = (0, react.useState)(void 0);
			const [open, setOpen] = (0, react.useState)(false);
			const [busy, setBusy] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(null);
			const [coords, setCoords] = (0, react.useState)({
				bottom: 64,
				right: 16
			});
			const chipRef = (0, react.useRef)(null);
			const panelRef = (0, react.useRef)(null);
			(0, react.useEffect)(() => {
				ensureDoubaoStyles();
			}, []);
			const quotaRequest = (0, react.useRef)(void 0);
			const loadQuota = async (replace = false) => {
				if (quotaRequest.current && !replace) return;
				quotaRequest.current?.abort();
				const controller = new AbortController();
				quotaRequest.current = controller;
				try {
					const response = await fetch(DOUBAO_QUOTA_PATH, { signal: controller.signal });
					if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
					const next = await response.json();
					if (controller.signal.aborted) return;
					setQuota(next);
					setError(null);
				} catch (cause) {
					if (!controller.signal.aborted) setError(cause.message);
				} finally {
					if (quotaRequest.current === controller) quotaRequest.current = void 0;
				}
			};
			const loadAccounts = async () => {
				try {
					const response = await fetch(DOUBAO_ACCOUNTS_PATH);
					if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
					setAccounts(await response.json());
				} catch (cause) {
					setError(cause.message);
				}
			};
			(0, react.useEffect)(() => {
				const poll = () => {
					if (typeof document === "undefined" || !document.hidden) loadQuota();
				};
				poll();
				const timer = setInterval(poll, 6e4);
				if (typeof document !== "undefined") document.addEventListener("visibilitychange", poll);
				return () => {
					clearInterval(timer);
					if (typeof document !== "undefined") document.removeEventListener("visibilitychange", poll);
					quotaRequest.current?.abort();
					quotaRequest.current = void 0;
				};
			}, []);
			(0, react.useLayoutEffect)(() => {
				if (!open) return;
				setCoords(computePopoverCoords(chipRef.current));
				const reposition = () => setCoords(computePopoverCoords(chipRef.current));
				window.addEventListener("resize", reposition);
				return () => window.removeEventListener("resize", reposition);
			}, [open]);
			(0, react.useEffect)(() => {
				if (!open) return;
				loadAccounts();
				const onPointerDown = (event) => {
					const target = event.target;
					if (target === null) return;
					if (chipRef.current?.contains(target) || panelRef.current?.contains(target)) return;
					setOpen(false);
				};
				const onKeyDown = (event) => {
					if (event.key === "Escape") setOpen(false);
				};
				document.addEventListener("pointerdown", onPointerDown, true);
				document.addEventListener("keydown", onKeyDown);
				return () => {
					document.removeEventListener("pointerdown", onPointerDown, true);
					document.removeEventListener("keydown", onKeyDown);
				};
			}, [open]);
			const value = quota?.available;
			const text = value === void 0 || value === null ? t("composer.accountUnknown") : t("composer.account", { value });
			const onSwitch = async (id) => {
				setBusy(true);
				setError(null);
				try {
					const response = await fetch(DOUBAO_ACCOUNTS_PATH, {
						method: "POST",
						headers: {
							...WRITE_HEADERS,
							"content-type": "application/json"
						},
						body: JSON.stringify({
							action: "activate",
							id
						})
					});
					if (!response.ok) {
						const body = await response.json().catch(() => ({}));
						throw new Error(typeof body.error === "string" ? body.error : `HTTP ${String(response.status)}`);
					}
					setAccounts(await response.json());
					await loadQuota(true);
				} catch (cause) {
					setError(cause.message);
				} finally {
					setBusy(false);
				}
			};
			const panel = open ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				ref: panelRef,
				className: "dbq-account-popover",
				role: "dialog",
				"aria-label": t("composer.title"),
				style: {
					bottom: `${coords.bottom}px`,
					right: `${coords.right}px`
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-account-popover-head",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("composer.title") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "dbq-btn dbq-btn-small",
							disabled: busy,
							onClick: () => {
								loadQuota();
								loadAccounts();
							},
							children: t("composer.refresh")
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dbq-account-popover-total",
						children: [quota?.plan != null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dbq-badge",
							children: quota.plan
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: value === void 0 || value === null ? t("composer.availableUnknown") : t("composer.available", { value }) })]
					}),
					error !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-note dbq-warn",
						children: error
					}),
					accounts === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-note",
						children: t("composer.loading")
					}) : accounts.accounts.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-note",
						children: t("composer.empty")
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-account-popover-list",
						children: accounts.accounts.map((account) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "dbq-account-popover-row",
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									className: "dbq-account-popover-name",
									children: [account.label, account.active && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "dbq-badge",
										children: t("composer.active")
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dbq-account-popover-value",
									children: account.quota === null || account.quota.available === null ? "—" : account.quota.available
								}),
								!account.active && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "dbq-btn dbq-btn-small",
									disabled: busy || !account.signedIn,
									onClick: () => {
										onSwitch(account.id);
									},
									children: t("composer.switch")
								})
							]
						}, account.id))
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dbq-note",
						children: t("composer.note")
					})
				]
			}) : null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				ref: chipRef,
				className: "dbq-account-chip-wrap",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
					type: "button",
					className: `dbq-account-chip${open ? " dbq-account-chip-open" : ""}`,
					"aria-expanded": open,
					"aria-haspopup": "dialog",
					"aria-label": t("composer.aria"),
					onMouseDown: (event) => event.preventDefault(),
					onClick: () => setOpen((was) => !was),
					children: text
				}), panel !== null && (typeof document !== "undefined" && document.body ? (0, react_dom.createPortal)(panel, document.body) : panel)]
			});
		}
		// src/client/locales.ts
		/**
		* Bilingual copy for the Doubao plugin card.
		*
		* Same key/value system the reference connector uses: one flat key map per
		* language, and a `t` bound at registration time. Keys are the contract —
		* `Translate` is typed against `zh`'s keys, so adding a key to `en` and not to
		* `zh` (or vice versa) is a type error rather than a runtime `undefined`.
		*
		* @module dsh-connect-doubao-plus/client-locales
		*/
		/** Chinese copy. The key set that defines the contract. */
		const zh = {
			"card.title": "豆包连接",
			"card.subtitle": "浏览器扫码登录一次，之后纯 HTTP 调用，不依赖豆包客户端。",
			"card.navLabel": "豆包",
			"quota.plan": "套餐",
			"quota.monthly": "月度额度",
			"quota.available": "可用额度",
			"quota.used": "已用 {percent}%",
			"quota.resetsIn": "{time} 后重置",
			"quota.refresh": "刷新额度",
			"quota.refreshing": "刷新中…",
			"quota.autoNote": "每 5 分钟自动刷新",
			"quota.updatedAt": "更新于 {time}",
			"quota.windowMissing": "本套餐不含此额度",
			"quota.resetUnknown": "重置时间未知",
			"quota.startsOnUse": "开始使用后计时",
			"quota.expiresIn": "{time} 后到期",
			"quota.incentive": "赠送额度",
			"checkin.title": "每日签到",
			"checkin.streak": "连签 {days} 天",
			"checkin.claim": "领取今日额度",
			"checkin.claiming": "领取中…",
			"checkin.claimed": "已领取 +{amount}",
			"checkin.already": "今日已领取",
			"checkin.needsLogin": "需要重新登录后才能签到",
			"checkin.noTask": "这个账号没有每日签到活动",
			"checkin.auto": "每天自动签到（北京时间）",
			"checkin.note": "签到奖励领进豆包账号的额度，不消耗对话额度。",
			"quota.usedAmounts": "已用 {used} / {total}",
			"quota.remainingAmount": "剩 {remaining} / {total}",
			"quota.remainingPercent": "剩 {percent}%",
			"quota.fetchFailed": "额度获取失败：{reason}",
			"account.title": "账号状态",
			"account.loading": "正在读取豆包额度…",
			"account.ok": "已登录",
			"account.signed_out": "未登录：请点下面的「重新登录」扫码一次",
			"account.unreadable": "登录信息读不出来：本机保存的会话无法解密，请重新登录一次",
			"account.session_dead": "登录态已失效：请点「重新登录」重新扫码",
			"account.risk_challenge": "触发了风控验证：请在弹出的登录窗口里手动完成滑块验证",
			"account.exhausted": "额度已用尽：等待窗口重置，或在豆包客户端查看「订阅与额度管理」",
			"account.network": "连接豆包失败：请检查网络后重试",
			"account.unknown": "状态未知",
			"account.profile": "配置目录",
			"models.title": "模型",
			"models.enabledCount": "已启用 {count} ↑",
			"models.routingNote": "清单、倍率、思考档位都直接读自豆包客户端菜单，豆包上新或调价会自动出现，不需要等插件更新。带「工作任务」徽章的条目走任务模式与会员付费额度，插件会自动完成本地指令应答。缓存的档位是蓝图，实线=已在真实请求中验证，虚线=仅菜单声明",
			"models.refresh": "刷新",
			"models.refreshing": "刷新中…",
			"models.save": "保存",
			"models.saving": "保存中…",
			"models.discard": "放弃更改",
			"models.selectAll": "全选",
			"models.selectNone": "全不选",
			"models.dirty": "有未保存的更改",
			"models.saved": "已保存",
			"models.saveFailed": "保存失败：{reason}",
			"models.tier": "档位",
			"models.tierFast": "快速",
			"models.tierThink": "思考",
			"models.tierExpert": "专家",
			"models.readOnly": "当前宿主未提供设置写入通道，勾选不会生效",
			"models.loadFailed": "模型目录读取失败",
			"models.empty": "没有可用的模型条目",
			"models.levelVerified": "已在真实请求中验证",
			"models.levelUnverified": "客户端菜单声明，尚未在真实请求中验证",
			"models.rateNote": "倍率来自豆包客户端菜单，仅作展示；本插件不参与计费，也无法核对实际扣费",
			"tools.title": "工作区工具调用",
			"tools.toggle": "让豆包驱动本地工具（读写文件、执行命令）",
			"tools.note": "豆包接口忽略 OpenAI tools；插件把本次 DSH 工具列表写进提示词，只接受列表内且参数符合常用 schema 的调用。实际读写仍由 DSH 在当前工作区按会话权限执行。默认开启。「工作任务」模型的本地通道暂不支持此方式，请用「对话」模式模型做文件操作。",
			"tools.warning": "开启后，当前 DSH 请求已声明且会话获准的工具可由豆包调用。先核对 DSH 当前工作区和工具权限；本插件不会绕过宿主授权。",
			"tools.enabled": "已开启",
			"tools.disabled": "已关闭",
			"auth.title": "登录方式",
			"auth.signedIn": "已登录",
			"auth.signedOut": "未登录",
			"auth.expires": "{days} 天后到期",
			"auth.expiryUnknown": "到期时间未知",
			"auth.relogin": "重新登录",
			"auth.relogining": "等待扫码…",
			"auth.loginFailed": "登录失败：{reason}",
			"picker.controlLabel": "倍率 {rate}",
			"picker.controlUnknown": "倍率 --",
			"picker.controlAria": "查看豆包模型倍率（当前 {rate}）",
			"picker.popoverTitle": "豆包模型倍率",
			"picker.refresh": "刷新",
			"picker.refreshing": "刷新中…",
			"picker.search": "搜索模型",
			"picker.currentBadge": "当前",
			"picker.rateTooltip": "豆包客户端菜单标示的计费倍率（仅供参考）",
			"picker.empty": "暂无模型倍率信息",
			"picker.rateUnavailable": "--",
			"composer.account": "积分 {value}",
			"composer.accountUnknown": "积分 —",
			"composer.aria": "查看豆包积分并切换账号",
			"composer.title": "豆包积分",
			"composer.available": "可用 {value}",
			"composer.availableUnknown": "可用额度未知",
			"composer.refresh": "刷新",
			"composer.switch": "切换",
			"composer.active": "当前",
			"composer.loading": "读取账号…",
			"composer.empty": "暂无账号",
			"composer.note": "数值来自豆包额度接口；切换账号会同时更新设置卡。",
			"accounts.title": "账号与账号池",
			"accounts.count": "{count} 个账号",
			"accounts.note": "每个账号独立密封保存；自动切换只在额度耗尽且本轮尚无输出时发生。",
			"accounts.loading": "正在读取账号…",
			"accounts.empty": "还没有账号。点下方「重新登录」新增第一个。",
			"accounts.active": "当前",
			"accounts.signedOut": "需登录",
			"accounts.credits": "可用 {value}",
			"accounts.exhausted": "额度用尽",
			"accounts.switch": "切换",
			"accounts.rename": "重命名",
			"accounts.remove": "移除",
			"accounts.renamePrompt": "账号备注",
			"accounts.save": "保存",
			"accounts.cancel": "取消",
			"accounts.removeConfirm": "移除账号「{label}」？本机保存的登录态也会删除。",
			"accounts.inPool": "加入自动切换池",
			"accounts.autoSwitch": "额度耗尽时自动切换账号",
			"accounts.refreshAll": "刷新全部额度",
			"accounts.refreshing": "刷新中…",
			"accounts.export": "导出",
			"accounts.import": "导入",
			"accounts.importing": "导入中…",
			"accounts.exportWarning": "导出文件包含明文 Cookie，可登录这些账号。只保存在自己的设备上，用完及时删除。继续？",
			"accounts.exportEmpty": "没有可导出的账号",
			"accounts.exportSkipped": "已导出；{count} 个未登录账号被跳过",
			"accounts.importResult": "导入完成：新增 {added}，更新 {updated}，失败 {failed}",
			"accounts.needPool": "自动切换至少需要勾选一个已登录账号",
			"accounts.autoNote": "只在额度耗尽、且本轮尚未输出任何内容时换号；登录失效、风控和网络错误都不会换号。",
			"accounts.current": "当前使用：{label}",
			"activity.title": "活动记录",
			"activity.count": "{count} 条",
			"activity.onlyErrors": "只看异常",
			"activity.refresh": "刷新",
			"activity.clear": "清空",
			"activity.clearConfirm": "清空全部活动记录？",
			"activity.cleared": "活动记录已清空",
			"activity.loading": "正在读取活动记录…",
			"activity.empty": "还没有记录",
			"activity.auto": "自动",
			"activity.note": "只记录操作、账号和结果，不含 Cookie、提示词或回复内容。",
			"stats.title": "会话统计与 Token 用量",
			"stats.sessionsActive": "活跃会话 {count}",
			"stats.empty": "本次会话启动后暂无已完成的对话轮次",
			"stats.loadFailed": "未能读取会话统计信息",
			"stats.requestsLabel": "请求与会话",
			"stats.requestsValue": "{succeeded} 次成功 · {continuations} 次续接 · {failed} 次失败",
			"stats.totalTokensLabel": "累计 Token",
			"stats.totalTokensValue": "{total}（输入 {input} / 输出 {output}）",
			"stats.tokenBreakdown": "未缓存输入 {uncached} · 上下文缓存 {cached} · 思考 {reasoning}",
			"stats.latencyLabel": "响应与生成速度",
			"stats.latencyValue": "首字 TTFT {ttft} · 速率 {tps} tok/s",
			"stats.cacheHitRate": "缓存命中率 {rate}",
			"stats.upstreamWindowLabel": "最近一轮上游窗口",
			"stats.upstreamWindowValue": "{used} / {window}（系统 {system} · 消息 {messages} · 工具 {tools}）",
			"stats.refresh": "刷新统计",
			"stats.refreshing": "刷新中…",
			"stats.reset": "清零统计",
			"stats.note": "实时累计本进程通过 Doubao 转发的所有请求与 DSH 原生 token 用量；上游服务端窗口仅工作任务轮次上报",
			"imagegen.title": "生图接口",
			"imagegen.enabled": "已启用",
			"imagegen.disabled": "未启用",
			"imagegen.note": "使用当前豆包登录态和额度。启用时会生成本地 API Key。",
			"imagegen.loading": "正在读取接口状态…",
			"imagegen.retry": "重试",
			"imagegen.enable": "启用生图接口",
			"imagegen.disable": "关闭接口",
			"imagegen.connect": "在生图客户端选择「OpenAI 兼容」，填入以下配置。",
			"imagegen.copyUrl": "复制 Base URL",
			"imagegen.copyKey": "复制 API Key",
			"imagegen.copied": "已复制",
			"imagegen.copyManually": "请选择对应的值并手动复制。",
			"imagegen.model": "模型",
			"imagegen.externalKey": "请使用宿主配置中已有的 API Key。",
			"imagegen.advanced": "高级设置",
			"imagegen.port": "端口（0 为自动分配）",
			"imagegen.invalidPort": "请输入 0 或 1024 到 65535 之间的整数。",
			"imagegen.token": "更换 API Key",
			"imagegen.tokenPlaceholder": "留空保留当前密钥",
			"imagegen.invalidKey": "请使用不含空格的可见 ASCII 字符。",
			"imagegen.apply": "保存修改",
			"imagegen.saving": "保存中…",
			"imagegen.saved": "已保存设置",
			"imagegen.actualUnknown": "实际监听地址尚未就绪。",
			"imagegen.restartNeeded": "重启宿主后会绑定新端口。",
			"imagegen.portFallback": "端口 {port} 不可用，请复制上方显示的实际地址。",
			"imagegen.disableNote": "再次启用时会生成新的 API Key。"
		};
		/** English copy, typed to the Chinese key set. */
		const en = {
			"card.navLabel": "Doubao",
			"card.title": "Doubao connection",
			"card.subtitle": "One QR sign-in in a browser window, then plain HTTP; no Doubao app required.",
			"quota.plan": "Plan",
			"quota.monthly": "Monthly quota",
			"quota.available": "Available",
			"quota.used": "{percent}% used",
			"quota.resetsIn": "resets in {time}",
			"quota.refresh": "Refresh quota",
			"quota.refreshing": "Refreshing…",
			"quota.autoNote": "Refreshes automatically every 5 minutes",
			"quota.updatedAt": "updated {time}",
			"quota.windowMissing": "not part of this plan",
			"quota.resetUnknown": "reset time unknown",
			"quota.startsOnUse": "starts counting on first use",
			"quota.expiresIn": "expires in {time}",
			"quota.incentive": "Bonus quota",
			"checkin.title": "Daily check-in",
			"checkin.streak": "{days}-day streak",
			"checkin.claim": "Claim today’s quota",
			"checkin.claiming": "Claiming…",
			"checkin.claimed": "Claimed +{amount}",
			"checkin.already": "Already claimed today",
			"checkin.needsLogin": "Sign in again to check in",
			"checkin.noTask": "This account has no daily check-in",
			"checkin.auto": "Check in automatically every day (Beijing time)",
			"checkin.note": "The reward lands in the Doubao account quota; it does not spend chat quota.",
			"quota.usedAmounts": "{used} / {total} used",
			"quota.remainingAmount": "{remaining} of {total} left",
			"quota.remainingPercent": "{percent}% left",
			"quota.fetchFailed": "Could not fetch quota: {reason}",
			"account.title": "Account status",
			"account.loading": "Checking Doubao quota…",
			"account.ok": "Signed in",
			"account.signed_out": "Not signed in: press “Sign in again” and scan the QR code",
			"account.unreadable": "Sign-in could not be read: the sealed session failed to decrypt. Sign in again",
			"account.session_dead": "Session expired: sign in again and scan the QR code",
			"account.risk_challenge": "Risk-control challenge hit: complete the slider in the sign-in window that just opened",
			"account.exhausted": "Quota exhausted: wait for the window to reset, or check subscription management in the Doubao app",
			"account.network": "Could not reach Doubao: check the network and retry",
			"account.unknown": "Status unknown",
			"account.profile": "Profile path",
			"models.title": "Models",
			"models.enabledCount": "{count} enabled ↑",
			"models.routingNote": "The list, the multipliers and the thinking levels all come from the Doubao client menu, so new models or prices appear without a plugin update. Entries badged 「工作任务」 run in task mode against the paid membership quota; the plugin answers the local workspace commands for you. Solid chip = verified on a real request, dotted = declared by the menu only",
			"models.refresh": "Refresh",
			"models.refreshing": "Refreshing…",
			"models.save": "Save",
			"models.saving": "Saving…",
			"models.discard": "Discard changes",
			"models.selectAll": "Select all",
			"models.selectNone": "Select none",
			"models.dirty": "unsaved changes",
			"models.saved": "Saved",
			"models.saveFailed": "Save failed: {reason}",
			"models.tier": "Tier",
			"models.tierFast": "Fast",
			"models.tierThink": "Thinking",
			"models.tierExpert": "Expert",
			"models.readOnly": "This host provides no settings write path; ticking has no effect",
			"models.loadFailed": "Could not read the model catalog",
			"models.empty": "No model entries available",
			"models.levelVerified": "Verified on a real request",
			"models.levelUnverified": "Declared by the client menu, not yet verified on a request",
			"models.rateNote": "Multipliers come from the Doubao client menu and are display-only; this plugin does not bill and cannot verify the actual charge",
			"tools.title": "Workspace tool calling",
			"tools.toggle": "Let Doubao drive local tools (read/write files, run commands)",
			"tools.note": "Doubao ignores the OpenAI tools field. This plugin places only the current DSH request tool list in the prompt, then accepts calls only for listed names with matching common argument-schema constraints. DSH still performs the operation in the current workspace under its session permissions; this plugin does not edit files itself. Enabled by default. Doubao work-task models cannot use this DSH tool loop; choose a chat-mode model for file work.",
			"tools.warning": "When on, Doubao can call tools declared for this DSH request. Check the current workspace and session permissions first; this plugin does not bypass Harness authorization.",
			"tools.enabled": "On",
			"tools.disabled": "Off",
			"auth.title": "Sign-in",
			"auth.signedIn": "Signed in",
			"auth.signedOut": "Not signed in",
			"auth.expires": "expires in {days} days",
			"auth.expiryUnknown": "expiry unknown",
			"auth.relogin": "Sign in again",
			"auth.relogining": "Waiting for the scan…",
			"auth.loginFailed": "Sign-in failed: {reason}",
			"picker.controlLabel": "Rate {rate}",
			"picker.controlUnknown": "Rate --",
			"picker.controlAria": "View Doubao model multipliers (current {rate})",
			"picker.popoverTitle": "Doubao model multipliers",
			"picker.refresh": "Refresh",
			"picker.refreshing": "Refreshing…",
			"picker.search": "Filter models",
			"picker.currentBadge": "Current",
			"picker.rateTooltip": "Billing multiplier shown in the Doubao client menu (display-only)",
			"picker.empty": "No model multiplier data",
			"picker.rateUnavailable": "--",
			"composer.account": "{value} credits",
			"composer.accountUnknown": "Credits —",
			"composer.aria": "View Doubao credits and switch accounts",
			"composer.title": "Doubao credits",
			"composer.available": "{value} available",
			"composer.availableUnknown": "Credits unknown",
			"composer.refresh": "Refresh",
			"composer.switch": "Switch",
			"composer.active": "Active",
			"composer.loading": "Reading accounts…",
			"composer.empty": "No accounts",
			"composer.note": "Read from the quota endpoint; switching here updates the settings card too.",
			"accounts.title": "Accounts & pool",
			"accounts.count": "{count} accounts",
			"accounts.note": "Each session is sealed separately; auto-switch only fires on an exhausted quota before any output.",
			"accounts.loading": "Reading accounts…",
			"accounts.empty": "No accounts yet. Use “Sign in again” below to add the first one.",
			"accounts.active": "Active",
			"accounts.signedOut": "Sign in",
			"accounts.credits": "{value} credits",
			"accounts.exhausted": "Exhausted",
			"accounts.switch": "Switch",
			"accounts.rename": "Rename",
			"accounts.remove": "Remove",
			"accounts.renamePrompt": "Account label",
			"accounts.save": "Save",
			"accounts.cancel": "Cancel",
			"accounts.removeConfirm": "Remove “{label}”? The locally saved session is deleted too.",
			"accounts.inPool": "In auto-switch pool",
			"accounts.autoSwitch": "Switch accounts when quota runs out",
			"accounts.refreshAll": "Refresh all credits",
			"accounts.refreshing": "Refreshing…",
			"accounts.export": "Export",
			"accounts.import": "Import",
			"accounts.importing": "Importing…",
			"accounts.exportWarning": "The export contains plaintext cookies that can sign in to these accounts. Keep it on your own device and delete it afterwards. Continue?",
			"accounts.exportEmpty": "No account can be exported",
			"accounts.exportSkipped": "Exported; {count} signed-out accounts were skipped",
			"accounts.importResult": "Import finished: {added} added, {updated} updated, {failed} failed",
			"accounts.needPool": "Auto-switch needs at least one signed-in account in the pool",
			"accounts.autoNote": "Switching only happens on an exhausted quota before any output; dead sessions, risk control and network errors never switch.",
			"accounts.current": "Using: {label}",
			"activity.title": "Activity log",
			"activity.count": "{count} entries",
			"activity.onlyErrors": "Errors only",
			"activity.refresh": "Refresh",
			"activity.clear": "Clear",
			"activity.clearConfirm": "Clear the whole activity log?",
			"activity.cleared": "Activity log cleared",
			"activity.loading": "Reading activity…",
			"activity.empty": "Nothing recorded yet",
			"activity.auto": "Auto",
			"activity.note": "Records actions, accounts and outcomes only — no cookies, prompts or reply text.",
			"stats.title": "Session stats & token usage",
			"stats.sessionsActive": "{count} active sessions",
			"stats.empty": "No completed turns recorded since this session started",
			"stats.loadFailed": "Could not read session statistics",
			"stats.requestsLabel": "Requests & turns",
			"stats.requestsValue": "{succeeded} succeeded · {continuations} continuations · {failed} failed",
			"stats.totalTokensLabel": "Total tokens",
			"stats.totalTokensValue": "{total} ({input} in / {output} out)",
			"stats.tokenBreakdown": "Uncached in {uncached} · Cached in {cached} · Reasoning {reasoning}",
			"stats.latencyLabel": "Latency & speed",
			"stats.latencyValue": "TTFT {ttft} · {tps} tok/s",
			"stats.cacheHitRate": "Cache hit {rate}",
			"stats.upstreamWindowLabel": "Last upstream window",
			"stats.upstreamWindowValue": "{used} / {window} (sys {system} · msgs {messages} · tools {tools})",
			"stats.refresh": "Refresh stats",
			"stats.refreshing": "Refreshing…",
			"stats.reset": "Reset stats",
			"stats.note": "Aggregates runtime Doubao traffic alongside DSH native token & session metrics; upstream window is reported by task turns",
			"imagegen.title": "Image generation API",
			"imagegen.enabled": "Enabled",
			"imagegen.disabled": "Off",
			"imagegen.note": "Uses the current Doubao session and quota. Enabling creates a local API key.",
			"imagegen.loading": "Reading endpoint status…",
			"imagegen.retry": "Retry",
			"imagegen.enable": "Enable API",
			"imagegen.disable": "Disable API",
			"imagegen.connect": "Choose OpenAI-compatible in your image client and enter these settings.",
			"imagegen.copyUrl": "Copy Base URL",
			"imagegen.copyKey": "Copy API Key",
			"imagegen.copied": "Copied",
			"imagegen.copyManually": "Select and copy the value manually.",
			"imagegen.model": "Model",
			"imagegen.externalKey": "Use the API key from your existing host configuration.",
			"imagegen.advanced": "Advanced settings",
			"imagegen.port": "Port (0 = automatic)",
			"imagegen.invalidPort": "Enter 0 or a port from 1024 to 65535.",
			"imagegen.token": "Replace API Key",
			"imagegen.tokenPlaceholder": "Leave blank to keep the current key",
			"imagegen.invalidKey": "Use visible ASCII characters without spaces.",
			"imagegen.apply": "Save changes",
			"imagegen.saving": "Saving…",
			"imagegen.saved": "Settings saved",
			"imagegen.actualUnknown": "The bound address is not ready yet.",
			"imagegen.restartNeeded": "Restart the host to bind the new port.",
			"imagegen.portFallback": "Port {port} is unavailable. Copy the address shown above.",
			"imagegen.disableNote": "Enabling again creates a new API key."
		};
		/** Locale namespace registered by the browser-plugin entry. */
		const NAMESPACE = "settings.doubao";
		/** Bind a language table into the `t` the card uses. */
		function translator(table) {
			return (key, vars) => {
				const template = table[key] ?? key;
				if (vars === void 0) return template;
				return template.replace(/\{(\w+)\}/g, (match, name) => {
					const value = vars[name];
					return value === void 0 ? match : String(value);
				});
			};
		}
		// src/client/index.ts
		/** Stable browser-plugin name. */
		const name = "dsh-workbuddy-suite-doubao-client";
		/** Only the universally available seats; see the module note on the gate. */
		const inject = ["slots", "locale"];
		/**
		* Register the card copy and the card itself under Plugin configuration.
		*
		* Everything is inside try/catch at two levels: the whole body, and each slot
		* registration individually. A card that cannot render must never take down the
		* page — the host provider still serves models without it.
		*/
		function apply(ctx) {
			try {
				ctx.effect(() => ctx.locale.register(NAMESPACE, {
					zh,
					en
				}), "dsh-connect-doubao-plus: card copy");
				const t = ctx.locale.bind(NAMESPACE);
				/**
				* Soft service probe.
				*
				* Reading an undeclared service property THROWS ("cannot get property X
				* without inject") — `?.` guards null/undefined, not a throwing getter — so
				* the settings seat must be reached through `ctx.get()`, which returns
				* `undefined` for an absent service instead.
				*/
				const softGet = (name) => ctx.get(name);
				let settingsScope;
				const forms = softGet("configForms");
				if (forms !== void 0) {
					let ns = "dsh-workbuddy-suite-doubao";
					try {
						const served = (forms.describe().getSnapshot().view?.namespaces ?? []).find((entry) => entry.ns === ns || /doubao/i.test(entry.ns));
						if (served !== void 0) ns = served.ns;
					} catch {}
					settingsScope = forms.get(ns);
				}
				const registerCard = (slotName, key) => {
					try {
						ctx.slots.inject(slotName, () => ctx.slots.register({
							name: slotName,
							key,
							priority: 30,
							inject: () => settingsScope === void 0 ? { t } : {
								t,
								settingsScope
							}
						}, DoubaoQuotaCard));
					} catch (error) {
						console.error(`[dsh-connect-doubao-plus] card slot "${slotName}" failed to register (host provider unaffected):`, error);
					}
				};
				registerCard("plugins.bundle.config", "dsh-connect-doubao-plus");
				registerCard("plugins.row.config", "dsh-connect-doubao-plus#dsh-connect-doubao-plus");
				/**
				* Top-level entry in the SETTINGS LEFT-HAND NAV — the surface the user
				* asked for.
				*
				* WHY THIS SLOT, AND WHERE THE NAME CAME FROM
				* ------------------------------------------
				* `settings.section` is the host's own settings-nav row slot, declared by
				* `@deepseek-ai/dsh-client-ui-settings-general`, whose `SettingsRoot`
				* renders exactly what the user's screenshot shows:
				*
				*   nav list : [navIcon(row.id), <span className="navLabel">{row.label}</span>]
				*   content : renderSlot("settings.section", { close: onClose }, { only: active })
				*
				* `only: active` is the important half: the host mounts ONLY the section the
				* user clicked, so our card is not rendered until its row is selected.
				*
				* The descriptor fields are `id` / `order` / `label` / `inject` — NOT the
				* `key` / `priority` pair the `plugins.*` slots use. Transcribed from two
				* plugins that provably appear in that nav:
				*
				*   - `@yangdcm/dsh-expert-team` ("专家团"):
				*       ctx.slots.inject('settings.section', () => ctx.slots.register({
				*         name: 'settings.section', id: 'expert-team', order: 50,
				*         label: () => t('专家团', 'Expert team') }, wrap(SettingsSection)))
				*   - `dsh-better-sidebar` ("侧边卡片"): same shape, `order: 100`.
				*
				* `dsh-better-sidebar` also documents the host's limits: "DSH 0.1.x projects
				* only `id`, `order`, and `label` from a `settings.section` registration"
				* — there is no icon field, so the host draws a generic gear for plugin rows.
				*
				* `ctx.slots.inject` waits for the host's DECLARATION of the slot, so on a
				* host that does not ship the settings shell this simply never attaches and
				* everything else keeps working.
				*
				* `order: 40` places 豆包 above 专家团's 50 and below the shell's own sections,
				* matching the position the user asked for in the list.
				*/
				// 统一设置入口：豆包卡片不再占左侧独立导航，而是挂到「设置 → 模型」里豆包 provider 行下方，
				// 和 WorkBuddy 卡片同一位置、同一宿主卡片样式。
				const DoubaoModelsCard = (props) => react.createElement(DoubaoQuotaCard, { t: props.t ?? t, settingsScope });
				// 豆包设置入口统一到「设置 → 模型」：由套件外层在 settings.models.provider-card 槽位里按 provider 分发，
				// 这里不再单独注册自己的槽位，也不再占左侧独立导航。
				const __doubaoModelsProps = { t, settingsScope, DoubaoQuotaCard, DoubaoModelsCard };
				exports.__doubaoModelsProps = __doubaoModelsProps;
				const resolveHostText = typeof ctx.locale.resolveText === "function" ? (text) => ctx.locale.resolveText(text) : void 0;
				try {
					ensureDoubaoStyles();
				} catch {}
				const registerModelRateLabel = () => {
					try {
						ctx.slots.inject("conversation.input.model.label", () => ctx.slots.register({
							name: "conversation.input.model.label",
							priority: 30,
							inject: () => resolveHostText === void 0 ? { t } : {
								t,
								resolveText: resolveHostText
							}
						}, DoubaoModelOptionLabel));
					} catch (error) {
						console.error("[dsh-connect-doubao-plus] conversation.input.model.label failed to register:", error);
					}
				};
				const registerComposerRateControl = () => {
					try {
						ctx.slots.inject("conversation.input.right", () => ctx.slots.register({
							name: "conversation.input.right",
							id: "doubao-rate",
							order: 90,
							inject: () => ({ t })
						}, DoubaoComposerRateControl));
					} catch (error) {
						console.error("[dsh-connect-doubao-plus] conversation.input.right failed to register:", error);
					}
				};
				registerModelRateLabel();
				registerComposerRateControl();
			} catch (error) {
				console.error("[dsh-connect-doubao-plus] client card failed to load (host provider unaffected):", error);
			}
		}
		exports.DoubaoComposerRateControl = DoubaoComposerRateControl;
		exports.DoubaoModelOptionLabel = DoubaoModelOptionLabel;
		exports.DoubaoQuotaCard = DoubaoQuotaCard;
		exports.apply = apply;
		exports.en = en;
		exports.inject = inject;
		exports.name = name;
		exports.translator = translator;
		exports.zh = zh;
		
        return module.exports;
    };
    function apply(ctx) {
      installComposerDockLayout();
      installAccountVisualStyles();
      // 豆包卡片：额度看板、签到、登录、账号池。失败不影响 WorkBuddy 的卡片。
      try {
        __doubaoModule = createDoubaoClientModule(require);
        __doubaoModule.apply(ctx);
      } catch (error) {
        console.error("[dsh-workbuddy-suite] doubao client failed to attach:", error);
      }
      ctx.slots.inject("settings.models.provider-card", () => ctx.slots.register({
        name: "settings.models.provider-card",
        key: "llm-workbuddy",
      }, WorkBuddyProviderCard));
      ctx.slots.inject("plugins.detail.section", () => ctx.slots.register({
        name: "plugins.detail.section",
        id: "llm-workbuddy",
      }, WorkBuddyPluginDetails));
      ctx.slots.inject("conversation.composer.dock", () => ctx.slots.register({
        name: "conversation.composer.dock",
        id: "workbuddy-credits",
        order: 100,
        label: "WorkBuddy 用量",
      }, WorkBuddyCreditsDock));
      ctx.effect(() => {
        const observer = new MutationObserver(enhance);
        observer.observe(document.body, { childList: true, subtree: true });
        document.addEventListener("change", enhance, true);
        enhance();
        return () => {
          observer.disconnect();
          document.removeEventListener("change", enhance, true);
        };
      }, "llm-workbuddy: auth switch");
    }

    return { name: "dsh-llm-workbuddy-client", inject: ["slots", "locale"], apply };
  },
});
