'use strict';
// ══════════════════════════════════
// MUDANÇA DE ENDEREÇO
// O app mora em ewertondecastro.com/opusx. O endereço do GitHub Pages segue no ar só porque é de lá
// que o Worker da Cloudflare busca os arquivos. Quem abrir o endereço antigo vai para o novo.
//
// Dados locais não atravessam endereços. Por isso, se este aparelho tem dados guardados no endereço
// antigo, o app NÃO redireciona sozinho: mostra um aviso para exportar antes de ir.
//   · sem dados neste aparelho  → vai direto para o endereço novo
//   · com dados neste aparelho  → aviso com "continuar aqui para exportar" e "ir para o endereço novo"
//   · ?ficar=1 na URL           → fica no endereço antigo, sem aviso (saída de emergência)
//
// Este arquivo carrega antes de todos os outros, no <head>. Tudo fica dentro de OpusMoved para não
// criar nomes globais que possam bater com os de outro arquivo.
// ══════════════════════════════════
var OpusMoved = (function () {
  var OLD_HOST = 'ewertondecastro.github.io';
  var NEW_ORIGIN = 'https://ewertondecastro.com';
  var SEEN_KEY = 'opx_moved_seen';

  // inp: { hostname, search, keys: [chaves do localStorage] } → 'stay' | 'redirect' | 'notice'
  function decide(inp) {
    if (!inp || inp.hostname !== OLD_HOST) return 'stay';
    if (/(?:^\?|&)ficar=1(?:&|$)/.test(inp.search || '')) return 'stay';
    var has = (inp.keys || []).some(function (k) { return /^apex_v[12](_|$)/.test(String(k)); });
    return has ? 'notice' : 'redirect';
  }

  // Mesmo caminho, query e hash, só troca o endereço: os dois montam o app em /opusx/.
  function target(loc) {
    return NEW_ORIGIN + (loc.pathname || '/opusx/') + (loc.search || '') + (loc.hash || '');
  }

  function storageKeys(ls) {
    var out = [];
    try { for (var i = 0; i < ls.length; i++) out.push(ls.key(i)); } catch (e) {}
    return out;
  }

  // Aviso em tela cheia. Não usa handler inline nem depende de nenhum outro script do app.
  function notice(doc, url) {
    if (doc.getElementById('moved-ov')) return null;
    var ov = doc.createElement('div');
    ov.id = 'moved-ov';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-labelledby', 'moved-title');
    ov.style.cssText = 'position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;'
      + 'padding:24px;background:rgba(8,10,12,.96);font-family:Inter,system-ui,sans-serif;color:#F2EEE4;overflow:auto';
    var shown = url.replace(/^https:\/\//, '').replace(/[?#].*$/, '').replace(/\/$/, '');
    ov.innerHTML =
      '<div style="width:100%;max-width:400px">'
      + '<h2 id="moved-title" style="font-size:24px;line-height:1.2;margin:0 0 12px;color:#E8CC99;font-weight:700">O Opus X mudou de endereço</h2>'
      + '<p style="font-size:16px;line-height:1.5;margin:0 0 12px">O endereço novo é <strong id="moved-url"></strong>.</p>'
      + '<p style="font-size:16px;line-height:1.5;margin:0 0 8px">Os dados deste aparelho ficam guardados no endereço antigo e não vão sozinhos. Para levar:</p>'
      + '<ol style="font-size:16px;line-height:1.5;margin:0 0 20px;padding-left:22px">'
      + '<li>Toque em <strong>Continuar aqui</strong>.</li>'
      + '<li>No Perfil, toque em <strong>EXPORTAR</strong>.</li>'
      + '<li>Abra o endereço novo e use <strong>IMPORTAR</strong>.</li>'
      + '</ol>'
      + '<button type="button" id="moved-stay" style="width:100%;padding:16px;border:none;border-radius:8px;background:#C9A96E;color:#0A0A0A;font-size:14px;font-weight:700;letter-spacing:1px;cursor:pointer;font-family:inherit">CONTINUAR AQUI PARA EXPORTAR</button>'
      + '<a id="moved-go" style="display:block;margin-top:12px;padding:15px;border:1px solid rgba(201,169,110,.5);border-radius:8px;color:#E8CC99;font-size:14px;font-weight:700;letter-spacing:1px;text-align:center;text-decoration:none">JÁ EXPORTEI, IR PARA O ENDEREÇO NOVO</a>'
      + '</div>';
    ov.querySelector('#moved-url').textContent = shown;
    ov.querySelector('#moved-go').setAttribute('href', url);
    ov.querySelector('#moved-stay').addEventListener('click', function () {
      try { doc.defaultView.sessionStorage.setItem(SEEN_KEY, '1'); } catch (e) {}
      ov.remove();
    });
    doc.body.appendChild(ov);
    try { ov.querySelector('#moved-stay').focus(); } catch (e) {}
    return ov;
  }

  function run(win) {
    var loc = win.location, keys = [];
    try { keys = storageKeys(win.localStorage); } catch (e) {}
    var what = decide({ hostname: loc.hostname, search: loc.search, keys: keys });
    if (what === 'redirect') { loc.replace(target(loc)); return what; }
    if (what === 'notice') {
      var seen = false;
      try { seen = win.sessionStorage.getItem(SEEN_KEY) === '1'; } catch (e) {}
      if (seen) return 'stay';
      var show = function () { notice(win.document, target(loc)); };
      if (win.document.body) show();
      else win.document.addEventListener('DOMContentLoaded', show);
    }
    return what;
  }

  return { OLD_HOST: OLD_HOST, NEW_ORIGIN: NEW_ORIGIN, decide: decide, target: target, notice: notice, run: run };
})();

if (typeof module === 'object' && module.exports) module.exports = OpusMoved;
else if (typeof window !== 'undefined' && window.location) OpusMoved.run(window);
