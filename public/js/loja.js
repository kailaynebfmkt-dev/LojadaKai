import { $, $$, api, dinheiro, doisDigitos, esc, guardar, semAcento } from './comum.js';
import { brilhos, calmo, inclinar, revelar, voar } from './efeitos.js';
import { criarPalco } from './palco3d.js';

const WHATSAPP = '5551999871257';
const zap = (msg) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;
const NOMES_PAGAMENTO = { pix: 'Pix', debito: 'Débito', credito: 'Crédito', entrega: 'Na entrega', outros: 'Outros' };
const nomePagamento = (p, entrega) => (p === 'entrega' && entrega === 'retirada' ? 'Na retirada' : NOMES_PAGAMENTO[p]);
const mensagemPedido = (numero, pagamento, entrega) =>
  `Fiz o pedido ${doisDigitos(numero)} e gostaria de realizar o pagamento em ${nomePagamento(pagamento, entrega)}`;

let loja = { produtos: [], categorias: [], taxaTele: 500, online: true };
let carrinho = guardar.ler('kai:carrinho', []);
let aba = location.hash === '#moda' ? 'moda' : 'beleza';
let categoria = '';
let chaveEnvio = '';
const escolhidas = {}; // opção marcada em cada produto
const parciais = {}; // cor e tamanho marcados, quando a opção tem os dois

const form = $('#passo-dados');
const gaveta = $('#gaveta');

const produto = (id) => loja.produtos.find((p) => p.id === id);
const disponivel = (p, opcao) =>
  p && !p.esgotado && p.preco != null &&
  (p.opcoes.length ? p.opcoes.includes(opcao) && !p.opcoesEsgotadas.includes(opcao) : !opcao);
const semEstoque = (p) => p.esgotado || (p.opcoes.length > 0 && p.opcoesEsgotadas.length === p.opcoes.length);
const abaDe = (p) => loja.categorias.find((c) => c.id === p.categoria)?.aba || 'beleza';
const livres = (p) => p.opcoes.filter((o) => !p.opcoesEsgotadas.includes(o));
const ehGrade = (p) => p.opcoes.length > 0 && p.opcoes.every((o) => o.split(' · ').length === 2);
const rotuloPreco = (p) => (p.preco != null && p.opcoes.length && abaDe(p) === 'beleza' ? ' <small>cada</small>' : '');

let tempoToast;
function toast(msg) {
  const t = $('#toast');
  // Com o carrinho aberto o aviso precisa ficar dentro dele para aparecer por cima.
  ($('dialog[open]') || document.body).append(t);
  t.textContent = msg;
  t.classList.add('ver');
  clearTimeout(tempoToast);
  tempoToast = setTimeout(() => t.classList.remove('ver'), 2600);
}

/* ---------- Catálogo ---------- */
const botaoOpcao = (dados, texto, marcado, fora) =>
  `<button type="button" ${dados} aria-pressed="${marcado}" ${fora ? 'disabled title="Esgotado"' : ''}>${esc(texto)}</button>`;

const linhaOpcoes = (rotulo, botoes) =>
  `<div class="variantes" role="group" aria-label="${rotulo || 'Opções'}">${rotulo ? `<span>${rotulo}</span>` : ''}${botoes}</div>`;

