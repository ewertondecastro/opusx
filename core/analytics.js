'use strict';
// ══════════════════════════════════════
// TELEMETRIA (PostHog) — desligada por padrão.
// Nada é carregado nem enviado até a pessoa ligar "Estatísticas de uso" em Perfil → Privacidade.
// Quando ligada: só o nome do evento e propriedades de uso sem dado de saúde (lista abaixo).
// Sem e-mail, sem nome, sem identify, sem pageview automático, sem autocapture e sem gravação de sessão.
// ══════════════════════════════════════
const POSTHOG_KEY = 'phc_pTQ3yqyMxF8tHoHVVDhBLtqsE3wRmuYQHDAfnjUKsZwt';   // chave pública de projeto (feita para ficar no cliente)
const POSTHOG_HOST = 'https://us.i.posthog.com';
const TELEMETRY_SAFE_PROPS = ['kind', 'complete', 'onboarded', 'stop'];   // peso, horas de jejum, nomes de exercício e de comida NUNCA saem
let _phLoaded = false;

function telemetryOn() { return typeof hasConsent === 'function' && hasConsent('telemetry'); }

function _loadPosthog() {
  if (_phLoaded || !POSTHOG_KEY) return;
  _phLoaded = true;
  try {
    !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]);t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once unregister opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing reset".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      person_profiles: 'never',
      capture_pageview: false, capture_pageleave: false, autocapture: false,
      disable_session_recording: true, disable_surveys: true,
      persistence: 'memory',
    });
  } catch (e) { console.warn('[telemetria] não carregou', e); }
}

// Chamado no boot e ao ligar a opção. Só carrega com consentimento.
function initAnalytics() {
  if (!telemetryOn()) return false;
  _loadPosthog();
  try { if (window.posthog && posthog.opt_in_capturing) posthog.opt_in_capturing(); } catch (e) {}
  return true;
}
function stopAnalytics() {
  try { if (_phLoaded && window.posthog) { posthog.opt_out_capturing && posthog.opt_out_capturing(); posthog.reset && posthog.reset(); } } catch (e) {}
}
function telemetryProps(props) {
  const out = {};
  if (props && typeof props === 'object') TELEMETRY_SAFE_PROPS.forEach(k => {
    const v = props[k];
    if (typeof v === 'boolean' || (typeof v === 'string' && v.length <= 24)) out[k] = v;
  });
  return out;
}
function track(event, props) {
  if (!_phLoaded || !telemetryOn()) return;
  try { if (window.posthog) posthog.capture(String(event), telemetryProps(props)); } catch (e) {}
}
