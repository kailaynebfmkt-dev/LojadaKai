// Produtos do "Catálogo de Beleza – Dezembro 2026".
// O número (id) é fixo: é por ele que se esgota o produto no painel.
// Preço em centavos (1990 = R$ 19,90). preco: null = "consulte o preço".
// Preços e nomes também podem ser alterados pelo painel, sem mexer aqui.

import { CATEGORIAS_MODA, PRODUTOS_MODA } from './moda.js';

const CATEGORIAS_BELEZA = [
  { id: 'rosto', nome: 'Rosto', sub: 'Base, pó, contorno, blush e esponjas' },
  { id: 'olhos', nome: 'Olhos', sub: 'Sombras, máscaras, delineador e lápis' },
  { id: 'labios', nome: 'Lábios', sub: 'Batons, balms e lip gloss' },
  { id: 'chaveiro', nome: 'Lip Gloss Chaveiro', sub: 'Os queridinhos pra pendurar na bolsa' },
  { id: 'skincare', nome: 'Skincare & Banho', sub: 'Limpeza, tratamento e esfoliação' },
  { id: 'corpo', nome: 'Corpo, Cabelo & Perfumes', sub: 'Body splash, hidratantes, cabelo e perfumes' },
];

export const CATEGORIAS = [...CATEGORIAS_BELEZA.map((c) => ({ ...c, aba: 'beleza' })), ...CATEGORIAS_MODA];

const lista = [
  // Rosto
  ['rosto', 'Base Líquida Matte Coração', 'Femme Paris', 1990],
  ['rosto', 'Pó Compacto Quadrado', 'Femme Paris', 2090],
  ['rosto', 'Pó Solto Rosa Mosqueta', 'Isis', 1590],
  ['rosto', 'Corretivo Matte', 'Toque Especial', 1590],
  ['rosto', 'Paleta de Contorno com 2 tons', 'Femme Paris', 2190],
  ['rosto', 'Blush Compacto I Love You', 'Vivai', 1590],
  ['rosto', 'Blush Líquido ou Iluminador Líquido', 'Pink 21', 1890, ['Blush Líquido', 'Iluminador Líquido']],
  ['rosto', 'Esponja de Maquiagem (unidade)', 'Mandala', 790],
  ['rosto', 'Kit Esponja Redonda Honey com 2', 'Amor Anjo', 1490],
  // Olhos
  ['olhos', 'Paleta de Sombras 5 tons', 'Ruby Rose', 2190],
  ['olhos', 'Paleta 3x1 + Gel Incolor', 'Love Rain', 2590],
  ['olhos', 'Máscara de Cílios Milagrosa', 'Mia Make', 1990],
  ['olhos', 'Máscara de Cílios Olhar Perfeito', 'Vivai', 1790],
  ['olhos', 'Gel Incolor Invisible Brow', 'Pink 21', 1790],
  ['olhos', 'Delineador Romance Noir', 'Bellafemme', 1790],
  ['olhos', 'Lápis Preto, Lápis p/ Olhos ou Lápis Labial Matte', 'Vivai · Femme Paris', 800, ['Lápis Preto', 'Lápis p/ Olhos', 'Lápis Labial Matte']],
  // Lábios
  ['labios', 'Batom Matte Lip Stick Dourado', 'B.Two.B', 1790],
  ['labios', 'Batom Líquido Respeitável Público', 'Mia Make', 1890],
  ['labios', 'Lip Gloss SOS Bocão Colors', 'Vivai', 2190],
  ['labios', 'Lip Balm Tinted Feels Mood', 'Ruby Rose', 1590],
  ['labios', 'Lip Balm Candy Bolinha', 'Vivai', 1290],
  ['labios', 'Manteiga de Cacau', 'Griffty', 790],
  ['labios', 'Lip Gloss Tampa Redonda Prata', 'Love Rain', 1790],
  ['labios', 'Lip Gloss Espiral', 'Labranche', 1990],
  ['labios', 'Lip Gloss Plump Maçã', 'Miss Fon', 1990],
  // Lip Gloss Chaveiro
  ['chaveiro', 'Lip Gloss Raspberry com Mosquetão', 'Aozy', 2500],
  ['chaveiro', 'Lip Gloss Chaveiro Coração e Pompom', 'Belle Angel', 2590],
  ['chaveiro', 'Lip Gloss Chaveiro Goiaba', 'Love Rain', 2490],
  ['chaveiro', 'Lip Gloss Chaveiro Biscoito', 'Sweet', 1990],
  ['chaveiro', 'Lip Gloss Choco Chaveiro Nota Musical', 'Pink Grape', 2890],
  ['chaveiro', 'Lip Gloss Shine Chaveiro', 'Cocofleur', 2190],
  ['chaveiro', 'Lip Gloss Cherry Chaveiro Cereja', 'Miss Victory', 3290],
  ['chaveiro', 'Lip Gloss Chaveiro Garrafinha', 'Billion Beauty', 2590],
  ['chaveiro', 'Lip Gloss Borboleta 04# Brick Red', 'Lip Gloss', 2490],
  // Skincare & Banho
  ['skincare', 'Mousse Micelar Bababú Tutti Frutti 150ml', 'Charmelle', 2590],
  ['skincare', 'Sabonete Facial Antissinais 100ml', 'Super Poderes', 2190],
  ['skincare', 'Sérum Facial 3x1', 'Safira', 1990],
  ['skincare', 'Máscara Facial Stitch', 'Million', 1400],
  ['skincare', 'Sabonete Jujuba Laranja 200ml', 'Colorê', 1790],
  ['skincare', 'Sabonete Íntimo Maçã Hot 200ml', 'Apinil Cosméticos', 1300],
  ['skincare', 'Esfoliante Babasoul Morango 250g', 'Soul', 2490],
  ['skincare', 'Esfoliante Doce de Leite 200g', 'Nelô', 2390],
  // Corpo, Cabelo & Perfumes
  ['corpo', 'Body Splash Árabe Fakar Rose 200ml', 'Rhenuks', 4990],
  ['corpo', 'Body Splash Pêssego 200ml', 'Belkit', 4590],
  ['corpo', 'Body Splash Vida Bela 100ml', 'Lady Care', 2990],
  ['corpo', 'Hidratante Corporal Cool Girl', 'Lady Care', 2790],
  ['corpo', 'Hidratante Morango do Nordeste 190g', 'Apiderm', 2190],
  ['corpo', 'Creme para Mãos 40g', 'Mia Make', 1690],
  ['corpo', 'Shampoo ou Condicionador Babosa & Hortelã 500ml', 'Biosave', 2490, ['Shampoo', 'Condicionador']],
  ['corpo', 'Perfume Miniatura Inspiração 30ml', 'Love Rain', 5990],
  ['corpo', 'Perfume Miniatura 35ml', 'Flower Rococo', 4500],
];

const PRODUTOS_BELEZA = lista.map(([categoria, nome, marca, preco, opcoes = []], i) => ({
  id: i + 1,
  categoria,
  nome,
  marca,
  preco,
  opcoes,
  foto: `/img/p/${String(i + 1).padStart(2, '0')}.jpg`,
}));

export const PRODUTOS = [...PRODUTOS_BELEZA, ...PRODUTOS_MODA];
