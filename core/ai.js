'use strict';
// ══════════════════════════════════
// IA (Anthropic) — o ÚNICO lugar do app que fala com a API.
//   · modelo, preço e texto de custo saem das constantes abaixo (a UI nunca escreve preço à mão)
//   · nada é enviado sem consentimento explícito (core/privacy.js)
//   · erro de verdade vira mensagem de verdade: chave inválida, sem crédito, limite, sobrecarga, offline
// A chave fica só neste aparelho (localStorage) e vai direto do navegador para a Anthropic.
// ══════════════════════════════════
// ── MODELO: para trocar, mude só este bloco ──
// Haiku 4.5: modelo econômico para chat de app. IDs e preços: https://docs.anthropic.com/en/docs/about-claude/models
const AI_MODEL = 'claude-haiku-4-5';
const AI_MODEL_LABEL = 'Claude Haiku 4.5';
const AI_PRICE_USD_PER_MTOK = { input: 1, output: 5 };       // preço de tabela do AI_MODEL (US$ por milhão de tokens)
// O que o modelo aceita no pedido. Haiku 4.5 recusa output_config.effort e não usa modelo de reserva.
const AI_MODEL_CAPS = { effort: false, fallbacks: false };
const AI_DEFAULT_MAX_TOKENS = 4096;    // teto da resposta; o tamanho desejado é pedido no prompt
// ── fim do bloco do modelo ──
const AI_API_URL = 'https://api.anthropic.com/v1/messages';
const AI_API_VERSION = '2023-06-01';
const AI_FALLBACK_BETA = 'server-side-fallback-2026-07-01';  // só usado quando AI_MODEL_CAPS.fallbacks é true
const AI_TIMEOUT_MS = 120000;

function AiError(code, message, status) {
  const e = new Error(message || code);
  e.name = 'AiError'; e.code = code; e.status = status || 0; e.isAiError = true;
  return e;
}
function isAiError(e) { return !!(e && e.isAiError); }

// Resposta HTTP de erro da API → AiError com um código estável.
function aiErrorFromResponse(status, body) {
  const err = (body && body.error) || {};
  const type = String(err.type || '');
  const msg = String(err.message || '');
  let code = 'server';
  if (status === 401 || type === 'authentication_error') code = 'auth';
  else if (status === 402 || type === 'billing_error') code = 'billing';
  else if (status === 403 || type === 'permission_error') code = 'permission';
  else if (status === 404 || type === 'not_found_error') code = 'model';
  else if (status === 413 || type === 'request_too_large') code = 'too_large';
  else if (status === 429 || type === 'rate_limit_error') code = 'rate_limit';
  else if (status === 529 || type === 'overloaded_error') code = 'overloaded';
  else if (status === 400 || type === 'invalid_request_error') code = /credit balance|billing/i.test(msg) ? 'billing' : 'bad_request';
  return AiError(code, msg || ('HTTP ' + status), status);
}

// Texto que o usuário lê. Nunca inclui a chave nem o corpo bruto do erro.
function aiErrorText(e) {
  const c = isAiError(e) ? e.code : 'unknown';
  const T = {
    no_key: 'A IA está desligada. Cadastre sua chave da Anthropic em Perfil para usar.',
    no_consent: 'A IA só funciona depois que você autoriza o envio dos dados. Nada foi enviado.',
    offline: 'Sem internet agora. O resto do app continua funcionando; tente a IA de novo quando a conexão voltar.',
    network: 'Não consegui falar com a Anthropic. Confira a internet e tente de novo.',
    timeout: 'A resposta demorou demais e foi cancelada. Tente de novo.',
    auth: 'A chave da Anthropic foi recusada. Confira se ela está certa e ativa em Perfil.',
    billing: 'Sua conta da Anthropic está sem crédito ou com problema de pagamento. Resolva em console.anthropic.com e tente de novo.',
    permission: 'Esta chave não tem permissão para usar o modelo. Confira as permissões da chave no console da Anthropic.',
    model: 'O modelo de IA configurado no app não está disponível para esta chave.',
    too_large: 'A mensagem ficou grande demais. Se for foto, tente uma imagem menor.',
    rate_limit: 'Limite de uso da sua conta atingido. Espere um minuto e tente de novo.',
    overloaded: 'A Anthropic está sobrecarregada agora. Tente de novo em instantes.',
    server: 'A Anthropic respondeu com erro. Tente de novo em instantes.',
    bad_request: 'A Anthropic não aceitou o pedido. Tente reformular.',
    refusal: 'A IA preferiu não responder a esse pedido. Tente reformular.',
    truncated: 'A resposta foi cortada antes de terminar. Tente pedir algo mais curto.',
    empty: 'A IA respondeu vazio. Tente de novo.',
    bad_json: 'A IA respondeu fora do formato esperado. Tente de novo.',
  };
  return T[c] || 'Algo deu errado com a IA. Tente de novo.';
}

// Junta os blocos de texto da resposta (ignora blocos de raciocínio e de fallback).
function aiExtractText(data) {
  const blocks = (data && Array.isArray(data.content)) ? data.content : [];
  return blocks.filter(b => b && b.type === 'text' && typeof b.text === 'string').map(b => b.text).join('\n').trim();
}