function htmlOpcoes(p) {
  if (!p.opcoes.length || semEstoque(p)) return '';
  const disponiveis = livres(p);
  // Só uma opção disponível: já vem marcada.
  if (disponiveis.length === 1) escolhidas[p.id] = disponiveis[0];

  if (!ehGrade(p)) {
    const rotulo = abaDe(p) === 'moda' ? 'Tamanho' : '';
    return `<div class="opcoes">${linhaOpcoes(rotulo, p.opcoes.map((o) =>
      botaoOpcao(`data-opcao="${esc(o)}"`, o, escolhidas[p.id] === o, p.opcoesEsgotadas.includes(o))).join(''))}</div>`;
  }

  const pares = p.opcoes.map((o) => o.split(' · '));
  const valores = [0, 1].map((i) => [...new Set(pares.map((x) => x[i]))]);
  const marcado = (parciais[p.id] ||= ['', '']);
  const livresPares = disponiveis.map((o) => o.split(' · '));
  valores.forEach((lista, i) => {
    const possiveis = lista.filter((v) => livresPares.some((x) => x[i] === v));
    if (possiveis.length === 1) marcado[i] = possiveis[0];
  });
  const completa = `${marcado[0]} · ${marcado[1]}`;
  escolhidas[p.id] = disponiveis.includes(completa) ? completa : '';

  const cores = valores[0].map((cor) => botaoOpcao(`data-eixo="0" data-valor="${esc(cor)}"`, cor, marcado[0] === cor,
    !livresPares.some((x) => x[0] === cor))).join('');
  const tamanhos = valores[1].map((tam) => botaoOpcao(`data-eixo="1" data-valor="${esc(tam)}"`, tam, marcado[1] === tam,
    !livresPares.some((x) => x[1] === tam && (!marcado[0] || x[0] === marcado[0])))).join('');
  return `<div class="opcoes">${linhaOpcoes('Cor', cores)}${linhaOpcoes('Tamanho', tamanhos)}</div>`;
}

function htmlAcao(p) {
  if (semEstoque(p)) return '<button type="button" class="botao" disabled>Esgotado</button>';
  if (p.preco == null) {
    return `<a class="botao contorno" target="_blank" rel="noopener" href="${esc(zap(`Oi! Qual o preço do produto Nº ${doisDigitos(p.id)} - ${p.nome}?`))}">Consultar</a>`;
  }
  return '<button type="button" class="botao" data-add>Adicionar</button>';
}

function cartao(p) {
  const fora = semEstoque(p);
  const n = doisDigitos(p.id);

  const alto = p.foto.startsWith('/img/moda/t/');
  const temVideo = p.midia?.some((m) => m.tipo === 'video');
  const soVideo = temVideo && p.midia.every((m) => m.tipo === 'video');
  const selo = soVideo ? 'Ver vídeo' : temVideo ? '3D + vídeo' : 'Ver em 3D';

  return `<article class="card ${fora ? 'fora' : ''} ${alto ? 'alto' : ''}" data-id="${p.id}" data-revela="p${p.id}">
    <button type="button" class="foto" data-ver aria-label="Abrir ${esc(p.nome)}">
      <img src="${esc(p.foto)}" alt="${esc(p.nome)}" loading="lazy" width="640" height="640">
      <span class="num">Nº ${n}</span><span class="selo3d">${selo}</span>${fora ? '<span class="faixa">Esgotado</span>' : ''}
    </button>
    <div class="info">
      <h3>${esc(p.nome)}</h3>
      <p class="marca-p">${esc(p.marca)}</p>
      ${htmlOpcoes(p)}
      ${p.preco == null
        ? '<p class="preco consulte">Consulte o preço</p>'
        : `<p class="preco">${dinheiro(p.preco)}${rotuloPreco(p)}</p>`}
      ${htmlAcao(p)}
    </div>
  </article>`;
}

function desenharCatalogo() {
  const termo = semAcento($('#busca').value.trim()).replace(/^n[º°o.]\s*/, '');
  const filtrados = loja.produtos.filter((p) => {
    if (/^\d+$/.test(termo)) return p.id === Number(termo);
    if (termo) return semAcento(`${p.nome} ${p.marca} ${p.opcoes.join(' ')}`).includes(termo);
    return abaDe(p) === aba && (!categoria || p.categoria === categoria);
  });
  $('#catalogo').innerHTML = loja.categorias.map((c) => {
    const ps = filtrados.filter((p) => p.categoria === c.id);
    if (!ps.length) return '';
    return `<section class="categoria"><header data-revela="c${c.id}"><h2>${esc(c.nome)}</h2><p>${esc(c.sub)}</p></header>
      <div class="grade">${ps.map(cartao).join('')}</div></section>`;
  }).join('') || '<p class="nada">Nenhum produto encontrado 💕</p>';
  revelar($('#catalogo'));
}

