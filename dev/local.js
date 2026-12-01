// Servidor para testar no computador:  npm run dev  →  http://localhost:5210
// Na Vercel este arquivo não é usado.
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
process.chdir(raiz);
if (existsSync('.env')) process.loadEnvFile('.env');

const publico = join(raiz, 'public');
const tipos = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4' };
const rotas = {};
for (const nome of ['loja', 'admin', 'foto']) rotas[`/api/${nome}`] = (await import(`../api/${nome}.js`)).default;
const cabecalhos = JSON.parse(readFileSync('vercel.json', 'utf8')).headers[0].headers;

const porta = Number(process.env.PORT) || 5210;
createServer(async (req, res) => {
  for (const h of cabecalhos) res.setHeader(h.key, h.value);
  const caminho = new URL(req.url, 'http://x').pathname;

  if (rotas[caminho]) {
    let corpo = '';
    for await (const parte of req) {
      corpo += parte;
      if (corpo.length > 1_500_000) return res.writeHead(413).end();
    }
    req.body = corpo;
    return rotas[caminho](req, res);
  }

  let arquivo = caminho === '/' ? '/index.html' : caminho;
  if (!extname(arquivo)) arquivo += '.html';
  const alvo = normalize(join(publico, arquivo));
  if (!alvo.startsWith(publico + sep) || !existsSync(alvo)) return res.writeHead(404).end('Não encontrado');
  res.writeHead(200, { 'Content-Type': tipos[extname(alvo)] || 'application/octet-stream' });
  res.end(readFileSync(alvo));
}).listen(porta, () => console.log(`Loja em http://localhost:${porta}  ·  Painel em http://localhost:${porta}/admin`));
