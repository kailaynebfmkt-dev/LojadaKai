// Banco de dados da loja.
// Na internet (Vercel): Redis da Upstash, pela API REST.
// No computador (npm run dev): um arquivo em .dados/loja.json.
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';

// A integração da Vercel pode colocar um prefixo no nome das variáveis,
// por isso a busca é pelo final do nome.
function variavel(...finais) {
  for (const fim of finais) {
    const chave = Object.keys(process.env).find((k) => k.endsWith(fim) && process.env[k]);
    if (chave) return process.env[chave];
  }
  return '';
}

export class SemBanco extends Error {}

async function redis(url, token, args) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args.map(String)),
    signal: AbortSignal.timeout(8000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`Banco: ${j.error || r.status}`);
  return j.result;
}

const ARQUIVO = () => join(process.env.PASTA_DADOS || join(process.cwd(), '.dados'), 'loja.json');

function local(args) {
  const arq = ARQUIVO();
  let db = {};
  try {
    db = JSON.parse(readFileSync(arq, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  const [cmd, chave, ...r] = args.map(String);
  const agora = Date.now();
  if (db[chave]?.ate && db[chave].ate < agora) delete db[chave];
  const item = db[chave];
  let res = null;
  let mudou = true;

  switch (cmd.toUpperCase()) {
    case 'GET': res = item?.v ?? null; mudou = false; break;
    case 'SET': {
      if (r.includes('NX') && item) { mudou = false; break; }
      const ex = r.indexOf('EX');
      db[chave] = { v: r[0], ate: ex > -1 ? agora + Number(r[ex + 1]) * 1000 : 0 };
      res = 'OK';
      break;
    }
    case 'DEL': res = item ? 1 : 0; delete db[chave]; break;
    case 'INCR': {
      const n = Number(item?.v || 0) + 1;
      db[chave] = { v: String(n), ate: item?.ate || 0 };
      res = n;
      break;
    }
    case 'EXPIRE': if (item) item.ate = agora + Number(r[0]) * 1000; res = item ? 1 : 0; break;
    case 'HGET': res = item?.h?.[r[0]] ?? null; mudou = false; break;
    case 'HGETALL': res = Object.entries(item?.h || {}).flat(); mudou = false; break;
    case 'HSET': (db[chave] ||= { h: {}, ate: 0 }).h[r[0]] = r[1]; res = 1; break;
    case 'HDEL': if (item?.h) delete item.h[r[0]]; res = 1; break;
    default: throw new Error(`Comando não suportado: ${cmd}`);
  }
  if (mudou) {
    mkdirSync(join(arq, '..'), { recursive: true });
    writeFileSync(`${arq}.tmp`, JSON.stringify(db));
    renameSync(`${arq}.tmp`, arq);
  }
  return res;
}

export async function cmd(...args) {
  const url = variavel('KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL');
  const token = variavel('KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN');
  if (url && token) return redis(url, token, args);
  // Na Vercel o disco é apagado o tempo todo: melhor avisar do que perder pedidos.
  if (process.env.VERCEL) throw new SemBanco('Banco de dados não conectado na Vercel.');
  return local(args);
}

/** Lê um hash inteiro como { campo: objeto }. */
export async function lerHash(chave) {
  const plano = (await cmd('HGETALL', chave)) || [];
  const obj = {};
  for (let i = 0; i < plano.length; i += 2) obj[plano[i]] = JSON.parse(plano[i + 1]);
  return obj;
}