function desenharChips() {
  $$('.abas-loja [data-aba]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.aba === aba));
  $('#chips').innerHTML = [{ id: '', nome: 'Todos' }, ...loja.categorias.filter((c) => c.aba === aba)]
    .map((c) => `<button type="button" data-cat="${c.id}" aria-pressed="${categoria === c.id}">${esc(c.nome)}</button>`)
    .join('');
}

/* ---------- Carrinho ---------- */
const subtotal = () => carrinho.reduce((s, i) => s + produto(i.id).preco * i.qtd, 0);

function mudouCarrinho() {
  guardar.por('kai:carrinho', carrinho);
  chaveEnvio = '';
  desenharCarrinho();
}

function desenharCarrinho() {
  if (!loja.produtos.length) return;
  const qtd = carrinho.reduce((s, i) => s + i.qtd, 0);
  $('#contador').textContent = qtd;
  $('#v-carrinho').hidden = !qtd;
  $('#v-carrinho').textContent = `Carrinho (${qtd}) →`;
  $('#barra').hidden = !qtd;
  $('#barra-qtd').textContent = `${qtd} ${qtd === 1 ? 'item' : 'itens'}`;
  $('#barra-total').textContent = dinheiro(subtotal());
  $('#subtotal').textContent = dinheiro(subtotal());
  $('#vazio').hidden = qtd > 0;
  $('#resumo-carrinho').hidden = !qtd;

  const ultimo = guardar.ler('kai:ultimo', null);
  const recente = ultimo && Date.now() - ultimo.quando < 48 * 3600e3;
  $('#ultimo-pedido').hidden = !recente;
  if (recente) {
    const link = $('#ultimo-pedido a');
    link.href = zap(mensagemPedido(ultimo.numero, ultimo.pagamento, ultimo.entrega));
    link.textContent = `Reenviar o pedido ${doisDigitos(ultimo.numero)} no WhatsApp`;
  }

  $('#itens').innerHTML = carrinho.map((i, idx) => {
    const p = produto(i.id);
    return `<div class="item" data-idx="${idx}">
      <img src="${esc(p.foto)}" alt="" width="64" height="64">
      <div><h3>${esc(p.nome)}</h3>
        <p>Nº ${doisDigitos(p.id)}${i.opcao ? ` · ${esc(i.opcao)}` : ''} · ${dinheiro(p.preco)}</p>
        <div class="item-acoes">
          <button type="button" data-qtd="-1" aria-label="Diminuir">−</button><span>${i.qtd}</span>
          <button type="button" data-qtd="1" aria-label="Aumentar">+</button>
          <button type="button" class="remover" data-remover>remover</button>
          <b>${dinheiro(p.preco * i.qtd)}</b>
        </div>
      </div></div>`;
  }).join('');
  atualizarValores();
}

function adicionar(id, opcao) {
  const item = carrinho.find((i) => i.id === id && i.opcao === opcao);
  if (item) item.qtd = Math.min(item.qtd + 1, 50);
  else carrinho.push({ id, opcao, qtd: 1 });
  mudouCarrinho();
  toast('Adicionado ao carrinho 🍒');
}

function passo(nome) {
  for (const p of ['carrinho', 'dados', 'pronto']) $(`#passo-${p}`).hidden = p !== nome;
  $('#gaveta-titulo').textContent = { carrinho: 'Seu carrinho', dados: 'Finalizar pedido', pronto: 'Tudo certo!' }[nome];
  $('.gaveta-corpo').scrollTop = 0;
}

function abrirCarrinho() {
  passo('carrinho');
  desenharCarrinho();
  gaveta.showModal();
}

/* ---------- Finalização ---------- */
function atualizarValores() {
  const entrega = form.elements.entrega.value;
  const tele = entrega === 'tele';
  $('#endereco').hidden = !tele;
  $('#endereco').disabled = !tele;
  $('#rotulo-entrega').textContent = entrega === 'retirada' ? 'Na retirada' : 'Na entrega';
  $('#campo-troco').hidden = form.elements.pagamento.value !== 'entrega';
  if (!loja.produtos.length) return;
  const taxa = tele ? loja.taxaTele : 0;
  $('#f-subtotal').textContent = dinheiro(subtotal());
  $('#f-taxa').textContent = !entrega ? 'escolha acima' : tele ? dinheiro(taxa) : 'Grátis (retirada)';
  $('#f-total').textContent = dinheiro(subtotal() + taxa);
}

function dadosDoForm() {
  const v = Object.fromEntries(new FormData(form));
  return {
    nome: v.nome?.trim() || '',
    telefone: v.telefone || '',
    entrega: v.entrega || '',
    endereco: { rua: v.rua, numero: v.numero, bairro: v.bairro, complemento: v.complemento, referencia: v.referencia },
    pagamento: v.pagamento || '',
    troco: v.troco || '',
    obs: v.obs || '',
  };
}

function conferir(d) {
  const faltou = (campo, msg) => ({ campo, msg });
  if (d.nome.length < 2) return faltou('nome', 'Escreva seu nome.');
  const tel = d.telefone.replace(/\D/g, '');
  if (tel.length < 10 || tel.length > 13) return faltou('telefone', 'Escreva seu WhatsApp com DDD.');
  if (!d.entrega) return faltou('entrega', 'Escolha tele-entrega ou retirada.');
  if (d.entrega === 'tele') {
    for (const [campo, rotulo] of [['rua', 'a rua'], ['numero', 'o número'], ['bairro', 'o bairro']]) {
      if (!d.endereco[campo]?.trim()) return faltou(campo, `Preencha ${rotulo} para a tele-entrega.`);
    }
  }
  if (!d.pagamento) return faltou('pagamento', 'Escolha a forma de pagamento.');
  return null;
}

function mostrarErro(msg) {
  $('#erro').hidden = !msg;
  $('#erro').textContent = msg || '';
}

// Se o servidor falhar, a venda não se perde: o pedido completo vai pelo WhatsApp.
function pedidoPorTexto(d) {
  const taxa = d.entrega === 'tele' ? loja.taxaTele : 0;
  const e = d.endereco;
  return [
    `Oi! Quero fazer um pedido (o site não conseguiu registrar). Pagamento em ${nomePagamento(d.pagamento, d.entrega)}.`,
    ...carrinho.map((i) => `${i.qtd}x Nº ${doisDigitos(i.id)} ${produto(i.id).nome}${i.opcao ? ` (${i.opcao})` : ''}`),
    `Total: ${dinheiro(subtotal() + taxa)}`,
    d.entrega === 'tele'
      ? `Tele-entrega: ${e.rua}, ${e.numero} - ${e.bairro}. ${e.complemento || ''} ${e.referencia || ''}`.trim()
      : 'Vou retirar na loja.',
    `Nome: ${d.nome}`,
    d.obs && `Obs: ${d.obs}`,
    d.troco && d.pagamento === 'entrega' && `Troco para: ${d.troco}`,
  ].filter(Boolean).join('\n');
}

async function enviarPedido(ev) {
  ev.preventDefault();
  const d = dadosDoForm();
  const problema = conferir(d);
  $('#plano-b').hidden = true;
  if (problema) {
    mostrarErro(problema.msg);
    const el = form.elements[problema.campo];
    (el.length ? el[0] : el).focus();
    return;
  }
  mostrarErro('');
  const { obs, troco, ...lembrar } = d;
  guardar.por('kai:cliente', lembrar);

  const botao = $('#enviar');
  botao.disabled = true;
  botao.textContent = 'Enviando…';
  chaveEnvio ||= globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try {
    const r = await api('/api/loja', { ...d, itens: carrinho, chave: chaveEnvio });
    const link = zap(mensagemPedido(r.numero, r.pagamento, r.entrega));
    guardar.por('kai:ultimo', { numero: r.numero, pagamento: r.pagamento, entrega: r.entrega, quando: Date.now() });
    carrinho = [];
    mudouCarrinho();
    form.elements.obs.value = '';
    form.elements.troco.value = '';
    $('#pronto-numero').textContent = doisDigitos(r.numero);
    $('#pronto-total').textContent = dinheiro(r.total);
    $('#pronto-zap').href = link;
    passo('pronto');
    setTimeout(() => { location.href = link; }, 1500);
  } catch (e) {
    if (e.status === 409 && e.dados?.indisponiveis) {
      const fora = e.dados.indisponiveis;
      await carregar();
      carrinho = carrinho.filter((i) => !fora.some((f) => f.id === i.id && f.opcao === i.opcao));
      mudouCarrinho();
      passo('carrinho');
      toast(e.message);
    } else {
      mostrarErro(e.message);
      if (!e.status || e.status >= 500) {
        $('#plano-b').href = zap(pedidoPorTexto(d));
        $('#plano-b').hidden = false;
      }
    }
  } finally {
    botao.disabled = false;
    botao.textContent = 'Fazer pedido';
  }
}

/* ---------- Vitrine 3D ---------- */
const vitrine = $('#vitrine');
let palco; // criado no primeiro uso
let naVitrine = 0;

function desenharFicha() {
  const p = produto(naVitrine);
  const categoriaNome = loja.categorias.find((c) => c.id === p.categoria)?.nome || '';
  $('#ficha').innerHTML = `
    <p class="etiqueta">Nº ${doisDigitos(p.id)} · ${esc(categoriaNome)}</p>
    <h2 id="v-nome">${esc(p.nome)}</h2>
    <p class="etiqueta">${esc(p.marca)}</p>
    ${htmlOpcoes(p)}
    <p class="valor">${p.preco == null ? 'Consulte o preço' : dinheiro(p.preco)}${rotuloPreco(p)}</p>
    ${htmlAcao(p).replace('>Adicionar<', '>Adicionar ao carrinho<')}`;
}

let midias = []; // fotos e vídeos do produto aberto
const video = $('#v-video');

function pararVideo() {
  video.pause();
  video.removeAttribute('src');
  video.load();
}

function proporcao(valor) {
  $('.quadro').style.setProperty('--prop', valor);
  $('.quadro').classList.toggle('em-pe', valor < 1);
}

function fotoPlana(src, nome) {
  $('#tela3d').hidden = true;
  $('#arraste').hidden = true;
  $('#foto-plana').hidden = false;
  $('#foto-plana').src = src;
  $('#foto-plana').alt = nome;
}

function mostrarMidia(indice) {
  const p = produto(naVitrine);
  const m = midias[indice];
  $$('#miniaturas button').forEach((b, i) => b.setAttribute('aria-pressed', i === indice));
  palco?.parar();
  pararVideo();
  $('#foto-plana').hidden = true;
  $('#tela3d').hidden = true;
  $('#arraste').hidden = true;
  video.hidden = m.tipo !== 'video';
  proporcao(m.prop);

  if (m.tipo === 'video') {
    video.poster = m.capa;
    video.src = m.src;
    video.setAttribute('aria-label', `Vídeo de ${p.nome}`);
    video.controls = calmo;
    if (!calmo) video.play().catch(() => { video.controls = true; });
    return;
  }

  if (palco === undefined) {
    try {
      palco = criarPalco($('#tela3d'), { calmo });
    } catch (e) {
      console.warn(e);
      palco = null;
    }
  }
  if (!palco) return fotoPlana(m.src, p.nome); // celular sem 3D: mostra a foto grande
  $('#tela3d').hidden = false;
  $('#arraste').hidden = false;
  $('#tela3d').setAttribute('aria-label', `${p.nome} em 3D`);
  palco.mostrar(m.src, m.prof).catch((e) => { console.warn(e); fotoPlana(m.src, p.nome); });
}

function midiasDe(p) {
  const doCatalogo = (p.midia || []).map((m) => ({ ...m, prop: 9 / 16 }));
  if (doCatalogo.some((m) => m.tipo === 'foto')) return doCatalogo;
  // Cosméticos e fotos enviadas pelo painel usam a foto quadrada.
  const quadrada = {
    tipo: 'foto', src: p.foto, prop: 1,
    prof: p.foto.startsWith('/img/p/') ? p.foto.replace('/img/p/', '/img/d/') : '',
  };
  if (!doCatalogo.length) return [quadrada];
  return p.foto.startsWith('/img/moda/') ? doCatalogo : [quadrada, ...doCatalogo];
}

function verProduto(id) {
  const p = produto(id);
  if (!p) return;
  naVitrine = id;
  desenharFicha();
  $('.vitrine-corpo').scrollTop = 0;
  if (!vitrine.open) vitrine.showModal();
  midias = midiasDe(p);
  $('#miniaturas').hidden = midias.length < 2;
  $('#miniaturas').innerHTML = midias.map((m, i) => `
    <button type="button" data-midia="${i}" aria-label="${m.tipo === 'video' ? 'Vídeo' : `Foto ${i + 1}`}">
      <img src="${esc(m.tipo === 'video' ? m.capa : m.src)}" alt="">${m.tipo === 'video' ? '<span>▶</span>' : ''}
    </button>`).join('');
  mostrarMidia(0);
}

function trocarProduto(passos) {
  const atual = produto(naVitrine);
  const lista = loja.produtos.filter((p) => abaDe(p) === abaDe(atual));
  const i = lista.findIndex((p) => p.id === naVitrine);
  verProduto(lista[(i + passos + lista.length) % lista.length].id);
}

$('#miniaturas').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-midia]');
  if (b) mostrarMidia(Number(b.dataset.midia));
});
video.addEventListener('click', () => (video.paused ? video.play() : video.pause()));

