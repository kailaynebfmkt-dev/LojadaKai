// Regras da loja: produtos, pedidos e utilidades das rotas.
import { CATEGORIAS, PRODUTOS } from './catalogo.js';
import { cmd, lerHash, SemBanco } from './banco.js';

export const TAXA_TELE = 500; // R$ 5,00 para qualquer bairro de Tramandaí
export const PAGAMENTOS = { pix: 'Pix', debito: 'Débito', credito: 'Crédito', entrega: 'Na entrega', outros: 'Outros' };
export const STATUS = ['novo', 'pago', 'concluido', 'cancelado'];

export class Erro extends Error {
  constructor(mensagem, status = 400, extra = {}) {
    super(mensagem);
    this.status = status;
    this.extra = extra;
  }
}

export const texto = (v, max) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max) : '';

/** Junta o catálogo, os produtos criados no painel e os ajustes (esgotado, preço…). */
export function montar(extras = {}, ajustes = {}) {
  return [...PRODUTOS, ...Object.values(extras)]
    .map((p) => {
      const a = ajustes[p.id] || {};
      const opcoes = a.opcoes ?? p.opcoes ?? [];
      // Se a foto foi trocada no painel, as fotos antigas saem (os vídeos ficam).
      const midia = (p.midia || []).filter((m) => !a.foto || m.tipo === 'video');
      return {
        ...p,
        ...a,
        id: p.id,
        opcoes,
        midia,
        esgotado: Boolean(a.esgotado ?? p.esgotado),
        opcoesEsgotadas: (a.opcoesEsgotadas ?? p.opcoesEsgotadas ?? []).filter((o) => opcoes.includes(o)),
        oculto: Boolean(a.oculto),
        doPainel: Boolean(extras[p.id]),
      };
    })
    .sort((a, b) => a.id - b.id);
}

export async function produtos() {
  const [extras, ajustes] = await Promise.all([lerHash('kai:extras'), lerHash('kai:ajustes')]);
  return montar(extras, ajustes);
}

export { CATEGORIAS };

export async function limitar(chave, maximo, segundos) {
  const n = await cmd('INCR', `kai:limite:${chave}`);
  if (Number(n) === 1) await cmd('EXPIRE', `kai:limite:${chave}`, segundos);
  if (Number(n) > maximo) throw new Erro('Muitas tentativas. Espere alguns minutos e tente de novo.', 429);
}

export const ip = (req) =>
  String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '?')
    .split(',')[0]
    .trim();

export async function criarPedido(corpo) {
  const nome = texto(corpo.nome, 80);
  const telefone = texto(corpo.telefone, 25).replace(/[^\d]/g, '');
  if (nome.length < 2) throw new Erro('Escreva seu nome.');
  if (telefone.length < 10 || telefone.length > 13) throw new Erro('Escreva seu WhatsApp com DDD.');

  const entrega = corpo.entrega;
  if (!['tele', 'retirada'].includes(entrega)) throw new Erro('Escolha tele-entrega ou retirada.');

  let endereco = null;
  if (entrega === 'tele') {
    const e = corpo.endereco || {};
    endereco = {
      rua: texto(e.rua, 120),
      numero: texto(e.numero, 20),
      bairro: texto(e.bairro, 80),
      complemento: texto(e.complemento, 100),
      referencia: texto(e.referencia, 150),
    };
    if (!endereco.rua || !endereco.numero || !endereco.bairro) {
      throw new Erro('Preencha rua, número e bairro para a tele-entrega.');
    }
  }

  const pagamento = corpo.pagamento;
  if (!Object.hasOwn(PAGAMENTOS, pagamento)) throw new Erro('Escolha a forma de pagamento.');

  if (!Array.isArray(corpo.itens) || !corpo.itens.length || corpo.itens.length > 60) {
    throw new Erro('Seu carrinho está vazio.');
  }

  // Preço e estoque sempre vêm do servidor, nunca do navegador da cliente.
  const mapa = new Map((await produtos()).map((p) => [p.id, p]));
  const itens = [];
  const indisponiveis = [];
  for (const i of corpo.itens) {
    const p = mapa.get(Number(i?.id));
    const qtd = Number(i?.qtd);
    const opcao = texto(i?.opcao, 60);
    if (!Number.isInteger(qtd) || qtd < 1 || qtd > 50) throw new Erro('Quantidade inválida.');
    const opcaoOk = p && (p.opcoes.length ? p.opcoes.includes(opcao) : !opcao);
    if (!p || !opcaoOk || p.oculto || p.esgotado || p.preco == null || p.opcoesEsgotadas.includes(opcao)) {
      indisponiveis.push({ id: Number(i?.id), opcao });
      continue;
    }
    itens.push({ id: p.id, nome: p.nome, marca: p.marca, opcao, qtd, preco: p.preco });
  }
  if (indisponiveis.length) {
    throw new Erro('Alguns itens acabaram de esgotar ou mudaram. Atualizamos seu carrinho, confira.', 409, { indisponiveis });
  }

  const subtotal = itens.reduce((s, i) => s + i.preco * i.qtd, 0);
  const taxa = entrega === 'tele' ? TAXA_TELE : 0;

  // Evita pedido repetido se a internet falhar e a cliente tocar de novo.
  const chave = texto(corpo.chave, 60).replace(/[^\w-]/g, '');
  if (chave) {
    const novo = await cmd('SET', `kai:envio:${chave}`, 'fazendo', 'NX', 'EX', 900);
    if (!novo) {
      const anterior = await cmd('GET', `kai:envio:${chave}`);
      const salvo = /^\d+$/.test(anterior || '') && (await cmd('HGET', 'kai:pedidos', anterior));
      if (salvo) return JSON.parse(salvo);
      throw new Erro('Seu pedido ainda está sendo registrado. Tente de novo em instantes.', 409);
    }
  }

  try {
    const numero = Number(await cmd('INCR', 'kai:ultimo_pedido'));
    const pedido = {
      numero,
      criado: new Date().toISOString(),
      status: 'novo',
      nome,
      telefone,
      entrega,
      endereco,
      pagamento,
      troco: pagamento === 'entrega' ? texto(corpo.troco, 40) : '',
      obs: texto(corpo.obs, 300),
      itens,
      subtotal,
      taxa,
      total: subtotal + taxa,
    };
    await cmd('HSET', 'kai:pedidos', numero, JSON.stringify(pedido));
    if (chave) await cmd('SET', `kai:envio:${chave}`, numero, 'EX', 900);
    return pedido;
  } catch (e) {
    if (chave) await cmd('DEL', `kai:envio:${chave}`).catch(() => {});
    throw e;
  }
}

/** Envolve uma rota: resposta em JSON e erros tratados. */
export const rota = (fn) => async (req, res) => {
  const responder = (status, dados) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(dados));
  };
  try {
    let corpo = {};
    if (req.method === 'POST') {
      // Só JSON: impede que formulários de outros sites chamem a API.
      if (!String(req.headers['content-type']).startsWith('application/json')) throw new Erro('Formato inválido.', 415);
      try {
        corpo = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      } catch {
        throw new Erro('Dados inválidos.');
      }
    }
    const dados = await fn(req, res, corpo, responder);
    if (dados !== undefined) responder(200, dados);
  } catch (e) {
    if (e instanceof Erro) return responder(e.status, { erro: e.message, ...e.extra });
    console.error(e);
    if (e instanceof SemBanco) return responder(503, { erro: 'A loja ainda não está conectada ao banco de dados.', semBanco: true });
    responder(500, { erro: 'Algo deu errado. Tente de novo em instantes.' });
  }
};
