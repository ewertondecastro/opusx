'use strict';
// ══════════════════════════════════
// PRIVACIDADE — nada de saúde sai do aparelho sem um "sim" explícito, por destino.
//   ai         → Anthropic (coaches, estimativa de comida, relatórios)
//   cloud      → Cloudflare (backup/sync, no servidor do Opus X)
//   telemetry  → PostHog (uso anônimo do app; desligado por padrão)
//   forja      → FORJA Life (painel pessoal do dono do app; desligado por padrão, precisa de chave)
// O consentimento fica em D.consent[destino] = timestamp e pode ser retirado em Perfil.
// ══════════════════════════════════
const CONSENT_INFO = {
  ai: {
    title: 'Usar a IA',
    who: 'Anthropic (Claude)',
    sends: 'sua pergunta e só o contexto necessário para responder: objetivo, limitações físicas que você informou, treino ou refeições do dia e peso atual.',
    never: 'Nunca vão seu nome, e-mail, fotos nem o histórico completo.',
    ok: 'Permitir IA',
  },
  cloud: {
    title: 'Backup na nuvem',
    who: 'servidor do Opus X na Cloudflare, ligado ao seu login. Outras contas não leem; quem administra o app tem acesso técnico ao servidor.',
    sends: 'uma cópia dos seus dados do app: perfil, peso, medidas, treinos, jejuns, sono e alimentação.',
    never: 'A chave da IA e as fotos não entram no backup da nuvem.',
    ok: 'Ligar backup',
  },
  forja: {
    title: 'Enviar para o FORJA Life',
    who: 'FORJA Life, o seu painel pessoal. Só entra quem tem a chave que você gerou lá.',
    sends: 'uma cópia dos seus dados do app: perfil, peso, medidas, treinos, cargas, jejuns, sono e alimentação. Vai de novo a cada mudança.',
    never: 'A chave da IA, as fotos e as conversas com os coaches não vão. Nada volta do FORJA Life para cá.',
    ok: 'Continuar',
  },
  telemetry: {
    title: 'Estatísticas de uso',
    who: 'PostHog',
    sends: 'eventos anônimos de uso (telas abertas, botões usados) para melhorar o app.',
    never: 'Sem e-mail, sem nome e sem nenhum dado de saúde.',
    ok: 'Permitir',
  },
};
function hasConsent(kind) { return !!(D.consent && D.consent[kind]); }
function setConsent(kind, on) {
  if (!isPlainObject(D.consent)) D.consent = {};
  if (on) D.consent[kind] = Date.now(); else delete D.consent[kind];
  save();
}
// Garante o consentimento antes de enviar. Pergunta uma vez; devolve true/false.
async function ensureConsent(kind) {
  if (hasConsent(kind)) return true;
  const c = CONSENT_INFO[kind]; if (!c) return false;
  const ok = await uiChoose({
    title: c.title,
    html: '<strong>Para onde vai:</strong> ' + escapeHtml(c.who) + '<br><br>'
      + '<strong>O que é enviado:</strong> ' + escapeHtml(c.sends) + '<br><br>'
      + escapeHtml(c.never) + '<br><br>'
      + '<span style="color:var(--dim)">São dados de saúde. Você pode desligar quando quiser em Perfil → Privacidade.</span>',
    row: true, dismiss: false,
    options: [{ label: 'Agora não', value: false, kind: 'ghost' }, { label: c.ok, value: true, kind: 'primary' }],
  });
  if (ok) setConsent(kind, true);
  return !!ok;
}

// ── Perfil → Privacidade ─────────────────────────────────────────
const PRIVACY_ROWS = [
  { kind: 'ai', label: 'Coaches de IA', dest: 'Anthropic' },
  { kind: 'cloud', label: 'Backup na nuvem', dest: 'Cloudflare (servidor do Opus X)' },
  { kind: 'forja', label: 'FORJA Life', dest: 'seu painel pessoal' },
  { kind: 'telemetry', label: 'Estatísticas de uso', dest: 'PostHog, sem dado de saúde' },
];
function renderPrivacyCard() {
  const el = document.getElementById('privacy-card'); if (!el) return;
  const dev = (typeof deviceInfo === 'function') ? deviceInfo() : { name: '' };
  el.innerHTML = PRIVACY_ROWS.map(r => {
    const on = hasConsent(r.kind);
    return `<div style="display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--bdr)">
      <div style="flex:1;min-width:0">
        <div style="font-size:15px;color:var(--text);font-weight:600">${esc(r.label)}</div>
        <div style="font-size:13px;color:var(--dim);margin-top:2px">${esc(r.kind === 'forja' && typeof forjaStatusText === 'function' ? forjaStatusText() : on ? 'Ligado' : 'Desligado')} · ${esc(r.dest)}</div>
      </div>
      <button type="button" role="switch" aria-checked="${on ? 'true' : 'false'}" aria-label="${esc(r.label)}" onclick="togglePrivacy(${jsArg(r.kind)})"
        style="flex-shrink:0;width:56px;height:44px;border:none;background:transparent;cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center">
        <span style="display:block;width:50px;height:28px;border-radius:14px;background:${on ? 'var(--gold)' : 'var(--s3)'};position:relative;transition:background .2s">
          <span style="position:absolute;top:3px;left:${on ? '25px' : '3px'};width:22px;height:22px;border-radius:50%;background:${on ? 'var(--gold-ink)' : 'var(--mid)'};transition:left .2s"></span>
        </span>
      </button>
    </div>`;
  }).join('') + `<button type="button" onclick="editDeviceName()" style="width:100%;min-height:48px;margin-top:4px;padding:12px 0 0;border:none;border-top:1px solid var(--bdr);background:transparent;display:flex;align-items:center;gap:12px;cursor:pointer;text-align:left">
      <span style="flex:1;min-width:0"><span style="display:block;font-size:15px;color:var(--text);font-weight:600">Nome deste aparelho</span>
      <span style="display:block;font-size:13px;color:var(--dim);margin-top:2px">${esc(dev.name || 'Sem nome')} · aparece em "última gravação" do backup</span></span>
      <span style="color:var(--gold);font-size:13px;font-weight:700">Editar</span>
    </button>`;
}
async function togglePrivacy(kind) {
  if (kind === 'cloud') { if (hasConsent('cloud')) disableCloudBackup(); else await enableCloudBackup(); return; }
  if (kind === 'forja') { if (hasConsent('forja')) disableForja(); else await enableForja(); renderPrivacyCard(); return; }
  if (hasConsent(kind)) {
    setConsent(kind, false);
    if (kind === 'telemetry' && typeof stopAnalytics === 'function') stopAnalytics();
    toast('Desligado.');
  } else {
    if (!(await ensureConsent(kind))) { renderPrivacyCard(); return; }
    if (kind === 'telemetry' && typeof initAnalytics === 'function') initAnalytics();
  }
  renderPrivacyCard();
  if (typeof renderBackupStatus === 'function') renderBackupStatus();
}
async function editDeviceName() {
  const cur = deviceInfo().name || '';
  const v = await uiPrompt({ title: 'Nome deste aparelho', label: 'Ex.: iPhone, iPad, notebook', value: cur, validate: s => (String(s || '').trim() ? '' : 'Escreva um nome') });
  if (v === null || v === undefined) return;
  setDeviceName(v);
  renderPrivacyCard();
  if (typeof renderBackupStatus === 'function') renderBackupStatus();
}