function escolher(p, botao, onde) {
  if (botao.dataset.opcao) {
    escolhidas[p.id] = botao.dataset.opcao;
  } else {
    const marcado = (parciais[p.id] ||= ['', '']);
    const eixo = Number(botao.dataset.eixo);
    marcado[eixo] = botao.dataset.valor;
    // Se a combinação não existe, limpa a outra escolha.
    const outro = 1 - eixo;
    if (marcado[outro] && !livres(p).includes(marcado.join(' · '))) marcado[outro] = '';
  }
  $('.opcoes', onde).outerHTML = htmlOpcoes(p);
}

function comprar(p, origem, destino) {
  const opcao = p.opcoes.length ? escolhidas[p.id] : '';
  if (!disponivel(p, opcao)) return toast(ehGrade(p) ? 'Escolha a cor e o tamanho 👆' : 'Escolha uma opção primeiro 👆');
  adicionar(p.id, opcao);
  voar(origem, destino(), p.foto);
}

$('#ficha').addEventListener('click', (ev) => {
  const b = ev.target.closest('button');
  const p = produto(naVitrine);
  if (!b || !p) return;
  if (b.dataset.opcao || b.dataset.eixo) {
    escolher(p, b, $('#ficha'));
    desenharCatalogo();
  } else if ('add' in b.dataset) {
    comprar(p, $('.quadro'), () => $('#v-carrinho'));
  }
});

