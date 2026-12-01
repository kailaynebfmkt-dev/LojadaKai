export const $ = (s, onde = document) => onde.querySelector(s);
export const $$ = (s, onde = document) => [...onde.querySelectorAll(s)];

export const dinheiro = (centavos) =>
  (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const doisDigitos = (n) => String(n).padStart(2, '0');

export const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const semAcento = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export async function api(url, corpo, token) {
  const r = await fetch(url, {
    method: corpo ? 'POST' : 'GET',
    headers: {
      ...(corpo && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const dados = await r.json().catch(() => null);
  if (!r.ok || !dados) {
    throw Object.assign(new Error(dados?.erro || 'Não foi possível falar com a loja. Confira sua internet.'), { status: r.status, dados });
  }
  return dados;
}

// localStorage pode estar bloqueado (aba anônima); a loja continua funcionando.
export const guardar = {
  ler(chave, padrao) {
    try {
      return JSON.parse(localStorage.getItem(chave)) ?? padrao;
    } catch {
      return padrao;
    }
  },
  por(chave, valor) {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
    } catch { /* sem armazenamento */ }
  },
};
