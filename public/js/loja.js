import { $, $$, api, dinheiro, doisDigitos, esc, guardar, semAcento } from './comum.js';

const WHATSAPP = '5551999871257';
const zap = (msg) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;
const NOMES_PAGAMENTO = { pix: 'Pix', debito: 'Débito', credito: 'Crédito', entrega: 'Na entrega', outros: 'Outros' };
const nomePagamento = (p, entrega) => (p === 'entrega' && entrega === 'retirada' ? 'Na retirada' : NOMES_PAGAMENTO[p]);
const mensagemPedido = (numero, pagamento, entrega) =>
  `Fiz o pedido ${doisDigitos(numero)} e gostaria de realizar o pagamento em ${nomePagamento(pagamento, entrega)}`;

let loja = { produtos: [], categorias: [], taxaTele: 500, online: true };
let carrinho = guardar.ler('kai:carrinho', []);
let categoria = '';
let chaveEnvio = '';
const escolhidas = {}; // opção marcada em cada produto

const form = $('#passo-dados');
const gaveta = $('#gaveta');

const produto = (id) => loja.produtos.find((p) => p.id === id);
const disponivel = (p, opcao) =>
  p && !p.esgotado && p.preco != null &&
  (p.opcoes.length ? p.opcoes.includes(opcao) && !p.opcoesEsgotadas.includes(opcao) : !opcao);
const semEstoque = (p) => p.esgotado || (p.opcoes.length > 0 && p.opcoesEsgotadas.length === p.opcoes.length);

let tempoToast;
function toast(msg) {
  const t = $('#toast');
  // Com o carrinho aberto o aviso precisa ficar dentro dele para aparecer por cima.
  (gaveta.open ? gaveta : document.body).append(t);
  t.textContent = msg;
  t.classList.add('ver');
  clearTimeout(tempoToast);
  tempoToast = setTimeout(() => t.classList.remove('ver'), 2600);
}

/* ---------- Catálogo ---------- */
function cartao(p) {
  const fora = semEstoque(p);
  const n = doisDigitos(p.id);
  const opcoes = p.opcoes.length && !fora
    ? `<div class="variantes" role="group" aria-label="Escolha uma opção">${p.opcoes.map((o) => `
        <button type="button" data-opcao="${esc(o)}" aria-pressed="${escolhidas[p.id] === o}" ${p.opcoesEsgotadas.includes(o) ? 'disabled title="Esgotado"' : ''}>${esc(o)}</button>`).join('')}</div>`
    : '';
  let acao;
  if (fora) acao = '<button type="button" class="botao" disabled>Esgotado</button>';
  else if (p.preco == null) acao = `<a class="botao contorno" target="_blank" rel="noopener" href="${esc(zap(`Oi! Qual o preço do produto Nº ${n} - ${p.nome}?`))}">Consultar</a>`;
  else acao = '<button type="button" class="botao" data-add>Adicionar</button>';

  return `<article class="card ${fora ? 'fora' : ''}" data-id="${p.id}">
    <button type="button" class="foto" data-zoom aria-label="Ampliar foto de ${esc(p.nome)}">
      <img src="${esc(p.foto)}" alt="${esc(p.nome)}" loading="lazy" width="640" height="640">
      <span class="num">Nº ${n}</span>${fora ? '<span class="faixa">Esgotado</span>' : ''}
    </button>
    <div class="info">
      <h3>${esc(p.nome)}</h3>
      <p class="marca-p">${esc(p.marca)}</p>
      ${opcoes}
      ${p.preco == null
        ? '<p class="preco consulte">Consulte o preço</p>'
        : `<p class="preco">${dinheiro(p.preco)}${p.opcoes.length ? ' <small>cada</small>' : ''}</p>`}
      ${acao}
    </div>
  </article>`;
}

function desenharCatalogo() {
  const termo = semAcento($('#busca').value.trim()).replace(/^n[º°o.]\s*/, '');
  const filtrados = loja.produtos.filter((p) => {
    if (/^\d+$/.test(termo)) return p.id === Number(termo);
    if (termo) return semAcento(`${p.nome} ${p.marca} ${p.opcoes.join(' ')}`).includes(termo);
    return !categoria || p.categoria === categoria;
  });
  $('#catalogo').innerHTML = loja.categorias.map((c) => {
    const ps = filtrados.filter((p) => p.categoria === c.id);
    if (!ps.length) return '';
    return `<section class="categoria"><header><h2>${esc(c.nome)}</h2><p>${esc(c.sub)}</p></header>
      <div class="grade">${ps.map(cartao).join('')}</div></section>`;
  }).join('') || '<p class="nada">Nenhum produto encontrado 💕</p>';
}

function desenharChips() {
  $('#chips').innerHTML = [{ id: '', nome: 'Todos' }, ...loja.categorias]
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

/* ---------- Eventos ---------- */
$('#catalogo').addEventListener('click', (ev) => {
  const card = ev.target.closest('.card');
  const botao = ev.target.closest('button');
  if (!card || !botao) return;
  const p = produto(Number(card.dataset.id));
  if (botao.dataset.opcao) {
    escolhidas[p.id] = botao.dataset.opcao;
    $$('[data-opcao]', card).forEach((b) => b.setAttribute('aria-pressed', b === botao));
  } else if ('add' in botao.dataset) {
    const opcao = p.opcoes.length ? escolhidas[p.id] : '';
    if (!disponivel(p, opcao)) return toast('Escolha uma opção primeiro 👆');
    adicionar(p.id, opcao);
  } else if ('zoom' in botao.dataset) {
    $('#zoom-img').src = p.foto;
    $('#zoom-img').alt = p.nome;
    $('#zoom-nome').textContent = `Nº ${doisDigitos(p.id)} · ${p.nome}`;
    $('#zoom').showModal();
  }
});

$('#chips').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-cat]');
  if (!b) return;
  categoria = b.dataset.cat;
  $('#busca').value = '';
  desenharChips();
  desenharCatalogo();
  const topo = $('#catalogo').getBoundingClientRect().top + scrollY - 180;
  if (scrollY > topo) scrollTo({ top: topo });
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
await carregar();

// Quem volta para a aba vê o estoque atualizado.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !$('#enviar').disabled) carregar();
});