$$('[data-ir]').forEach((b) => b.addEventListener('click', () => trocarProduto(Number(b.dataset.ir))));
vitrine.addEventListener('keydown', (ev) => {
  if (ev.key === 'ArrowLeft') trocarProduto(-1);
  if (ev.key === 'ArrowRight') trocarProduto(1);
});
vitrine.addEventListener('close', () => { palco?.parar(); pararVideo(); });
$('#v-carrinho').addEventListener('click', () => { vitrine.close(); abrirCarrinho(); });

/* Produtos flutuando em volta da logo */
function desenharOrbita() {
  $$('.orbita').forEach((el) => el.remove());
  const escolhidos = [32, 107, 26, 102].map(produto).filter((p) => p && !semEstoque(p));
  for (const p of loja.produtos) {
    if (escolhidos.length >= 4) break;
    if (!semEstoque(p) && !escolhidos.includes(p)) escolhidos.push(p);
  }
  $('#cena').insertAdjacentHTML('beforeend', escolhidos.map((p) => `
    <button type="button" class="orbita" data-ver="${p.id}" aria-label="Ver ${esc(p.nome)} em 3D"><img src="${esc(p.foto)}" alt=""></button>`).join(''));
}
$('#cena').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-ver]');
  if (b) verProduto(Number(b.dataset.ver));
});

