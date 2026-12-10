'use strict';
// ══════════════════════════════════
// PRIVACIDADE — nada de saúde sai do aparelho sem um "sim" explícito, por destino.
//   ai         → Anthropic (coaches, estimativa de comida, relatórios)
//   gist       → GitHub (backup/sync em Gist privado)
//   telemetry  → PostHog (uso anônimo do app; desligado por padrão)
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
  gist: {
    title: 'Backup na nuvem',
    who: 'GitHub (Gist privado da sua conta)',
    sends: 'uma cópia dos seus dados do app: perfil, peso, medidas, treinos, jejuns, sono e alimentação.',
    never: 'A chave da IA e as fotos não entram no backup da nuvem.',
    ok: 'Ligar backup',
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