// JSON pedido no prompt: aceita cerca de código e texto em volta; lança AiError('bad_json') se não houver objeto.
function aiParseJson(text) {
  let s = String(text || '').trim().replace(/^```[a-z]*\s*/i, '').replace(/\s*```$/, '').trim();
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) throw AiError('bad_json', 'sem objeto JSON');
  try { const v = JSON.parse(s.slice(a, b + 1)); if (v && typeof v === 'object') return v; } catch (e) {}
  throw AiError('bad_json', 'JSON inválido');
}

function aiCostUSD(usage) {
  const u = usage || {};
  const inTok = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);
  return (inTok * AI_PRICE_USD_PER_MTOK.input + (u.output_tokens || 0) * AI_PRICE_USD_PER_MTOK.output) / 1e6;
}

// Texto de custo mostrado na UI: sempre derivado do modelo e do preço acima.
function aiCostNote() {
  // mensagem típica do coach: cerca de 2 mil tokens de entrada e 1 mil de saída
  const cents = aiCostUSD({ input_tokens: 2000, output_tokens: 1000 }) * 100;
  let cost;
  if (cents < 1.5) cost = 'cerca de 1 centavo de dólar por mensagem';
  else { const lo = Math.max(1, Math.round(cents / 2)), hi = Math.max(lo + 1, Math.round(cents * 1.5)); cost = 'de ' + lo + ' a ' + hi + ' centavos de dólar por mensagem'; }
  return 'Modelo: ' + AI_MODEL_LABEL + '. Custo aproximado: ' + cost + ', cobrado direto na sua conta da Anthropic. A chave fica só neste aparelho.';
}

let _aiFallbacksOn = AI_MODEL_CAPS.fallbacks;   // desligado na sessão se a API ou o navegador recusarem o recurso

function _aiBody(o, withFallbacks) {
  const body = {
    model: AI_MODEL,
    max_tokens: o.maxTokens || AI_DEFAULT_MAX_TOKENS,
    messages: o.messages,
  };
  if (AI_MODEL_CAPS.effort) body.output_config = { effort: o.effort || 'low' };
  if (o.system) body.system = o.system;
  if (withFallbacks) body.fallbacks = 'default';
  return body;
}

async function _aiPost(o, withFallbacks) {
  const headers = {
    'Content-Type': 'application/json',
    'x-api-key': D.apiKey,
    'anthropic-version': AI_API_VERSION,
    'anthropic-dangerous-direct-browser-access': 'true',
  };
  if (withFallbacks) headers['anthropic-beta'] = AI_FALLBACK_BETA;
  const ctl = (typeof AbortController === 'function') ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), AI_TIMEOUT_MS) : null;
  let res;
  try {
    res = await fetch(AI_API_URL, { method: 'POST', headers, body: JSON.stringify(_aiBody(o, withFallbacks)), signal: ctl ? ctl.signal : undefined });
  } catch (e) {
    throw AiError((e && e.name === 'AbortError') ? 'timeout' : 'network', String((e && e.message) || e));
  } finally { if (timer) clearTimeout(timer); }
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  if (!res.ok) throw aiErrorFromResponse(res.status, data);
  return data;
}

// Uma pergunta à IA. Devolve { text, usage, stop, model } ou lança AiError.
//   o = { system, messages, maxTokens, effort: 'low'|'medium'|'high' }
async function askClaude(o) {
  if (!D.apiKey) throw AiError('no_key');
  if (!(await ensureConsent('ai'))) throw AiError('no_consent');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw AiError('offline');
  let data;
  try {
    data = await _aiPost(o, _aiFallbacksOn);
  } catch (e) {
    // O modelo de reserva é um extra: se a API (400) ou o navegador (CORS) não aceitarem, segue sem ele.
    const optional = _aiFallbacksOn && isAiError(e) && (e.code === 'network' || (e.code === 'bad_request' && /fallback|beta/i.test(e.message)));
    if (!optional) throw e;
    data = await _aiPost(o, false);
    _aiFallbacksOn = false;
  }
  const stop = data && data.stop_reason;
  if (stop === 'refusal') throw AiError('refusal', (data.stop_details && data.stop_details.category) || 'refusal');
  const text = aiExtractText(data);
  if (!text) throw AiError(stop === 'max_tokens' ? 'truncated' : 'empty');
  if (typeof track === 'function') track('ai_call', { stop: stop || '' });
  return { text, usage: data.usage || {}, stop: stop || '', model: data.model || AI_MODEL };
}
async function askClaudeJson(o) { return aiParseJson((await askClaude(o)).text); }

// Histórico de chat → mensagens da API (últimas n), sem repetir a última pergunta.
function aiChatMessages(history, n) {
  return (history || []).slice(-(n || 10)).filter(m => m && m.content).map(m => ({ role: m.role === 'bot' ? 'assistant' : 'user', content: String(m.content) }));
}

function renderAiCostNote() {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('[data-ai-cost]').forEach(el => { el.textContent = aiCostNote(); });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { AI_MODEL, AI_MODEL_LABEL, AI_PRICE_USD_PER_MTOK, AI_MODEL_CAPS, AI_DEFAULT_MAX_TOKENS, AiError, isAiError, aiErrorFromResponse, aiErrorText, aiExtractText, aiParseJson, aiCostUSD, aiCostNote, aiChatMessages, _aiBody };
}