/* ---------- Eventos ---------- */
$('#catalogo').addEventListener('click', (ev) => {
  const card = ev.target.closest('.card');
  if (!card) return;
  const p = produto(Number(card.dataset.id));
  const botao = ev.target.closest('button');
  if (!botao) {
    if (ev.target.closest('.info h3')) verProduto(p.id);
    return;
  }
  if (botao.dataset.opcao || botao.dataset.eixo) escolher(p, botao, card);
  else if ('add' in botao.dataset) comprar(p, $('.foto', card), () => $('#abrir-carrinho'));
  else if ('ver' in botao.dataset) verProduto(p.id);
});

function irParaCatalogo(sempre) {
  const topo = $('#inicio-catalogo').getBoundingClientRect().top + scrollY - 66;
  if (sempre || scrollY > topo) scrollTo({ top: topo });
}

function mudarAba(nova) {
  aba = nova;
  categoria = '';
  $('#busca').value = '';
  history.replaceState(null, '', nova === 'moda' ? '#moda' : location.pathname + location.search);
  desenharChips();
  desenharCatalogo();
}

$$('[data-aba]').forEach((b) => b.addEventListener('click', () => {
  mudarAba(b.dataset.aba);
  irParaCatalogo(b.classList.contains('chamada'));
}));

$('#chips').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-cat]');
  if (!b) return;
  categoria = b.dataset.cat;
  $('#busca').value = '';
  desenharChips();
  desenharCatalogo();
  irParaCatalogo(false);
});

