import { t as createDoubaoAdapter } from "./doubao-adapter-DzMZwiv7.js";
import { readDoubaoCheckin, claimDoubaoCheckin } from "./doubao-status-DG-NtCM6.js";
import { A as imagegenTokenOk, B as estimateMessageTokens, C as pruneImageCache, D as ImagegenDownloadError, E as IMAGEGEN_PATH, F as DoubaoStatsTracker, G as DOUBAO_STREAM_IDLE_TIMEOUT_MS, H as estimateToolsTokens, I as buildPrompt, L as fitPromptToByteBudget, M as sniffImageType, N as validPrompt, O as downloadImageBytes, P as DOUBAO_STATS_MAX_SESSIONS, R as clearTokenEstimateCache, S as overflowIfOversized, T as IMAGEGEN_MAX_IMAGES, U as resolveChatUsage, V as estimateTextTokens, W as tokenEstimateCacheSize, _ as registerDoubaoSaveRoute, a as DOUBAO_IMAGEGEN_PATH, b as startDoubaoAutoCheckin, c as DOUBAO_STATS_PATH, d as registerDoubaoActivityRoute, f as registerDoubaoAuthRoute, g as registerDoubaoQuotaRoute, h as registerDoubaoImagegenRoute, i as DOUBAO_CATALOG_PATH, j as parseImagesBody, k as imageToDataItem, l as doubaoQuotaView, m as registerDoubaoCheckinRoute, n as DOUBAO_ACTIVITY_PATH, o as DOUBAO_QUOTA_PATH, p as registerDoubaoCatalogRoute, r as DOUBAO_AUTH_PATH, s as DOUBAO_SAVE_PATH, t as DOUBAO_ACCOUNTS_PATH, u as registerDoubaoAccountsRoute, v as registerDoubaoStatsRoute, w as IMAGEGEN_ALT_PATH, x as createDoubaoShim, y as invalidateCheckinCache, z as estimateContentTokens } from "./doubao-status-DG-NtCM6.js";
import { $ as installAccountProvider, $n as supportsReasoning, $t as isRetryableFailure, An as DOUBAO_PROVIDER_DISPLAY_NAME, Ar as extractUserDataDir, At as applyRenewals, B as formatDuration, Bn as VISION_MODEL_IDS, Bt as collectBlocks, C as projectIdOf, Cn as DOUBAO_CONTEXT_WINDOW, Cr as sealAccountSecret, Ct as PROJECT_DELETE_ENDPOINT, D as discoverAllCachedModels, Dn as DOUBAO_MAX_TOKENS, Dr as unsealAccountSecrets, Dt as TOOL_LOCAL_ACK_ENDPOINT, E as DISCOVERY_TTL_MS, En as DOUBAO_IMAGE_MODEL_NAME, Er as unsealAccountSecret, Et as RUNTIME_VERSION, F as QUOTA_REQUEST_TIMEOUT_MS, Fn as SKILL_CARRIER_MODEL_ID, Fr as resolveUserProvided, Ft as buildHeaders, G as quotaAmounts, Gn as findReasoningLevel, Gt as describeDoubaoFailure, H as millisUntilReset, Hn as doubaoCatalogEntries, Ht as createBlockCollectState, I as QUOTA_TTL_MS, In as TASK_AGENT_MODE, Ir as setProfileOverride, It as buildQueryUrl, Jn as isTaskModel, Jt as fetchAccountIdentity, K as quotaResetPhrase, Kn as inputSkillOf, Kt as ensureProject, L as evaluateQuotaExhausted, Ln as TASK_RUNTIME_CLOUD_VM, Lt as chat, M as liveModels, Mn as DOUBAO_SKILLS, Mt as assembleReplyText, N as peekModels, Nn as DOUBAO_UNAVAILABLE_MODELS, Nr as listDoubaoProfiles, Nt as buildChatBody, O as discoverModels, On as DOUBAO_MODELS, Or as PROFILE_ENV, Ot as TOOL_LOCAL_COMPLETE_ENDPOINT, P as refreshDiscovery, Pn as NO_THINKING_MODEL_IDS, Pr as looksLikeProfile, Pt as buildGeneralTaskParam, Qn as supportsImageInput, Qt as isProjectRejectedFailure, R as fetchQuota, Rn as TASK_RUNTIME_LOCAL_PC, Rt as classifyDoubaoFailure, S as profileDirOf, Sn as DEFAULT_REASONING_LEVEL_ID, Sr as saveBrowserCredentials, St as PROJECT_CREATE_ENDPOINT, T as toolEmulationOf, Tn as DOUBAO_IMAGE_MODEL_ID, Tr as setActiveCredentialProvider, Tt as QUOTA_ENDPOINT, U as normalizeWindow, Un as enabledModelsOf, Ut as createProject, V as invalidateQuotaCache, Vn as discoverDoubaoModels, Vt as consumeStream, W as peekQuota, Wn as findDoubaoModel, Wt as deleteProject, Xn as needDeepThinkValue, Xt as isContentModerationNotice, Yn as levelIdOf, Yt as invalidateRenewals, Zn as reasoningLevelOf, Zt as isInvalidParamFailure, _ as imagegenPortOf, _n as parseFrames, _r as hasQuarantinedBrowserCredentials, _t as CLIENT_PARAMS, a as AUTO_CHECKIN_FIELD, an as stopGeneration, b as isImagegenPort, bn as DEEP_THINK_OFF, br as loadDoubaoCredentials, bt as DOUBAO_VERSION, c as IMAGEGEN_PORT_FIELD, cn as taskWorkspaceOf, d as PROJECT_ID_FIELD, dn as TOOL_FENCE_LANGUAGE, dr as CREDENTIAL_TTL_MS, en as isRiskChallengeFailure, f as PROJECT_NAME_FIELD, fn as buildToolContract, fr as REQUIRED_COOKIE_NAMES, g as enabledIdsOf, gn as toolResultAsText, gr as hasBrowserCredentials, gt as CHAT_ENDPOINT, h as effectiveIds, hn as taskWorkspaceOperationsToDshCalls, hr as clearQuarantinedBrowserCredentials, ht as BREAK_STREAM_ENDPOINT, i as writeStoredSetting, in as riskCircuitRemainingMs, jn as DOUBAO_REASONING_LEVELS, jr as findDoubaoUserDataDir, jt as applyTaskBookkeeping, k as invalidateDiscovery, kn as DOUBAO_PROVIDER, kr as describeProfileLocation, kt as TOOL_LOCAL_UPLOAD_ENDPOINT, l as IMAGEGEN_TOKEN_FIELD, ln as unsupportedLocalTaskResult, m as autoCheckinOf, mn as parseToolCalls, mr as clearCredentialCache, mt as ACTION_BAR_BRIEF_LIST_ENDPOINT, n as withStoredSettings, nn as listProjects, o as Config, on as streamChat, p as TOOL_EMULATION_FIELD, pn as dedupeCalls, pr as clearBrowserCredentials, pt as ACCOUNT_ENDPOINT, q as remainingTotal, qn as isKnownModelId, qt as extractModel, r as writeStoredImagegenSettings, rn as probeAccount, s as ENABLED_MODEL_IDS_FIELD, sn as taskModeEnabled, t as readStoredSettings, tn as isTaskBookkeeping, u as PROFILE_DIR_FIELD, un as withImagePrefix, ur as CORE_AUTH_COOKIE_NAMES, v as imagegenTokenOf, vn as CHAT_AGENT_MODE, vr as invalidateCredentialCache, vt as DEFAULT_BOT_ID, w as projectNameOf, wn as DOUBAO_DEFAULT_MODEL_ID, wr as sealAccountSecrets, wt as PROJECT_LIST_ENDPOINT, x as loaderValue, xn as DEEP_THINK_ON, xr as restoreBrowserCredentials, xt as DoubaoUpstreamError, y as isConfigured, yn as CREATION_BLOCK_TYPE, yr as loadBrowserCredentials, yt as DOUBAO_ERROR_HINTS, z as findWindow, zn as TASK_SANDBOX_AUTH_ALLOW_ALL, zt as clearRiskCircuit } from "./doubao-store-DbiU0J_C.js";
// src/index.ts
/**
* DSH Connect Doubao — plugin entrypoint.
*
* Assembles three pieces and hands them to the Harness LLM seam:
*
*   createDoubaoShim()         loopback HTTP surface + Doubao dialect
*   createDoubaoAdapter()      pi-ai provider registered into ctx.llm
*   registerDoubaoQuotaRoute   read-only quota view for the settings card
*
* The model catalog is STATIC and REAL: Doubao accepts an explicit
* `model_item_key`, so selecting an entry genuinely selects that model. See
* `doubao-catalog.ts` for the four verified keys and the reasoning-effort axis.
*
* 参考：dsh-connect-workbuddy 的 provider 注册链路（adapter + 可配置 provider +
*   模型发现 + webServer 只读路由），结构参照其做法。
*
* @module dsh-connect-doubao-plus
*/
const PLUGIN_ID = "dsh-connect-doubao-plus";
const PLUGIN_NAME = "DSH Connect Doubao";
/**
* Diagnostic trail for the settings-presentation registration.
*
* `settings.configure()` is what makes this plugin a settings namespace, and it
* can fail in four completely different places without raising: the inject
* child never runs (no `settings` service), `ctx.effect` never runs, the call
* itself throws, or it succeeds and the host still does not list us. Those look
* identical from the outside — a missing namespace — so each step records
* whether it was reached and the save route reports the trail.
*/
const presentationDiag = {};
/**
* The plugin's Cordis name — the value the Loader and the Settings service key
* on. It must be the ENTRY ID, not a human-readable title.
*
* Two working siblings prove the rule: `dsh-connect-trae` and
* `dsh-connect-workbuddy` both export `name === their entry id`, and both have
* a namespace in `settings.describe()`. This plugin exported
* `'DSH Connect Doubao'`, and its namespace was the ONE absent from a 28-entry
* `describe()` list even though it calls `settings.configure()` exactly like
* they do. A display title is not an identifier; the settings row never existed
* because nothing registered under that name.
*/
const name = PLUGIN_ID;
/**
* Settings namespace for this provider's configurable entry.
*
* DEPRECATED as a name to use: the Host resolves a provider's namespace by
* EXACT match against the Loader entry id, which a profile chooses. Use
* {@link settingsNamespaceOf}, which reads the entry the Loader actually made.
* Kept as a documented fallback for hosts that expose no entry id.
*/
const DOUBAO_SETTINGS_NS = "llm:doubao";
/**
* A bare `apply` export (not a `plugin = { ... }` object): the Loader reads
* `name` / `inject` / `Config` / `apply` as named exports of the entry module.
* `name` is exported above, next to PLUGIN_ID, which is what it must equal.
*/
/**
* Services required before the provider may register.
*
* `inject: ['llm']` is REQUIRED, not decorative. Cordis only exposes a service
* to a plugin that declared it, and touching `ctx.llm` without the declaration
* throws `cannot get property "llm" without inject` from inside `apply()` — which
* takes the whole plugin down silently: no provider, no quota route, and only a
* log line to show for it. Verified against a real DSH 0.2.0-rc.2 host (M5-B).
*
* `webServer` is deliberately NOT listed: it mounts later, and on Desktop it may
* never appear, so listing it would hold the entire plugin back forever. The
* quota route waits on a NESTED `ctx.inject(['webServer'], ...)` instead.
*
* `settings` is a soft probe (`ctx.get`), not an inject entry: the settings
* surface differs by host line, and Cordis' gate is hard enough that naming a
* service this host does not provide stops `apply` from ever running.
*/
const inject = ["llm"];
/**
* The namespace the HOST actually serves this plugin's config under.
*
* The Host resolves a provider's namespace by EXACT match, and the namespace it
* serves is the Loader entry id — which a profile may mount as
* `dsh-connect-doubao-plus` or, as the live Desktop host does, as an include. A
* guessed name that misses makes the config entry read as unconfigured and the
* model's settings disappear. So ask the Loader entry, with the declared id as
* the documented fallback.
*/
function settingsNamespaceOf(ctx) {
	return (ctx.fiber?.entry)?.options?.id ?? "dsh-connect-doubao-plus";
}
/**
* Wire the provider and the read-only routes.
*
* `apply` wires every disposer into one `ctx.effect`, so unloading the plugin
* releases the shim's port, the adapter, the directory entry, the discovery
* callback and the HTTP routes — nothing outlives the plugin.
*/
function apply(ctx, config = {}) {
	let shim;
	let adapterRelease;
	let directoryRelease;
	let discoveryRelease;
	let stopCheckin;
	let disposed = false;
	const disposeProvider = () => {
		if (disposed) return;
		disposed = true;
		const activeShim = shim;
		shim = void 0;
		for (const release of [
			stopCheckin,
			discoveryRelease,
			directoryRelease,
			adapterRelease
		]) try {
			release?.();
		} catch (error) {
			ctx.logger.error("dsh-connect-doubao-plus: provider disposal failed", error);
		}
		activeShim?.close().catch((error) => {
			ctx.logger.error("dsh-connect-doubao-plus: shim disposal failed", error);
		});
	};
	const settingsNs = (typeof config === "object" && config && typeof config.settingsNs === "string" && config.settingsNs) || settingsNamespaceOf(ctx);
	let current = withStoredSettings(config);
	const imagegenPortAtStart = current.imagegenPort;
	setProfileOverride(profileDirOf(current));
	installAccountProvider();
	try {
		const stored = readStoredSettings();
		if (typeof stored.projectId !== "string" || stored.projectId === "") {
			const configuredId = projectIdOf(current);
			if (configuredId !== void 0) writeStoredSetting("projectId", configuredId);
		}
		if (typeof stored.projectName !== "string" || stored.projectName === "") {
			const configuredName = projectNameOf(current);
			if (configuredName !== void 0) writeStoredSetting("projectName", configuredName);
		}
	} catch {}
	let notifyAdapters = () => {};
	const stats = new DoubaoStatsTracker();
	try {
		shim = createDoubaoShim({
			toolEmulation: () => toolEmulationOf(current),
			projectId: () => projectIdOf(current),
			projectName: () => projectNameOf(current),
			imagegenPort: () => imagegenPortAtStart || void 0,
			imagegenToken: () => current.imagegenToken || void 0,
			stats
		});
		if (current.imagegenToken !== "") Promise.resolve(shim.baseUrl()).then((origin) => {
			process.stderr.write(`[imagegen] 豆包生图端点已开启：POST ${origin}/v1/images/generations（Bearer 填你在设置里选的那个 token；分辨率由豆包服务端决定）\n`);
		}).catch(() => {});
		let invalidateAdapter;
		notifyAdapters = () => {
			if (disposed) return;
			invalidateAdapter?.();
			try {
				adapterRelease?.replace?.([DOUBAO_PROVIDER]);
			} catch {}
		};
		const { adapter, invalidate, setEnabledModelIds } = createDoubaoAdapter({
			shim,
			enabledModelIds: effectiveIds(current),
			modelsProvider: liveModels,
			resolveAttachments: () => ctx.get?.("attachments"),
			onBaseUrlReady: notifyAdapters
		});
		invalidateAdapter = invalidate;
		adapterRelease = ctx.llm.registerAdapter([DOUBAO_PROVIDER], adapter);
		directoryRelease = ctx.llm.registerConfigurableProviders([{
			provider: DOUBAO_PROVIDER,
			displayName: DOUBAO_PROVIDER_DISPLAY_NAME,
			settingsNs,
			settingsPath: [],
			declared: false
		}]);
		const checkinTimer = startDoubaoAutoCheckin({ enabled: () => autoCheckinOf(current) });
		stopCheckin = () => checkinTimer.stop();
		ctx.effect(() => disposeProvider);
		invalidate();
		Promise.resolve(fetchQuota()).catch(() => {});
		pruneImageCache().catch(() => {});
		refreshDiscovery().then(() => {
			notifyAdapters();
		}).catch(() => {});
		try {
			discoveryRelease = ctx.llm.registerModelDiscovery((typeof config === "object" && config && config.viaSuite === true) ? settingsNs + ":doubao" : settingsNs, async (request) => {
				if (request.provider !== void 0 && request.provider !== "doubao") return [];
				const catalog = await refreshDiscovery();
				return enabledModelsOf(effectiveIds(current), catalog).map((model) => ({
					id: model.id,
					name: model.name,
					contextWindow: DOUBAO_CONTEXT_WINDOW,
					maxTokens: DOUBAO_MAX_TOKENS,
					inputModalities: supportsImageInput(model.id) ? ["text", "image"] : ["text"]
				}));
			});
		} catch (error) {
			ctx.logger.error("dsh-connect-doubao-plus: model discovery registration failed", error);
		}
		/**
		* Settings presentation, via a NESTED `ctx.inject(['settings'], ...)`.
		*
		* This used to be a soft `ctx.get('settings')` probe at apply time, and that
		* is why this plugin's settings row never existed: `apply` can run BEFORE
		* the settings service is mounted, so the probe returned `undefined` and
		* `configure()` was simply never called — no error, no retry, and the
		* namespace stayed absent from `settings.describe()` while
		* `dsh-connect-trae` and `dsh-connect-workbuddy` were both listed.
		*
		* Both working siblings use an inject child for exactly this reason: the
		* child is held back until the service exists, and re-runs if it is replaced.
		* The soft probe stays only as the fallback for hosts that never provide
		* `settings` at all (that is also why `settings` is not in the top-level
		* `inject`, which would stop `apply` from running entirely).
		*/
		const presentationOwner = ctx.fiber;
		try {
			if (typeof ctx.inject === "function") {
				ctx.inject(["settings"], (settingsCtx) => {
					const child = settingsCtx;
					presentationDiag.injectRan = true;
					presentationDiag.hasSettings = child.settings !== void 0;
					presentationDiag.hasFiber = presentationOwner !== void 0;
					presentationDiag.fiberEntryId = String(presentationOwner?.entry?.options?.id);
					presentationDiag.settingsNs = settingsNs;
					const settings = child.settings;
					if (settings === void 0 || typeof settings.configure !== "function") return;
					const claim = () => {
						presentationDiag.effectRan = true;
						const dispose = typeof config === "object" && config && config.viaSuite === true ? (() => {}) : settings.configure({ auto: false }, presentationOwner);
						presentationDiag.configureRan = true;
						return dispose;
					};
					if (typeof child.effect === "function") child.effect.call(settingsCtx, claim);
					else claim();
				});
				ctx.inject(["configEditor"], (editorCtx) => {
					try {
						const editor = editorCtx;
						const rows = typeof editor.configEditor?.entries === "function" ? editor.configEditor.entries() : void 0;
						if (rows === void 0) {
							presentationDiag.editorError = "configEditor present but no entries()";
							return;
						}
						presentationDiag.editorEntries = rows.map((row) => {
							const config = (row.fiber?.runtime)?.Config;
							const ours = String(row.options?.id) === "dsh-connect-doubao-plus" ? ":ours" : "";
							return `${String(row.options?.id)}@${String(row.fiber?.state)}${config === void 0 ? ":noschema" : ":schema"}${ours}`;
						});
					} catch (error) {
						presentationDiag.editorError = error?.message ?? String(error);
					}
				});
			}
		} catch (error) {
			presentationDiag.error = error?.message ?? String(error);
			ctx.logger.error("dsh-connect-doubao-plus: settings presentation registration failed", error);
		}
		const onSettingsChanged = () => {
			const previousProfile = profileDirOf(current);
			current = withStoredSettings(config);
			if (profileDirOf(current) !== previousProfile) setProfileOverride(profileDirOf(current));
			setEnabledModelIds(effectiveIds(current));
			notifyAdapters();
		};
		try {
			ctx.on("loader/volatile-update", onSettingsChanged);
		} catch {}
		ctx.inject(["webServer"], (webCtx) => {
			const routeCtx = webCtx;
			const routes = [];
			const disposeRoutes = () => {
				for (const release of routes.splice(0).reverse()) try {
					release();
				} catch (error) {
					ctx.logger.error("dsh-connect-doubao-plus: web route disposal failed", error);
				}
			};
			const refreshModels = async () => {
				await refreshDiscovery({ force: true });
			};
			const refreshAfterAccountChange = () => {
				refreshModels().then(notifyAdapters).catch(() => {});
			};
			try {
				routes.push(registerDoubaoQuotaRoute(routeCtx));
				routes.push(registerDoubaoCatalogRoute(routeCtx, {
					modelsProvider: liveModels,
					refreshModels,
					onRefreshed: notifyAdapters
				}));
				routes.push(registerDoubaoSaveRoute(routeCtx, {
					write: writeStoredSetting,
					read: readStoredSettings,
					diagnostics: () => ({
						...presentationDiag,
						pluginName: name
					}),
					onApplied: onSettingsChanged
				}));
				routes.push(registerDoubaoAuthRoute(routeCtx, { onSignedIn: refreshAfterAccountChange }));
				routes.push(registerDoubaoStatsRoute(routeCtx, {
					read: () => shim?.stats() ?? stats.snapshot(0),
					reset: () => stats.reset()
				}));
				routes.push(registerDoubaoAccountsRoute(routeCtx, { onChanged: () => {
					invalidateCheckinCache();
					invalidateQuotaCache();
					invalidateDiscovery();
					refreshAfterAccountChange();
				} }));
				routes.push(registerDoubaoActivityRoute(routeCtx));
				routes.push(registerDoubaoImagegenRoute(routeCtx, {
					status: () => ({
						enabled: shim?.imagesEnabled() === true,
						origin: shim?.baseUrlSync(),
						port: current.imagegenPort,
						restartRequired: current.imagegenPort !== imagegenPortAtStart
					}),
					settings: {
						readKey: () => {
							const raw = readStoredSettings().imagegenToken ?? loaderValue(config.imagegenToken);
							const token = typeof raw === "string" ? raw.trim() : void 0;
							return token === current.imagegenToken && token !== "" ? token : void 0;
						},
						write: (patch) => {
							writeStoredImagegenSettings(patch);
							current = withStoredSettings(config);
						}
					}
				}));
				routes.push(registerDoubaoCheckinRoute(routeCtx, { onClaimed: () => invalidateQuotaCache() }));
				routeCtx.effect(() => disposeRoutes);
			} catch (error) {
				disposeRoutes();
				ctx.logger.error("dsh-connect-doubao-plus: web route registration failed", error);
			}
		});
	} catch (error) {
		ctx.logger.error("dsh-connect-doubao-plus: provider registration failed", error);
		disposeProvider();
	}
}
/**
* The same four fields the entry exports by name.
*
* DSH 0.3 resolves a plugin from the module's default export when one exists,
* and reads the settings schema from `runtime.Config`. A default export that
* omits `Config` therefore made the plugin look schema-less: the model settings
* row vanished even though `settings.configure()` had succeeded.
*/
var src_default = {
	name,
	inject,
	apply,
	Config
};
export { ACCOUNT_ENDPOINT, ACTION_BAR_BRIEF_LIST_ENDPOINT, AUTO_CHECKIN_FIELD, BREAK_STREAM_ENDPOINT, CHAT_AGENT_MODE, CHAT_ENDPOINT, CLIENT_PARAMS, CORE_AUTH_COOKIE_NAMES, CREATION_BLOCK_TYPE, CREDENTIAL_TTL_MS, Config, DEEP_THINK_OFF, DEEP_THINK_ON, DEFAULT_BOT_ID, DEFAULT_REASONING_LEVEL_ID, DISCOVERY_TTL_MS, DOUBAO_ACCOUNTS_PATH, DOUBAO_ACTIVITY_PATH, DOUBAO_AUTH_PATH, DOUBAO_CATALOG_PATH, DOUBAO_CONTEXT_WINDOW, DOUBAO_DEFAULT_MODEL_ID, DOUBAO_ERROR_HINTS, DOUBAO_IMAGEGEN_PATH, DOUBAO_IMAGE_MODEL_ID, DOUBAO_IMAGE_MODEL_NAME, DOUBAO_MAX_TOKENS, DOUBAO_MODELS, DOUBAO_PROVIDER, DOUBAO_PROVIDER_DISPLAY_NAME, DOUBAO_QUOTA_PATH, DOUBAO_REASONING_LEVELS, DOUBAO_SAVE_PATH, DOUBAO_SETTINGS_NS, DOUBAO_SKILLS, DOUBAO_STATS_MAX_SESSIONS, DOUBAO_STATS_PATH, DOUBAO_STREAM_IDLE_TIMEOUT_MS, DOUBAO_UNAVAILABLE_MODELS, DOUBAO_VERSION, DoubaoStatsTracker, DoubaoUpstreamError, ENABLED_MODEL_IDS_FIELD, IMAGEGEN_ALT_PATH, IMAGEGEN_MAX_IMAGES, IMAGEGEN_PATH, IMAGEGEN_PORT_FIELD, IMAGEGEN_TOKEN_FIELD, ImagegenDownloadError, NO_THINKING_MODEL_IDS, PLUGIN_ID, PLUGIN_NAME, PROFILE_DIR_FIELD, PROFILE_ENV, PROJECT_CREATE_ENDPOINT, PROJECT_DELETE_ENDPOINT, PROJECT_ID_FIELD, PROJECT_LIST_ENDPOINT, PROJECT_NAME_FIELD, QUOTA_ENDPOINT, QUOTA_REQUEST_TIMEOUT_MS, QUOTA_TTL_MS, REQUIRED_COOKIE_NAMES, RUNTIME_VERSION, SKILL_CARRIER_MODEL_ID, TASK_AGENT_MODE, TASK_RUNTIME_CLOUD_VM, TASK_RUNTIME_LOCAL_PC, TASK_SANDBOX_AUTH_ALLOW_ALL, TOOL_EMULATION_FIELD, TOOL_FENCE_LANGUAGE, TOOL_LOCAL_ACK_ENDPOINT, TOOL_LOCAL_COMPLETE_ENDPOINT, TOOL_LOCAL_UPLOAD_ENDPOINT, VISION_MODEL_IDS, apply, applyRenewals, applyTaskBookkeeping, assembleReplyText, autoCheckinOf, buildChatBody, buildGeneralTaskParam, buildHeaders, buildPrompt, buildQueryUrl, buildToolContract, chat, classifyDoubaoFailure, clearBrowserCredentials, clearCredentialCache, clearQuarantinedBrowserCredentials, clearRiskCircuit, clearTokenEstimateCache, collectBlocks, consumeStream, createBlockCollectState, createDoubaoAdapter, createDoubaoShim, createProject, dedupeCalls, src_default as default, deleteProject, describeDoubaoFailure, describeProfileLocation, discoverAllCachedModels, discoverDoubaoModels, discoverModels, doubaoCatalogEntries, doubaoQuotaView, downloadImageBytes, effectiveIds, enabledIdsOf, enabledModelsOf, ensureProject, estimateContentTokens, estimateMessageTokens, estimateTextTokens, estimateToolsTokens, evaluateQuotaExhausted, extractModel, extractUserDataDir, fetchAccountIdentity, fetchQuota, findDoubaoModel, findDoubaoUserDataDir, findReasoningLevel, findWindow, fitPromptToByteBudget, formatDuration, hasBrowserCredentials, hasQuarantinedBrowserCredentials, imageToDataItem, imagegenPortOf, imagegenTokenOf, imagegenTokenOk, inject, inputSkillOf, invalidateCredentialCache, invalidateDiscovery, invalidateQuotaCache, invalidateRenewals, isConfigured, isContentModerationNotice, isImagegenPort, isInvalidParamFailure, isKnownModelId, isProjectRejectedFailure, isRetryableFailure, isRiskChallengeFailure, isTaskBookkeeping, isTaskModel, levelIdOf, listDoubaoProfiles, listProjects, liveModels, loadBrowserCredentials, loadDoubaoCredentials, loaderValue, looksLikeProfile, millisUntilReset, name, needDeepThinkValue, normalizeWindow, overflowIfOversized, parseFrames, parseImagesBody, parseToolCalls, peekModels, peekQuota, presentationDiag, probeAccount, profileDirOf, projectIdOf, projectNameOf, quotaAmounts, quotaResetPhrase, reasoningLevelOf, refreshDiscovery, registerDoubaoAccountsRoute, registerDoubaoActivityRoute, registerDoubaoAuthRoute, registerDoubaoCatalogRoute, registerDoubaoCheckinRoute, registerDoubaoImagegenRoute, registerDoubaoQuotaRoute, registerDoubaoSaveRoute, registerDoubaoStatsRoute, remainingTotal, resolveChatUsage, resolveUserProvided, restoreBrowserCredentials, riskCircuitRemainingMs, saveBrowserCredentials, sealAccountSecret, sealAccountSecrets, setActiveCredentialProvider, setProfileOverride, settingsNamespaceOf, sniffImageType, stopGeneration, streamChat, supportsImageInput, supportsReasoning, taskModeEnabled, taskWorkspaceOf, taskWorkspaceOperationsToDshCalls, tokenEstimateCacheSize, toolEmulationOf, toolResultAsText, unsealAccountSecret, unsealAccountSecrets, unsupportedLocalTaskResult, validPrompt, withImagePrefix };
export { readDoubaoCheckin, claimDoubaoCheckin };
