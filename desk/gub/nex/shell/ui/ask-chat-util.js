/* Pure helpers for the Grubbery two-pane AI chat workspace.
 *
 * Served at /apps/grubbery/ask-chat-util.js (and /grubbery/tiles/ask-chat-util.js).
 * No DOM dependencies so every catalog merge, search ranking, model-aware
 * reasoning effort capability check, and conversation/folder transition is
 * directly unit-testable in Node.
 */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.grubberyAskUtil = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function() {
  'use strict';

  var CANONICAL_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
  var EFFORT_RANK = { low: 1, medium: 2, high: 3, xhigh: 4, max: 5 };
  var REASONING_NOTICE = 'Higher reasoning effort may increase response time and credit consumption.';

  var EFFORT_META = {
    low: {
      id: 'low',
      label: 'Low',
      apiValue: 'low',
      hint: 'Faster replies with lighter reasoning and lower credit usage.'
    },
    medium: {
      id: 'medium',
      label: 'Medium',
      apiValue: 'medium',
      hint: 'Balanced reasoning depth, response time, and credit usage.'
    },
    high: {
      id: 'high',
      label: 'High',
      apiValue: 'high',
      hint: 'Deeper reasoning. May increase response time and credit consumption.'
    },
    xhigh: {
      id: 'xhigh',
      label: 'Extra High',
      apiValue: 'xhigh',
      hint: 'Extended reasoning depth. Noticeably higher latency and credit consumption.'
    },
    max: {
      id: 'ultra',
      label: 'Ultra',
      apiValue: 'max',
      hint: 'Maximum supported reasoning effort (maps to max). Highest latency and credit consumption.'
    }
  };

  function cleanStr(v) {
    return typeof v === 'string' ? v.trim() : '';
  }

  function cleanList(arr) {
    if (!Array.isArray(arr)) return [];
    var out = [];
    var seen = Object.create(null);
    for (var i = 0; i < arr.length; i++) {
      var s = cleanStr(arr[i]);
      if (!s || seen[s]) continue;
      seen[s] = true;
      out.push(s);
    }
    return out;
  }

  function lowerList(arr) {
    if (!Array.isArray(arr)) return [];
    var out = [];
    var seen = Object.create(null);
    for (var i = 0; i < arr.length; i++) {
      var s = cleanStr(arr[i]).toLowerCase();
      if (!s || seen[s]) continue;
      seen[s] = true;
      out.push(s);
    }
    return out;
  }

  function parseUsdPerMillionFromPerToken(raw) {
    if (raw == null || raw === '') return null;
    var n = Number(raw);
    if (!isFinite(n) || n < 0) return null;
    return n * 1000000;
  }

  function parseUsdPerMillionFromMicro(raw) {
    if (raw == null || raw === '') return null;
    var n = Number(raw);
    if (!isFinite(n) || n < 0) return null;
    return n / 1000000;
  }

  function isNonChatModel(row) {
    if (!row || typeof row !== 'object') return true;
    var tags = lowerList(row.tags);
    if (tags.indexOf('transcription') >= 0 || tags.indexOf('embedding') >= 0 || tags.indexOf('image-only') >= 0) {
      return true;
    }
    var arch = row.architecture;
    if (arch && typeof arch === 'object') {
      var outMods = lowerList(arch.output_modalities);
      if (outMods.length > 0 && outMods.indexOf('text') < 0) return true;
      var modStr = cleanStr(arch.modality).toLowerCase();
      if (modStr && modStr.indexOf('->') >= 0) {
        var rhs = modStr.split('->')[1] || '';
        if (rhs && rhs.indexOf('text') < 0) return true;
      }
    }
    return false;
  }

  function shortModelLabel(modelOrId) {
    var m = (modelOrId && typeof modelOrId === 'object') ? modelOrId : null;
    if (m && cleanStr(m.name)) return cleanStr(m.name);
    var id = cleanStr(m ? m.id : modelOrId);
    if (!id) return '';
    var slash = id.indexOf('/');
    return slash >= 0 ? id.slice(slash + 1) : id;
  }

  function providerOfModel(modelOrId) {
    var m = (modelOrId && typeof modelOrId === 'object') ? modelOrId : null;
    if (m && cleanStr(m.provider)) return cleanStr(m.provider);
    var id = cleanStr(m ? m.id : modelOrId);
    var slash = id.indexOf('/');
    return slash > 0 ? id.slice(0, slash) : '';
  }

  function formatPriceUsd(usdPerMillion) {
    if (usdPerMillion == null || !isFinite(usdPerMillion)) return '';
    if (usdPerMillion === 0) return '$0';
    if (usdPerMillion < 0.01) return '<$0.01';
    if (usdPerMillion >= 10) return '$' + usdPerMillion.toFixed(0);
    return '$' + usdPerMillion.toFixed(2).replace(/\.00$/, '');
  }

  function formatModelPricing(model) {
    if (!model || typeof model !== 'object') return '';
    var pIn = model.promptUsdPerM;
    var pOut = model.completionUsdPerM;
    if (pIn == null && pOut == null) return '';
    if (pIn === 0 && (pOut === 0 || pOut == null)) return 'Free';
    var a = pIn != null ? formatPriceUsd(pIn) : '?';
    var b = pOut != null ? formatPriceUsd(pOut) : '?';
    return a + ' / ' + b + ' per 1M';
  }

  function formatContextLength(n) {
    var v = Number(n);
    if (!isFinite(v) || v <= 0) return '';
    if (v >= 1000000) return (v / 1000000).toFixed(1).replace(/\.0$/, '') + 'M ctx';
    if (v >= 1000) return Math.round(v / 1000) + 'k ctx';
    return v + ' ctx';
  }

  function normalizeEffortList(raw) {
    if (!Array.isArray(raw)) return null;
    var found = Object.create(null);
    for (var i = 0; i < raw.length; i++) {
      var k = cleanStr(raw[i]).toLowerCase();
      if (k === 'extra_high' || k === 'extra-high') k = 'xhigh';
      if (EFFORT_RANK[k]) found[k] = true;
    }
    var out = [];
    for (var j = 0; j < CANONICAL_EFFORTS.length; j++) {
      if (found[CANONICAL_EFFORTS[j]]) out.push(CANONICAL_EFFORTS[j]);
    }
    return out;
  }

  function inferLevelsForReasoningModel(modelId, hasUnifiedReasoningParam, isOpenRouterRoute) {
    var id = cleanStr(modelId).toLowerCase();
    var slug = id.indexOf('/') >= 0 ? id.slice(id.indexOf('/') + 1) : id;
    if (!slug) return [];

    // xAI Grok 3 Mini only accepts low and high
    if (slug.indexOf('grok-3-mini') >= 0) {
      return ['low', 'high'];
    }

    // Anthropic Claude thinking/adaptive models on OpenRouter support low..max
    if (/^claude-(?:opus|sonnet|haiku)-4(?:[.\-]|$)/.test(slug) ||
        /^claude-3[.\-]7-sonnet/.test(slug)) {
      return (hasUnifiedReasoningParam || isOpenRouterRoute)
        ? ['low', 'medium', 'high', 'xhigh', 'max']
        : ['low', 'medium', 'high'];
    }

    // Google Gemini 2.5 / Gemini 3 thinking models on OpenRouter support low..max
    if (/^gemini-(?:2\.5|3(?:\.[0-9]+)?)(?:[.\-]|$)/.test(slug)) {
      if (slug.indexOf('image') >= 0 || slug.indexOf('tts') >= 0) return [];
      return (hasUnifiedReasoningParam || isOpenRouterRoute)
        ? ['low', 'medium', 'high', 'xhigh', 'max']
        : ['low', 'medium', 'high'];
    }

    // OpenAI GPT-5.2 / 5.3 / 5.4 / Codex support up to xhigh
    if (/^gpt-5\.[2-9]/.test(slug) || /^gpt-5.*codex/.test(slug) || /^codex-/.test(slug)) {
      return ['low', 'medium', 'high', 'xhigh'];
    }

    // Standard OpenAI o-series, GPT-5 base/mini/nano, and other reasoning models
    return ['low', 'medium', 'high'];
  }

  function inferLevelsWithoutSupportedParams(modelId, tags, isOpenRouterRoute) {
    var id = cleanStr(modelId).toLowerCase();
    var slug = id.indexOf('/') >= 0 ? id.slice(id.indexOf('/') + 1) : id;
    if (!slug) return [];

    if (slug.indexOf('grok-3-mini') >= 0) return ['low', 'high'];
    if (/^claude-(?:opus|sonnet)-4(?:[.\-]|$)/.test(slug) ||
        /^claude-haiku-4[.\-]5/.test(slug) ||
        /^claude-3[.\-]7-sonnet/.test(slug)) {
      return isOpenRouterRoute ? ['low', 'medium', 'high', 'xhigh', 'max'] : ['low', 'medium', 'high'];
    }
    if (/^gemini-(?:2\.5|3(?:\.[0-9]+)?)(?:[.\-]|$)/.test(slug) &&
        slug.indexOf('image') < 0 && slug.indexOf('tts') < 0) {
      return isOpenRouterRoute ? ['low', 'medium', 'high', 'xhigh', 'max'] : ['low', 'medium', 'high'];
    }
    if (/^gpt-5\.[2-9]/.test(slug) || /^gpt-5.*codex/.test(slug) || /^codex-/.test(slug)) {
      return ['low', 'medium', 'high', 'xhigh'];
    }
    if (/^(?:o1|o3|o4-mini)(?:[.\-]|$)/.test(slug) || /^gpt-5(?:$|-mini|-nano|-pro)/.test(slug)) {
      return ['low', 'medium', 'high'];
    }
    if (lowerList(tags).indexOf('reasoning') >= 0) {
      return ['low', 'medium', 'high'];
    }
    return [];
  }

  function getReasoningCapabilities(modelEntry, catalogMode) {
    var none = { supported: false, options: [], maxApiEffort: null, notice: '' };
    if (!modelEntry || typeof modelEntry !== 'object' || !cleanStr(modelEntry.id)) return none;

    // Reins provider does not accept chat reasoning effort overrides
    if (cleanStr(modelEntry.providerKind).toLowerCase() === 'reins') return none;

    var isOpenRouterRoute = catalogMode === 'lease' ||
      cleanStr(modelEntry.providerKind).toLowerCase() === 'openrouter' ||
      cleanStr(modelEntry.source).toLowerCase() === 'openrouter' ||
      cleanStr(modelEntry.id).indexOf('/') > 0;

    var apiLevels = null;

    // 1. Explicit effort list exposed by Armillary or provider
    var explicit = normalizeEffortList(
      modelEntry.reasoningEfforts ||
      modelEntry.supportedReasoningEfforts ||
      (modelEntry.reasoning && modelEntry.reasoning.efforts)
    );
    if (explicit !== null) {
      apiLevels = explicit;
    } else if (Array.isArray(modelEntry.supportedParameters)) {
      // 2. Authoritative supported_parameters array from Armillary / OpenRouter /models
      var params = lowerList(modelEntry.supportedParameters);
      var hasReasoning = params.indexOf('reasoning') >= 0;
      var hasReasoningEffort = params.indexOf('reasoning_effort') >= 0;
      if (!hasReasoning && !hasReasoningEffort) {
        return none;
      }
      apiLevels = inferLevelsForReasoningModel(modelEntry.id, hasReasoning, isOpenRouterRoute);
    } else {
      // 3. Fallback when proxy catalog lacks supported_parameters metadata
      apiLevels = inferLevelsWithoutSupportedParams(modelEntry.id, modelEntry.tags, isOpenRouterRoute);
    }

    if (!apiLevels || !apiLevels.length) return none;

    var options = [];
    for (var i = 0; i < apiLevels.length; i++) {
      var lvl = apiLevels[i];
      if (EFFORT_META[lvl]) {
        options.push({
          id: EFFORT_META[lvl].id,
          label: EFFORT_META[lvl].label,
          apiValue: EFFORT_META[lvl].apiValue,
          hint: EFFORT_META[lvl].hint
        });
      }
    }
    if (!options.length) return none;

    var maxApiEffort = apiLevels[apiLevels.length - 1];
    return {
      supported: true,
      options: options,
      maxApiEffort: maxApiEffort,
      notice: REASONING_NOTICE
    };
  }

  function resolveEffortForRequest(uiValue, caps) {
    if (!caps || !caps.supported || !Array.isArray(caps.options) || !caps.options.length) {
      return null;
    }
    var raw = cleanStr(uiValue).toLowerCase();
    if (!raw || raw === 'default') return null;

    if (raw === 'ultra') {
      if (!caps.maxApiEffort) return null;
      var maxOpt = caps.options[caps.options.length - 1];
      return {
        uiId: maxOpt.id,
        apiEffort: caps.maxApiEffort,
        maxApiEffort: caps.maxApiEffort
      };
    }

    for (var i = 0; i < caps.options.length; i++) {
      var opt = caps.options[i];
      if (opt.id === raw || opt.apiValue === raw) {
        return {
          uiId: opt.id,
          apiEffort: opt.apiValue,
          maxApiEffort: caps.maxApiEffort
        };
      }
    }

    // Clamp recognized levels above this model's maximum down to maxApiEffort
    var reqRank = EFFORT_RANK[raw] || 0;
    var maxRank = EFFORT_RANK[caps.maxApiEffort] || 0;
    if (reqRank > 0 && maxRank > 0 && reqRank > maxRank) {
      var topOpt = caps.options[caps.options.length - 1];
      return {
        uiId: topOpt.id,
        apiEffort: caps.maxApiEffort,
        maxApiEffort: caps.maxApiEffort
      };
    }
    return null;
  }

  function mergeModelEntry(target, patch) {
    if (!patch || typeof patch !== 'object') return target;
    if (cleanStr(patch.name) && !target.name) target.name = cleanStr(patch.name);
    if (cleanStr(patch.description) && !target.description) target.description = cleanStr(patch.description);
    if (cleanStr(patch.provider) && !target.provider) target.provider = cleanStr(patch.provider);
    if (cleanStr(patch.providerKind) && !target.providerKind) target.providerKind = cleanStr(patch.providerKind);
    if (patch.isDefault) target.isDefault = true;
    if (patch.configured) target.configured = true;
    if (patch.primary) target.primary = true;
    if (cleanStr(patch.source) && !target.source) target.source = cleanStr(patch.source);
    if (patch.contextLength != null && target.contextLength == null) {
      var cl = Number(patch.contextLength);
      if (isFinite(cl) && cl > 0) target.contextLength = cl;
    }
    if (patch.promptUsdPerM != null && target.promptUsdPerM == null) {
      target.promptUsdPerM = patch.promptUsdPerM;
    }
    if (patch.completionUsdPerM != null && target.completionUsdPerM == null) {
      target.completionUsdPerM = patch.completionUsdPerM;
    }
    if (Array.isArray(patch.roles) && patch.roles.length) {
      target.roles = cleanList((target.roles || []).concat(patch.roles));
    }
    if (Array.isArray(patch.tags) && patch.tags.length) {
      target.tags = cleanList((target.tags || []).concat(patch.tags));
    }
    if (Array.isArray(patch.supportedParameters)) {
      target.supportedParameters = lowerList(patch.supportedParameters);
    }
    if (Array.isArray(patch.reasoningEfforts)) {
      target.reasoningEfforts = patch.reasoningEfforts.slice();
    }
    if (patch.defaultParameters && typeof patch.defaultParameters === 'object') {
      target.defaultParameters = patch.defaultParameters;
    }
    return target;
  }

  function normalizeArmillaryCatalog(localDoc, apiCatalogRows, upstreamDoc, statusFallback) {
    var local = (localDoc && typeof localDoc === 'object') ? localDoc : {};
    var st = (statusFallback && typeof statusFallback === 'object') ? statusFallback : {};
    var mode = cleanStr(local.mode || st.mode) || 'none';
    var vendor = cleanStr(local.vendor || st.vendor);
    var defaultModel = cleanStr(local.default_model || st.model);
    var openrouterUpstream = !!local.openrouter_upstream || mode === 'lease';
    var canSearchUpstream = !!local.can_search_upstream;

    var byId = Object.create(null);
    var primaryOrder = [];
    var additionalOrder = [];

    function upsert(id, patch, isPrimary) {
      var key = cleanStr(id);
      if (!key) return null;
      var entry = byId[key];
      if (!entry) {
        entry = {
          id: key,
          name: '',
          description: '',
          provider: providerOfModel(key),
          providerKind: '',
          isDefault: false,
          configured: false,
          primary: false,
          source: isPrimary ? 'armillary' : (openrouterUpstream ? 'openrouter' : 'armillary'),
          roles: [],
          tags: [],
          contextLength: null,
          promptUsdPerM: null,
          completionUsdPerM: null,
          supportedParameters: null,
          reasoningEfforts: null,
          defaultParameters: null
        };
        byId[key] = entry;
        if (isPrimary) primaryOrder.push(key);
        else additionalOrder.push(key);
      } else if (isPrimary && !entry.primary) {
        primaryOrder.push(key);
        var aIdx = additionalOrder.indexOf(key);
        if (aIdx >= 0) additionalOrder.splice(aIdx, 1);
      }
      mergeModelEntry(entry, patch);
      if (isPrimary) {
        entry.primary = true;
        entry.configured = true;
      }
      return entry;
    }

    // 1. Armillary default model (never hardcoded)
    if (defaultModel) {
      upsert(defaultModel, { isDefault: true, configured: true, primary: true, roles: ['default'] }, true);
    }

    // 2. Local Armillary configured models from GET /apps/grubbery/helper/models
    var localModels = Array.isArray(local.models) ? local.models : [];
    for (var i = 0; i < localModels.length; i++) {
      var lm = localModels[i];
      if (!lm || typeof lm !== 'object' || isNonChatModel(lm)) continue;
      upsert(lm.id, {
        name: lm.name,
        provider: lm.provider,
        providerKind: lm.provider_kind,
        isDefault: !!lm.is_default || cleanStr(lm.id) === defaultModel,
        configured: true,
        primary: true,
        source: 'armillary',
        roles: lm.roles,
        tags: lm.tags,
        promptUsdPerM: parseUsdPerMillionFromMicro(lm.in),
        completionUsdPerM: parseUsdPerMillionFromMicro(lm.out),
        supportedParameters: Array.isArray(lm.supported_parameters) ? lm.supported_parameters : null,
        reasoningEfforts: Array.isArray(lm.reasoning_efforts) ? lm.reasoning_efforts : null
      }, true);
    }

    // 3. Live Armillary /apps/armillary/api/catalog rows (enabled chat models)
    var catRows = Array.isArray(apiCatalogRows) ? apiCatalogRows : [];
    for (var j = 0; j < catRows.length; j++) {
      var cr = catRows[j];
      if (!cr || typeof cr !== 'object') continue;
      if (cr.enabled === false) continue;
      if (isNonChatModel(cr)) continue;
      upsert(cr.id, {
        name: cr.name,
        provider: cr.provider,
        isDefault: cleanStr(cr.id) === defaultModel,
        configured: true,
        primary: true,
        source: 'armillary',
        tags: cr.tags,
        promptUsdPerM: parseUsdPerMillionFromMicro(cr.in),
        completionUsdPerM: parseUsdPerMillionFromMicro(cr.out),
        supportedParameters: Array.isArray(cr.supported_parameters) ? cr.supported_parameters : null,
        reasoningEfforts: Array.isArray(cr.reasoning_efforts) ? cr.reasoning_efforts : null
      }, true);
    }

    // 4. Live upstream /models from Armillary's base_url (OpenRouter lease or Armillary /v1/models)
    var upstreamRows = [];
    if (Array.isArray(upstreamDoc)) upstreamRows = upstreamDoc;
    else if (upstreamDoc && Array.isArray(upstreamDoc.data)) upstreamRows = upstreamDoc.data;

    for (var k = 0; k < upstreamRows.length; k++) {
      var ur = upstreamRows[k];
      if (!ur || typeof ur !== 'object') continue;
      var uid = cleanStr(ur.id);
      if (!uid) continue;
      if (isNonChatModel(ur)) {
        // If a primary model was somehow non-chat, leave it; skip adding non-chat as additional
        if (!byId[uid]) continue;
      }
      var pricing = (ur.pricing && typeof ur.pricing === 'object') ? ur.pricing : {};
      var pIn = parseUsdPerMillionFromPerToken(pricing.prompt);
      var pOut = parseUsdPerMillionFromPerToken(pricing.completion);
      var isAlreadyPrimary = !!(byId[uid] && byId[uid].primary);
      // In proxy mode (not OpenRouter lease), Armillary's /v1/models lists enabled primary models
      var addAsPrimary = isAlreadyPrimary || (!openrouterUpstream && mode === 'proxy');
      upsert(uid, {
        name: cleanStr(ur.name),
        description: cleanStr(ur.description),
        provider: cleanStr(ur.owned_by) || providerOfModel(uid),
        providerKind: openrouterUpstream ? 'openrouter' : '',
        isDefault: uid === defaultModel,
        source: isAlreadyPrimary ? 'armillary' : (openrouterUpstream ? 'openrouter' : 'armillary'),
        tags: ur.tags,
        contextLength: ur.context_length != null ? ur.context_length : ur.top_provider && ur.top_provider.context_length,
        promptUsdPerM: pIn,
        completionUsdPerM: pOut,
        supportedParameters: Array.isArray(ur.supported_parameters) ? ur.supported_parameters : null,
        reasoningEfforts: Array.isArray(ur.reasoning_efforts || ur.supported_reasoning_efforts)
          ? (ur.reasoning_efforts || ur.supported_reasoning_efforts)
          : null,
        defaultParameters: (ur.default_parameters && typeof ur.default_parameters === 'object') ? ur.default_parameters : null
      }, addAsPrimary);
    }

    var primaryModels = primaryOrder.map(function(id) { return byId[id]; }).filter(Boolean);
    var additionalModels = additionalOrder.map(function(id) { return byId[id]; }).filter(Boolean);

    // Ensure Armillary's default model is always first in primaryModels
    primaryModels.sort(function(a, b) {
      if (a.isDefault && !b.isDefault) return -1;
      if (!a.isDefault && b.isDefault) return 1;
      var aRole = (a.roles && a.roles.length) ? 0 : 1;
      var bRole = (b.roles && b.roles.length) ? 0 : 1;
      if (aRole !== bRole) return aRole - bRole;
      return a.id.localeCompare(b.id);
    });

    additionalModels.sort(function(a, b) {
      return a.id.localeCompare(b.id);
    });

    return {
      mode: mode,
      vendor: vendor,
      defaultModel: defaultModel,
      canSearchUpstream: canSearchUpstream,
      openrouterUpstream: openrouterUpstream,
      upstreamLoaded: upstreamRows.length > 0,
      primaryModels: primaryModels,
      additionalModels: additionalModels,
      allModels: primaryModels.concat(additionalModels),
      byId: byId
    };
  }

  function scoreModelMatch(model, words, fullQuery) {
    var id = cleanStr(model.id).toLowerCase();
    var name = cleanStr(model.name).toLowerCase();
    var prov = cleanStr(model.provider).toLowerCase();
    var roles = lowerList(model.roles).join(' ');
    var tags = lowerList(model.tags).join(' ');
    var hay = id + ' ' + name + ' ' + prov + ' ' + roles + ' ' + tags;

    for (var i = 0; i < words.length; i++) {
      if (hay.indexOf(words[i]) < 0) return -1;
    }

    var score = 0;
    if (id === fullQuery || name === fullQuery) score += 1000;
    else if (id.indexOf(fullQuery) === 0 || name.indexOf(fullQuery) === 0) score += 600;
    else if (shortModelLabel(model).toLowerCase().indexOf(fullQuery) === 0) score += 500;
    else if (id.indexOf(fullQuery) >= 0) score += 300;
    else if (name.indexOf(fullQuery) >= 0) score += 250;
    else score += 120;

    if (model.isDefault) score += 40;
    else if (model.primary) score += 20;
    return score;
  }

  function searchModels(catalog, query, opts) {
    var cat = catalog || { primaryModels: [], additionalModels: [] };
    var q = cleanStr(query).toLowerCase();
    var limit = (opts && Number(opts.limit) > 0) ? Number(opts.limit) : 60;
    var browseAll = !!(opts && opts.browseAll);

    if (!q) {
      return {
        query: '',
        primary: (cat.primaryModels || []).slice(),
        additional: browseAll ? (cat.additionalModels || []).slice(0, limit) : [],
        additionalTotal: (cat.additionalModels || []).length
      };
    }

    var words = q.split(/\s+/).filter(Boolean);
    var rank = function(list) {
      var scored = [];
      for (var i = 0; i < list.length; i++) {
        var s = scoreModelMatch(list[i], words, q);
        if (s >= 0) scored.push({ m: list[i], s: s });
      }
      scored.sort(function(a, b) {
        if (b.s !== a.s) return b.s - a.s;
        return a.m.id.localeCompare(b.m.id);
      });
      return scored.map(function(x) { return x.m; });
    };

    var pMatches = rank(cat.primaryModels || []);
    var aMatches = rank(cat.additionalModels || []);
    return {
      query: q,
      primary: pMatches,
      additional: aMatches.slice(0, limit),
      additionalTotal: aMatches.length
    };
  }

  function generateId(prefix) {
    var pre = cleanStr(prefix).replace(/[^a-zA-Z0-9_-]/g, '') || 'id';
    var ts = Date.now().toString(36);
    var rnd = Math.floor(Math.random() * 0x1000000).toString(36);
    return pre + '-' + ts + '-' + rnd;
  }

  function deriveConversationTitle(prompt) {
    var s = String(prompt == null ? '' : prompt)
      .replace(/[\u0000-\u001f]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!s) return 'New chat';
    var chars = Array.from(s);
    if (chars.length <= 56) return s;
    var cut = chars.slice(0, 56).join('');
    var sp = cut.lastIndexOf(' ');
    if (sp > 28) cut = cut.slice(0, sp);
    return cut.trim() + '\u2026';
  }

  function createConversation(opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var now = typeof o.now === 'number' ? o.now : Date.now();
    return {
      id: cleanStr(o.id) || generateId('chat'),
      title: cleanStr(o.title) || 'New chat',
      folder_id: cleanStr(o.folderId || o.folder_id),
      model: cleanStr(o.model),
      reasoning_effort: cleanStr(o.reasoningEffort || o.reasoning_effort),
      created_at: now,
      updated_at: now,
      usage: { prompt: 0, completion: 0, total: 0, estimated: false, turns: 0 },
      turns: Array.isArray(o.turns) ? o.turns.slice() : []
    };
  }

  function normalizeStore(raw) {
    var src = (raw && typeof raw === 'object') ? raw : {};
    var rawFolders = Array.isArray(src.folders) ? src.folders : [];
    var folders = [];
    var folderSeen = Object.create(null);
    for (var i = 0; i < rawFolders.length; i++) {
      var f = rawFolders[i];
      if (!f || typeof f !== 'object') continue;
      var fid = cleanStr(f.id);
      var fname = cleanStr(f.name);
      if (!fid || !fname || folderSeen[fid]) continue;
      folderSeen[fid] = true;
      folders.push({
        id: fid,
        name: fname.slice(0, 64),
        created_at: Number(f.created_at) || 0
      });
    }

    var rawConvs = Array.isArray(src.conversations) ? src.conversations : [];
    var conversations = [];
    var convSeen = Object.create(null);
    for (var j = 0; j < rawConvs.length; j++) {
      var c = rawConvs[j];
      if (!c || typeof c !== 'object') continue;
      var cid = cleanStr(c.id);
      if (!cid || convSeen[cid]) continue;
      convSeen[cid] = true;
      var cfid = cleanStr(c.folder_id);
      if (cfid && !folderSeen[cfid]) cfid = '';
      var u = (c.usage && typeof c.usage === 'object') ? c.usage : {};
      var turns = Array.isArray(c.turns) ? c.turns.filter(function(t) {
        if (!t || typeof t !== 'object') return false;
        if (t.role !== 'user' && t.role !== 'assistant') return false;
        if (t.streaming && !t.content) return false;
        return !!(t.content || t.error);
      }).map(function(t) {
        var copy = Object.assign({}, t);
        delete copy.streaming;
        delete copy.thinking;
        copy.content = typeof copy.content === 'string' ? copy.content : '';
        if (copy.reasoning_effort !== undefined) {
          copy.reasoning_effort = cleanStr(copy.reasoning_effort);
          if (!copy.reasoning_effort) delete copy.reasoning_effort;
        }
        return copy;
      }) : [];
      conversations.push({
        id: cid,
        title: cleanStr(c.title) || 'New chat',
        folder_id: cfid,
        model: cleanStr(c.model),
        reasoning_effort: cleanStr(c.reasoning_effort),
        private_read: !!c.private_read,
        created_at: Number(c.created_at) || 0,
        updated_at: Number(c.updated_at) || Number(c.created_at) || 0,
        usage: {
          prompt: Number(u.prompt) || 0,
          completion: Number(u.completion) || 0,
          total: Number(u.total) || 0,
          estimated: !!u.estimated,
          turns: Number(u.turns) || 0
        },
        turns: turns
      });
    }

    conversations.sort(function(a, b) {
      if (b.updated_at !== a.updated_at) return b.updated_at - a.updated_at;
      return a.id.localeCompare(b.id);
    });

    return {
      version: 1,
      folders: folders,
      conversations: conversations
    };
  }

  function conversationMatchesQuery(conv, q) {
    if (!q) return true;
    if (cleanStr(conv.title).toLowerCase().indexOf(q) >= 0) return true;
    if (cleanStr(conv.model).toLowerCase().indexOf(q) >= 0) return true;
    var turns = Array.isArray(conv.turns) ? conv.turns : [];
    for (var i = 0; i < turns.length; i++) {
      if (cleanStr(turns[i] && turns[i].content).toLowerCase().indexOf(q) >= 0) return true;
    }
    return false;
  }

  function groupConversationsByFolder(store, query) {
    var st = normalizeStore(store);
    var q = cleanStr(query).toLowerCase();
    var byFolder = Object.create(null);
    var unfiled = [];
    var totalMatches = 0;

    for (var i = 0; i < st.conversations.length; i++) {
      var c = st.conversations[i];
      if (!conversationMatchesQuery(c, q)) continue;
      totalMatches++;
      if (c.folder_id) {
        if (!byFolder[c.folder_id]) byFolder[c.folder_id] = [];
        byFolder[c.folder_id].push(c);
      } else {
        unfiled.push(c);
      }
    }

    var folderGroups = [];
    for (var j = 0; j < st.folders.length; j++) {
      var f = st.folders[j];
      var list = byFolder[f.id] || [];
      if (q && !list.length && f.name.toLowerCase().indexOf(q) < 0) continue;
      folderGroups.push({ folder: f, conversations: list });
    }

    return {
      folders: folderGroups,
      unfiled: unfiled,
      totalMatches: totalMatches,
      totalConversations: st.conversations.length
    };
  }

  function formatRelativeTime(ts, nowMs) {
    var t = Number(ts);
    if (!isFinite(t) || t <= 0) return '';
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    var diff = Math.max(0, Math.floor((now - t) / 1000));
    if (diff < 45) return 'now';
    if (diff < 3600) return Math.floor(diff / 60) + 'm';
    if (diff < 86400) return Math.floor(diff / 3600) + 'h';
    if (diff < 86400 * 7) return Math.floor(diff / 86400) + 'd';
    try {
      return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch (e) {
      return '';
    }
  }

  return {
    CANONICAL_EFFORTS: CANONICAL_EFFORTS,
    REASONING_NOTICE: REASONING_NOTICE,
    shortModelLabel: shortModelLabel,
    providerOfModel: providerOfModel,
    formatModelPricing: formatModelPricing,
    formatContextLength: formatContextLength,
    isNonChatModel: isNonChatModel,
    normalizeArmillaryCatalog: normalizeArmillaryCatalog,
    searchModels: searchModels,
    getReasoningCapabilities: getReasoningCapabilities,
    resolveEffortForRequest: resolveEffortForRequest,
    generateId: generateId,
    deriveConversationTitle: deriveConversationTitle,
    createConversation: createConversation,
    normalizeStore: normalizeStore,
    groupConversationsByFolder: groupConversationsByFolder,
    formatRelativeTime: formatRelativeTime
  };
});