$('#busca').addEventListener('input', desenharCatalogo);

$('#itens').addEventListener('click', (ev) => {
  const linha = ev.target.closest('.item');
  const b = ev.target.closest('button');
  if (!linha || !b) return;
  const idx = Number(linha.dataset.idx);
  if (b.dataset.qtd) carrinho[idx].qtd = Math.min(carrinho[idx].qtd + Number(b.dataset.qtd), 50);
  if ('remover' in b.dataset || carrinho[idx].qtd < 1) carrinho.splice(idx, 1);
  mudouCarrinho();
});

$('#abrir-carrinho').addEventListener('click', abrirCarrinho);
$('#barra').addEventListener('click', abrirCarrinho);
$('#continuar').addEventListener('click', () => { mostrarErro(''); passo('dados'); atualizarValores(); });
$('#voltar').addEventListener('click', () => passo('carrinho'));
form.addEventListener('submit', enviarPedido);
form.addEventListener('input', () => { chaveEnvio = ''; $('#plano-b').hidden = true; mostrarErro(''); });
form.addEventListener('change', atualizarValores);

for (const d of $$('dialog')) {
  d.addEventListener('click', (ev) => {
    if (ev.target === d || ev.target.closest('[data-fechar]')) d.close();
  });
}

/* ---------- Início ---------- */
let ultimaOrbita = '';
async function carregar() {
  try {
    loja = await api('/api/loja');
  } catch (e) {
    if (!loja.produtos.length) {
      $('#catalogo').innerHTML = `<p class="nada">${esc(e.message)}<br><br><a class="botao" href="${zap('Oi! Quero ver os produtos.')}">Chamar no WhatsApp</a></p>`;
    }
    return;
  }
  $('#aviso').hidden = loja.online;
  $('#aviso').textContent = 'Estamos ajustando a loja. Confirme a disponibilidade pelo WhatsApp (51) 99987-1257.';
  // Tira do carrinho o que esgotou ou saiu da loja.
  const antes = carrinho.length;
  carrinho = (Array.isArray(carrinho) ? carrinho : []).filter((i) => disponivel(produto(i.id), i.opcao) && i.qtd > 0);
  if (carrinho.length < antes) toast('Tiramos do carrinho um item que esgotou.');
  guardar.por('kai:carrinho', carrinho);
  // Só refaz a abertura se algo mudou, para os produtos não "piscarem".
  const assinatura = JSON.stringify(loja.produtos.map((p) => [p.id, p.foto, semEstoque(p)]));
  if (assinatura !== ultimaOrbita) {
    ultimaOrbita = assinatura;
    desenharOrbita();
  }
  if (vitrine.open) {
    if (produto(naVitrine)) desenharFicha();
    else vitrine.close();
  }
  desenharChips();
  desenharCatalogo();
  desenharCarrinho();
}

const cliente = guardar.ler('kai:cliente', null);
if (cliente) {
  const campos = { ...cliente, ...cliente.endereco };
  delete campos.endereco;
  delete campos.pagamento;
  for (const [nome, valor] of Object.entries(campos)) {
    if (form.elements[nome] && valor) form.elements[nome].value = valor;
  }
}
atualizarValores();
brilhos($('#brilhos-capa'));
brilhos($('#brilhos-vitrine'), 34);
inclinar($('#catalogo'));
await carregar();
if (location.hash === '#moda') irParaCatalogo(true);

// Quem volta para a aba vê o estoque atualizado.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !$('#enviar').disabled) carregar();
});
