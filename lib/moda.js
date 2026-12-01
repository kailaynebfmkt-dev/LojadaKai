// Moda fitness e moda íntima. A numeração começa em 101.
// Opções no formato "Cor · Tamanho" aparecem na loja como duas escolhas separadas.
// opcoesEsgotadas / esgotado: situação inicial; depois é o painel que manda.

export const CATEGORIAS_MODA = [
  { id: 'fitness', aba: 'moda', nome: 'Moda Fitness', sub: 'Leggings, short saia e blusas' },
  { id: 'intima', aba: 'moda', nome: 'Moda Íntima', sub: 'Conjuntos, calcinhas e cuecas' },
  { id: 'infantil', aba: 'moda', nome: 'Pijama Infantil', sub: 'Para os pequenos' },
];

const foto = (nome) => ({ tipo: 'foto', src: `/img/moda/${nome}.jpg`, prof: `/img/moda/d/${nome}.jpg` });
const video = (nome) => ({ tipo: 'video', src: `/video/${nome}.mp4`, capa: `/img/moda/${nome}-capa.jpg` });

const grade = (cores, tamanhos) => cores.flatMap((c) => tamanhos.map((t) => `${c} · ${t}`));

const peca = (id, categoria, nome, marca, preco, opcoes, midia, extra = {}) => ({
  id, categoria, nome, marca, preco, opcoes, midia, foto: `/img/moda/t/${id}.jpg`, ...extra,
});

export const PRODUTOS_MODA = [
  peca(101, 'fitness', 'Blusa de Gola Tecido Geladinho Preta', 'Romance', 3999, [],
    [video('blusa-e-short-azul')], { esgotado: true }),
  peca(102, 'fitness', 'Short Saia Azul', 'Romance', 8999, ['M'],
    [foto('short-azul-frente'), foto('short-azul-detalhe'), video('blusa-e-short-azul')]),
  peca(103, 'fitness', 'Short Saia Preto com Detalhe Azul', 'Romance', 7999, ['M'],
    [foto('short-preto-frente'), foto('short-preto-lado')]),
  peca(104, 'fitness', 'Legging Cinza', '', 11999, ['GG'], [foto('legging-cinza')]),
  peca(105, 'fitness', 'Legging Azul-Marinho', '', 11999, ['G'], [foto('legging-azul')]),
  peca(106, 'fitness', 'Legging Super Cós Preta · Zero Transparência', '', 13999, ['M'], [video('legging-preta')]),

  peca(107, 'intima', 'Conjunto Fio Duplo com Bojo Levinho', '', null,
    ['Vermelho · G', 'Preto · G'], [foto('conjunto-lingerie')]),
  peca(108, 'intima', 'Cueca Boxer Sem Costura', '', 3499, ['M', 'G', 'GG'], [video('cueca')],
    { opcoesEsgotadas: ['M'] }),
  peca(109, 'intima', 'Calcinha Fio Duplo com Renda e Lacinho', 'Romance', 2499,
    grade(['Verde', 'Preta', 'Azul-marinho', 'Vermelha'], ['P', 'M', 'G', 'GG']), [foto('calcinha-renda')]),
  peca(110, 'intima', 'Calcinha Tanga Lisa', 'Romance', null,
    grade(['Bege', 'Nude', 'Roxa'], ['M', 'G']), [foto('tanga-lisa')]),
  peca(111, 'intima', 'Tanga Fio Duplo Andi', 'Romance', 2299,
    grade(['Azul', 'Roxa'], ['M', 'G']), [foto('tanga-andi')]),
  peca(112, 'intima', 'Tanga Fio Duplo Giovana · Últimas Peças', 'Romance', 2499,
    ['Azul · G', 'Bege · G'], [foto('tanga-giovana')]),
  peca(113, 'intima', 'Calcinha Preta com Renda', '', 2499, ['G'], [video('calcinha-preta')]),
  peca(114, 'intima', 'Tanga Fio Duplo Marisol Marrom com Renda', 'Romance', 2499, ['G'], [foto('tanga-marisol')]),

  peca(115, 'infantil', 'Conjunto de Pijama Infantil Dinossauro', '', 4499, ['9'], [video('pijama-infantil')]),
];
