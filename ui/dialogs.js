'use strict';
// ══════════════════════════════════
// DIÁLOGOS — bottom sheets no lugar de alert / confirm / prompt nativos.
// Todos devolvem Promise. Fecham com Esc, toque fora ou botão; o foco volta para onde estava.
//   await uiConfirm('Apagar este registro?', { ok: 'Apagar', danger: true })   → true | false
//   await uiChoose({ title, html, options: [{ label, value, kind }] })          → value | null
//   await uiPrompt({ title, label, value, inputmode })                          → string | null
//   await uiAlert('Texto')                                                      → undefined
// ══════════════════════════════════
let _dlgSeq = 0;
function _dlgOpen(build) {
  return new Promise(resolve => {
    const id = 'dlg-' + (++_dlgSeq);
    const prevFocus = document.activeElement;
    const ov = document.createElement('div');
    ov.className = 'overlay show dlg-ov';
    ov.id = id;
    ov.style.zIndex = '9500';
    const sheet = document.createElement('div');
    sheet.className = 'sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    ov.appendChild(sheet);
    let done = false;
    const close = value => {
      if (done) return; done = true;
      document.removeEventListener('keydown', onKey, true);
      ov.remove();
      try { if (prevFocus && prevFocus.focus) prevFocus.focus(); } catch (e) {}
      resolve(value);
    };
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); close(build.dismiss === undefined ? null : build.dismiss); }
    };
    ov.addEventListener('click', e => { if (e.target === ov) close(build.dismiss === undefined ? null : build.dismiss); });
    document.addEventListener('keydown', onKey, true);
    build.render(sheet, close, id);
    document.body.appendChild(ov);
    const first = sheet.querySelector('[data-autofocus]') || sheet.querySelector('input,textarea,select,button');
    try { if (first) first.focus(); } catch (e) {}
  });
}
function _dlgHead(title, text, html, id) {
  return '<div class="sheet-handle"></div>'
    + (title ? '<div class="sheet-title" id="' + id + '-t">' + escapeHtml(title) + '</div>' : '')
    + (text ? '<div class="sheet-desc">' + richText(text) + '</div>' : '')
    + (html ? '<div class="sheet-desc">' + html + '</div>' : '');     // html: só marcação montada pelo app, já escapada
}
const _DLG_KIND = { primary: 'btn-gold', ghost: 'btn-outline', danger: 'btn-red', green: 'btn-green' };

function uiChoose(o) {
  return _dlgOpen({
    dismiss: o.dismiss === undefined ? null : o.dismiss,
    render(sheet, close, id) {
      if (o.title) sheet.setAttribute('aria-labelledby', id + '-t');
      sheet.innerHTML = _dlgHead(o.title, o.text, o.html, id)
        + '<div class="dlg-opts" style="display:flex;flex-direction:' + (o.row ? 'row' : 'column') + ';gap:10px">'
        + (o.options || []).map((op, i) =>
          '<button type="button" class="btn ' + (_DLG_KIND[op.kind] || 'btn-outline') + '" data-i="' + i + '" style="' + (o.row ? 'flex:1;' : 'width:100%;') + 'min-height:48px;margin:0">' + escapeHtml(op.label) + '</button>'
          + (op.note ? '<div style="font-size:12px;color:var(--dim);margin:-4px 2px 4px;line-height:1.45">' + escapeHtml(op.note) + '</div>' : '')
        ).join('')
        + '</div>';
      sheet.querySelectorAll('button[data-i]').forEach(b => b.addEventListener('click', () => close(o.options[+b.dataset.i].value)));
    },
  });
}
function uiConfirm(text, o) {
  o = o || {};
  return uiChoose({
    title: o.title || '', text, html: o.html, row: true, dismiss: false,
    options: [
      { label: o.cancel || 'Cancelar', value: false, kind: 'ghost' },
      { label: o.ok || 'Confirmar', value: true, kind: o.danger ? 'danger' : 'primary' },
    ],
  });
}
function uiAlert(text, o) {
  o = o || {};
  return uiChoose({ title: o.title || '', text, html: o.html, dismiss: undefined, options: [{ label: o.ok || 'Entendi', value: undefined, kind: 'primary' }] });
}
function uiPrompt(o) {
  return _dlgOpen({
    dismiss: null,
    render(sheet, close, id) {
      if (o.title) sheet.setAttribute('aria-labelledby', id + '-t');
      const multi = !!o.multiline;
      sheet.innerHTML = _dlgHead(o.title, o.text, o.html, id)
        + (o.label ? '<label for="' + id + '-in" style="display:block;font-size:13px;color:var(--mid);margin-bottom:6px">' + escapeHtml(o.label) + '</label>' : '')
        + (multi
          ? '<textarea class="sheet-input" id="' + id + '-in" rows="' + (o.rows || 4) + '" data-autofocus placeholder="' + escapeHtml(o.placeholder || '') + '"></textarea>'
          : '<input class="sheet-input" id="' + id + '-in" data-autofocus type="' + escapeHtml(o.type || 'text') + '"'
            + (o.inputmode ? ' inputmode="' + escapeHtml(o.inputmode) + '"' : '') + (o.step ? ' step="' + escapeHtml(o.step) + '"' : '')
            + ' autocomplete="off" placeholder="' + escapeHtml(o.placeholder || '') + '">')
        + '<div class="dlg-err" role="alert" style="display:none;color:var(--red);font-size:13px;margin:-4px 0 10px"></div>'
        + '<div class="sheet-btns"><button type="button" class="btn btn-outline" data-x style="flex:1;min-height:48px">' + escapeHtml(o.cancel || 'Cancelar') + '</button>'
        + '<button type="button" class="btn btn-gold" data-ok style="flex:2;margin:0;min-height:48px">' + escapeHtml(o.ok || 'Salvar') + '</button></div>';
      const input = sheet.querySelector('#' + id + '-in');
      const err = sheet.querySelector('.dlg-err');
      input.value = o.value === undefined || o.value === null ? '' : String(o.value);
      const submit = () => {
        const v = input.value;
        if (typeof o.validate === 'function') {
          const msg = o.validate(v);
          if (msg) { err.textContent = msg; err.style.display = 'block'; return; }
        }
        close(v);
      };
      sheet.querySelector('[data-ok]').addEventListener('click', submit);
      sheet.querySelector('[data-x]').addEventListener('click', () => close(null));
      if (!multi) input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
    },
  });
}
