import { G as DOUBAO_STREAM_IDLE_TIMEOUT_MS, K as MAX_IMAGE_BYTES } from "./doubao-status-DG-NtCM6.js";
import { An as DOUBAO_PROVIDER_DISPLAY_NAME, Cn as DOUBAO_CONTEXT_WINDOW, Dn as DOUBAO_MAX_TOKENS, On as DOUBAO_MODELS, Qn as supportsImageInput, Un as enabledModelsOf, Yn as levelIdOf, jn as DOUBAO_REASONING_LEVELS, kn as DOUBAO_PROVIDER } from "./doubao-store-DbiU0J_C.js";
import { createProvider } from "@earendil-works/pi-ai";
import { openAICompletionsApi } from "@earendil-works/pi-ai/api/openai-completions.lazy";
import { resolveRetryPolicy } from "@deepseek-ai/dsh-llm";
import { PiAiAdapter } from "@deepseek-ai/dsh-llm-pi-ai";
// \0rolldown/runtime.js
var __defProp = Object.defineProperty;
var __exportAll = (all, no_symbols) => {
	let target = {};
	for (var name in all) __defProp(target, name, {
		get: all[name],
		enumerable: true
	});
	if (!no_symbols) __defProp(target, Symbol.toStringTag, { value: "Module" });
	return target;
};
// src/doubao-adapter.ts
/**
* The Doubao pi-ai provider, registered into the Harness LLM seam.
*
* Assembly follows the public `dsh-llm-pi-ai` extension points, as used by
* `dsh-connect-workbuddy`:
*
*   createProvider(...)  ->  a pi-ai Provider whose models all point at the
*                           loopback shim's OpenAI-shaped surface
*   PiAiAdapter          ->  the Harness-facing adapter built from a resolved
*                           provider profile
*
* The shim (not this file) owns the Doubao dialect and all inbound hardening;
* this module only decides what the picker shows and how failures are labelled.
*
* 参考：corrinehu/dsh-workbuddy-connect（MIT，Copyright (c) 2026 Corrine Hu）
*   — pi-ai provider 的装配方式（createProvider + openAICompletionsApi +
*     inert auth plane + 用 shim 的进程内 secret 作为 apiKey）由该项目实现。
*
* @module dsh-connect-doubao-plus/adapter
*/
var doubao_adapter_exports = /* @__PURE__ */ __exportAll({ createDoubaoAdapter: () => createDoubaoAdapter });
/**
* Inert pi-ai auth plane.
*
* The Doubao route authenticates only through the shim's per-process shared
* secret (resolved as the OpenAI apiKey) plus the cookie jar the shim reads
* from the local profile. pi-ai's own credential lifecycle and ambient
* discovery must never manufacture a credential here.
*/
const INERT_AUTH = {
	credentials: {
		async read() {},
		async list() {
			return [];
		},
		async modify() {
			throw new Error("dsh-connect-doubao-plus: the doubao route has no pi-ai credential lifecycle");
		},
		async delete() {}
	},
	authContext: {
		async env() {},
		async fileExists() {
			return false;
		}
	}
};
/** No per-token pricing is knowable for a subscription quota; report zero. */
const NO_COST = {
	input: 0,
	output: 0,
	cacheRead: 0,
	cacheWrite: 0
};
const REQUEST_IMAGE_BUDGETS = {
	maxRequestImageBytes: 24 * Math.ceil(MAX_IMAGE_BYTES / 3),
	maxRequestImages: 6,
	imageOffloadCountQuantum: 1,
	requestImageBudgetCount: 6,
	requestImagePixelBudget: 4194304,
	maxImageBytes: MAX_IMAGE_BYTES
};
/**
* Thinking level map for an entry.
*
* The map is a TRANSLATION, not a passthrough: pi-ai spells levels OpenAI's way
* (`minimal`, `low`, `medium`, `high`) while Doubao publishes only 低 / 中 / 高.
* Doubao's own ids are sent as the values so the shim can hand them straight to
* `streamChat` without a second lookup — see `toDoubaoLevel` in the shim.
*
* Doubao has no "off": the weakest published level is 低, so `off` maps to it
* rather than to nothing. A model that declares no reasoning pins every level,
* so the picker cannot request thinking from a route that will not honour it.
*/
function thinkingLevelMap(info) {
	const levels = [
		"minimal",
		"low",
		"medium",
		"high",
		"xhigh",
		"max"
	];
	if (!info.reasoning) return Object.fromEntries([...levels, "off"].map((level) => [level, null]));
	const rungs = ladderOf(info);
	const weakest = levelIdOf(rungs[0]);
	const pick = (index) => {
		const rung = rungs[Math.min(index, rungs.length - 1)];
		return rung === void 0 ? weakest : levelIdOf(rung);
	};
	return {
		minimal: weakest,
		low: pick(0),
		medium: rungs.length >= 2 ? pick(1) : null,
		high: pick(rungs.length - 1),
		...rungs.length >= 4 ? { xhigh: pick(3) } : { xhigh: null },
		...rungs.length >= 5 ? { max: pick(4) } : { max: null },
		off: weakest
	};
}
/**
* The wire ordinals a model offers, weakest first.
*
* Falls back to the catalog-wide ladder for models whose source does not state
* one (the IndexedDB cache, and the static catalog itself).
*/
function ladderOf(info) {
	const declared = (info.reasoningOptions ?? []).map((option) => option.level).filter((level) => Number.isFinite(level));
	const rungs = declared.length > 0 ? declared : DOUBAO_REASONING_LEVELS.filter((level) => level.verified).map((level) => level.level);
	return [...new Set(rungs)];
}
/** Build one pi-ai model descriptor pointing at the loopback shim. */
function toPiModel(info, baseUrl, providerId) {
	const levels = thinkingLevelMap(info);
	return {
		id: info.id,
		name: info.name,
		api: "openai-completions",
		provider: providerId,
		baseUrl,
		input: supportsImageInput(info.id) ? ["text", "image"] : ["text"],
		cost: NO_COST,
		contextWindow: DOUBAO_CONTEXT_WINDOW,
		maxTokens: DOUBAO_MAX_TOKENS,
		reasoning: info.reasoning,
		thinkingLevelMap: levels,
		compat: { supportsReasoningEffort: info.reasoning }
	};
}
/**
* Assemble the adapter.
*
* Every model's `baseUrl` is re-resolved per read so the shim's ephemeral port
* applies from the first snapshot after startup.
*/
function createDoubaoAdapter(options) {
	const { shim } = options;
	const providerId = DOUBAO_PROVIDER;
	const providerName = DOUBAO_PROVIDER_DISPLAY_NAME;
	/**
	* Which catalog ids are currently in force, or undefined for "never
	* configured" (serve everything). An empty array is a real selection —
	* "the user ticked none" — and serves nothing. Updated by
	* {@link setEnabledModelIds} when the user saves a different checklist
	* selection.
	*/
	let enabledIds = options.enabledModelIds;
	let syncBaseUrl = shim.baseUrlSync();
	if (syncBaseUrl === void 0) shim.baseUrl().then((resolved) => {
		syncBaseUrl = resolved;
		profiles = /* @__PURE__ */ new Map([[providerId, profile]]);
		options.onBaseUrlReady?.();
	}).catch(() => {});
	let modelCache;
	const buildModels = () => {
		const address = syncBaseUrl;
		if (address === void 0) return [];
		const baseUrl = `${address}/v1`;
		const catalog = (options.modelsProvider ?? (() => DOUBAO_MODELS))();
		const cached = modelCache;
		if (cached !== void 0 && cached.address === address && cached.catalog === catalog) return cached.models;
		const models = enabledModelsOf(enabledIds, catalog).map((info) => toPiModel(info, baseUrl, providerId));
		modelCache = {
			address,
			catalog,
			models
		};
		return models;
	};
	const provider = {
		...createProvider({
			id: providerId,
			name: providerName,
			auth: { apiKey: {
				name: "Doubao loopback shim secret",
				async resolve({ credential }) {
					const apiKey = credential?.key;
					return apiKey === void 0 || apiKey.length === 0 ? void 0 : {
						auth: { apiKey },
						source: "Doubao"
					};
				}
			} },
			models: buildModels(),
			api: openAICompletionsApi()
		}),
		getModels: buildModels,
		getAllModels: buildModels
	};
	const profile = {
		provider: providerId,
		displayName: providerName,
		streamIdleTimeoutMs: DOUBAO_STREAM_IDLE_TIMEOUT_MS,
		retryPolicy: resolveRetryPolicy({
			mode: "normal",
			maxRetries: 0
		}, "dsh-connect-doubao-plus retryPolicy"),
		configuredMaxTokens: /* @__PURE__ */ new Map(),
		modelErrors: /* @__PURE__ */ new Map(),
		...REQUEST_IMAGE_BUDGETS,
		piProvider: provider
	};
	let profiles = /* @__PURE__ */ new Map([[providerId, profile]]);
	return {
		adapter: new PiAiAdapter({
			profiles: () => profiles,
			auth: INERT_AUTH,
			...options.resolveAttachments && { resolveAttachments: options.resolveAttachments },
			resolveApiKey: async () => shim.token()
		}),
		invalidate: () => {
			syncBaseUrl ??= shim.baseUrlSync();
			profiles = /* @__PURE__ */ new Map([[providerId, profile]]);
		},
		setEnabledModelIds: (ids) => {
			enabledIds = ids;
			modelCache = void 0;
			syncBaseUrl ??= shim.baseUrlSync();
			profiles = /* @__PURE__ */ new Map([[providerId, profile]]);
		}
	};
}
export { doubao_adapter_exports as n, createDoubaoAdapter as t };
