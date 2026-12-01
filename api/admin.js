// Painel da loja. O código de acesso fica só no servidor (variável ADMIN_CODE).
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { cmd, lerHash } from '../lib/banco.js';
import { CATEGORIAS, Erro, STATUS, ip, limitar, produtos, rota, texto } from '../lib/loja.js';

const SESSAO = 60 * 60 * 24 * 7; // 7 dias
const resumo = (s) => createHash('sha256').update(String(s)).digest();

// Se o código mudar, as sessões antigas deixam de valer.
const chaveSessao = (token) =>
  `kai:sessao:${resumo(`${token}:${process.env.ADMIN_CODE}`).toString('hex')}`;

async function entrar(req, corpo) {
  const codigo = process.env.ADMIN_CODE;
  if (!codigo) throw new Erro('Falta configurar a variável ADMIN_CODE na Vercel.', 503);
  const quem = `login:${ip(req)}`;
  await limitar(quem, 8, 900);
  if (!timingSafeEqual(resumo(corpo.codigo ?? ''), resumo(codigo))) throw new Erro('Código incorreto.', 401);
  await cmd('DEL', `kai:limite:${quem}`);
  const token = randomBytes(32).toString('hex');
  await cmd('SET', chaveSessao(token), '1', 'EX', SESSAO);
  return { token };
}

async function painel() {
  const [lista, pedidos] = await Promise.all([produtos(), lerHash('kai:pedidos')]);
  return {
    categorias: CATEGORIAS,
    produtos: lista,
    pedidos: Object.values(pedidos).sort((a, b) => b.numero - a.numero),
  };
}

async function acharProduto(id) {
  const p = (await produtos()).find((x) => x.id === Number(id));
  if (!p) throw new Erro(`Não existe produto com o número ${id}.`, 404);
  return p;
}

async function ajustar(id, mudancas) {
  const atual = JSON.parse((await cmd('HGET', 'kai:ajustes', id)) || '{}');
  await cmd('HSET', 'kai:ajustes', id, JSON.stringify({ ...atual, ...mudancas }));
}

function dadosDoProduto(d) {
  const nome = texto(d.nome, 100);
  if (nome.length < 2) throw new Erro('Escreva o nome do produto.');
  if (!CATEGORIAS.some((c) => c.id === d.categoria)) throw new Erro('Escolha a categoria.');
  const preco = d.preco === null ? null : Number(d.preco);
  if (preco !== null && (!Number.isInteger(preco) || preco < 1 || preco > 10_000_000)) throw new Erro('Preço inválido.');
  const opcoes = [...new Set((Array.isArray(d.opcoes) ? d.opcoes : []).map((o) => texto(o, 60)).filter(Boolean))].slice(0, 12);
  return { nome, marca: texto(d.marca, 60), categoria: d.categoria, preco, opcoes };
}

async function salvarFoto(id, foto) {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(foto || '');
  if (!m || m[1].length > 700_000 || !m[1].startsWith('/9j/')) throw new Erro('Foto inválida ou grande demais.');
  await cmd('SET', `kai:foto:${id}`, m[1]);
  return `/api/foto?id=${id}&v=${Date.now()}`;
}

const acoes = {
  async esgotar(c) {
    if (!Array.isArray(c.ids) || !c.ids.length || c.ids.length > 200) throw new Erro('Informe o número do produto.');
    const lista = new Set((await produtos()).map((p) => p.id));
    const ids = [...new Set(c.ids.map(Number))];
    const faltando = ids.filter((id) => !lista.has(id));
    if (faltando.length) throw new Erro(`Não existe produto com o número ${faltando.join(', ')}.`, 404);
    for (const id of ids) {
      // Ao voltar para a loja, as opções também voltam.
      await ajustar(id, c.esgotado ? { esgotado: true } : { esgotado: false, opcoesEsgotadas: [] });
    }
  },
  async opcao(c) {
    const p = await acharProduto(c.id);
    if (!p.opcoes.includes(c.opcao)) throw new Erro('Opção não encontrada.', 404);
    const fora = new Set(p.opcoesEsgotadas);
    if (c.esgotado) fora.add(c.opcao);
    else fora.delete(c.opcao);
    await ajustar(p.id, { opcoesEsgotadas: [...fora] });
  },
  async visibilidade(c) {
    const p = await acharProduto(c.id);
    await ajustar(p.id, { oculto: Boolean(c.oculto) });
  },
  async salvar(c) {
    const dados = dadosDoProduto(c.produto || {});
    if (c.id) {
      const p = await acharProduto(c.id);
      if (c.foto) dados.foto = await salvarFoto(p.id, c.foto);
      await ajustar(p.id, dados);
      return;
    }
    if (!c.foto) throw new Erro('Coloque uma foto do produto.');
    // Os números novos continuam depois do catálogo e nunca são reaproveitados.
    const maior = Math.max(...(await produtos()).map((p) => p.id));
    await cmd('SET', 'kai:ultimo_produto', maior, 'NX');
    const id = Number(await cmd('INCR', 'kai:ultimo_produto'));
    const foto = await salvarFoto(id, c.foto);
    await cmd('HSET', 'kai:extras', id, JSON.stringify({ id, ...dados, foto }));
  },
  async excluirProduto(c) {
    const p = await acharProduto(c.id);
    if (!p.doPainel) throw new Erro('Produtos do catálogo não são excluídos. Use "Ocultar".');
    await cmd('HDEL', 'kai:extras', p.id);
    await cmd('HDEL', 'kai:ajustes', p.id);
    await cmd('DEL', `kai:foto:${p.id}`);
  },
  async status(c) {
    if (!STATUS.includes(c.status)) throw new Erro('Situação inválida.');
    const salvo = await cmd('HGET', 'kai:pedidos', Number(c.numero));
    if (!salvo) throw new Erro('Pedido não encontrado.', 404);
    await cmd('HSET', 'kai:pedidos', Number(c.numero), JSON.stringify({ ...JSON.parse(salvo), status: c.status }));
  },
  async excluirPedido(c) {
    await cmd('HDEL', 'kai:pedidos', Number(c.numero));
  },
};

export default rota(async (req, res, corpo) => {
  if (req.method !== 'POST') throw new Erro('Método não permitido.', 405);
  if (corpo.acao === 'entrar') return entrar(req, corpo);

  const token = String(req.headers.authorization || '').replace(/^Bearer /, '');
  if (!process.env.ADMIN_CODE || !/^[a-f0-9]{64}$/.test(token) || !(await cmd('GET', chaveSessao(token)))) {
    throw new Erro('Entre de novo com o código.', 401);
  }
  if (corpo.acao === 'sair') {
    await cmd('DEL', chaveSessao(token));
    return {};
  }
  if (corpo.acao !== 'dados') {
    if (!Object.hasOwn(acoes, corpo.acao)) throw new Erro('Ação desconhecida.');
    await acoes[corpo.acao](corpo);
  }
  return painel();
});
