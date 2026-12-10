// Serve o Opus X em ewertondecastro.com/opusx, buscando os arquivos
// do GitHub Pages (ewertondecastro.github.io/opusx), que segue sendo a origem.
// Publicar o app continua sendo git push; este Worker é só o endereço bonito.
const MOUNT  = '/opusx';
const ORIGIN = 'https://ewertondecastro.github.io/opusx';

export default {
  async fetch(req) {
    const url = new URL(req.url);

    // fora do caminho montado (workers.dev, teste local): manda para o lugar certo
    if (url.pathname !== MOUNT && !url.pathname.startsWith(MOUNT + '/')) {
      return Response.redirect(url.origin + MOUNT + '/', 302);
    }
    // /opusx -> /opusx/ para os caminhos relativos resolverem
    if (url.pathname === MOUNT) {
      return Response.redirect(url.origin + MOUNT + '/' + url.search, 301);
    }

    const rest = url.pathname.slice(MOUNT.length);
    const upstream = await fetch(ORIGIN + rest + url.search, {
      method: req.method,
      headers: req.headers,
      body: (req.method === 'GET' || req.method === 'HEAD') ? undefined : req.body,
      redirect: 'follow'
    });

    const h = new Headers(upstream.headers);
    const ct = h.get('content-type') || '';
    // HTML sempre fresco: publiquei, abri, está novo
    if (ct.includes('text/html')) h.set('cache-control', 'no-cache, no-transform');
    if (ct.includes('manifest')) h.set('cache-control', 'no-cache, no-transform');
    h.delete('report-to'); h.delete('nel');

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: h
    });
  }
};
