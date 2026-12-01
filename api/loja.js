// GET: produtos da loja.  POST: novo pedido.
import { CATEGORIAS, Erro, TAXA_TELE, criarPedido, ip, limitar, montar, produtos, rota } from '../lib/loja.js';

export default rota(async (req, res, corpo) => {
  if (req.method === 'GET') {
    let lista;
    let online = true;
    try {
      lista = await produtos();
    } catch (e) {
      // Sem banco o catálogo continua aparecendo, mas o estoque não é confiável.
      console.error(e);
      lista = montar();
      online = false;
    }
    return { online, taxaTele: TAXA_TELE, categorias: CATEGORIAS, produtos: lista.filter((p) => !p.oculto) };
  }
  if (req.method === 'POST') {
    await limitar(`pedido:${ip(req)}`, 15, 600);
    const { numero, total, pagamento, entrega } = await criarPedido(corpo);
    return { numero, total, pagamento, entrega };
  }
  throw new Erro('Método não permitido.', 405);
});
