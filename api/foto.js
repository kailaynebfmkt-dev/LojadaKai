// Fotos dos produtos cadastrados ou trocados pelo painel.
import { cmd } from '../lib/banco.js';
import { Erro, rota } from '../lib/loja.js';

export default rota(async (req, res) => {
  const id = new URL(req.url, 'http://x').searchParams.get('id');
  const dados = /^\d+$/.test(id || '') && (await cmd('GET', `kai:foto:${id}`));
  if (!dados) throw new Erro('Foto não encontrada.', 404);
  res.statusCode = 200;
  res.setHeader('Content-Type', 'image/jpeg');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); // a URL muda quando a foto muda
  res.end(Buffer.from(dados, 'base64'));
});
