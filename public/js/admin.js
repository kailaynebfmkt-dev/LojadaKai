import { $, $$, api, dinheiro, doisDigitos, esc, guardar, semAcento } from './comum.js';

const SITUACOES = { novo: 'Novo', pago: 'Pago', concluido: 'Concluído', cancelado: 'Cancelado' };
const PAGAMENTOS = { pix: 'Pix', debito: 'Débito', credito: 'Crédito', entrega: 'Na entrega', outros: 'Outros' };

let token = guardar.ler('kai:token', '');
let dados = { produtos: [], pedidos: [], categorias: [] };
let editando = null;
let fotoNova = '';
let ocupado = false;

let tempoToast;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('ver');
  clearTimeout(tempoToast);
  tempoToast = setTimeout(() => t.classList.remove('ver'), 3200);
}

function tela(logado) {
  $('#login').hidden = logado;
  $('#painel').hidden = !logado;
}

function deslogar(msg) {
  token = '';
  guardar.por('kai:token', '');
  $('#editor').close();
  tela(false);
  $('#erro-login').textContent = msg || '';
  $('#erro-login').hidden = !msg;
}

/** Envia uma ação; o servidor devolve o painel atualizado. */
async function agir(corpo, aviso) {
  if (ocupado) return false;
  ocupado = true;
  document.body.classList.add('ocupado');
  try {
    dados = await api('/api/admin', corpo, token);
    desenhar();
    if (aviso) toast(aviso);
    return true;
  } catch (e) {
    if (e.status === 401) deslogar(e.message);
    else {
      toast(e.message);
      if ($('#editor').open) {
        $('#erro-produto').textContent = e.message;
        $('#erro-produto').hidden = false;
      }
      desenhar();
    }
    return false;
  } finally {
    ocupado = false;
    document.body.classList.remove('ocupado');
  }
}

/* ---------- Pedidos ---------- */
const dataHora = (iso) =>
  new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function cartaoPedido(p) {
  const tel = p.telefone.length <= 11 ? `55${p.telefone}` : p.telefone;
  const e = p.endereco;
  const pagamento = p.pagamento === 'entrega' && p.entrega === 'retirada' ? 'Na retirada' : PAGAMENTOS[p.pagamento];
  return `<article class="pedido ${esc(p.status)}" data-numero="${p.numero}">
    <div class="pedido-topo"><h3>Pedido ${doisDigitos(p.numero)}</h3><small>${dataHora(p.criado)}</small></div>
    <p><b>${esc(p.nome)}</b> · ${esc(p.telefone)}</p>
    <ul>${p.itens.map((i) => `<li><span>${i.qtd}x <b>Nº ${doisDigitos(i.id)}</b> ${esc(i.nome)}${i.opcao ? ` (${esc(i.opcao)})` : ''}</span><span>${dinheiro(i.preco * i.qtd)}</span></li>`).join('')}</ul>
    ${p.entrega === 'tele'
      ? `<p>🛵 <b>Tele-entrega:</b> ${esc(e.rua)}, ${esc(e.numero)} · ${esc(e.bairro)}${e.complemento ? ` · ${esc(e.complemento)}` : ''}${e.referencia ? ` · Ref.: ${esc(e.referencia)}` : ''}</p>`
      : '<p>🏠 <b>Vai retirar</b> na Rua Sergipe, 1218</p>'}
    <p>💳 <b>Pagamento:</b> ${pagamento}${p.troco ? ` · troco para ${esc(p.troco)}` : ''}</p>
    ${p.obs ? `<p>📝 ${esc(p.obs)}</p>` : ''}
    <p><b>Total: ${dinheiro(p.total)}</b>${p.taxa ? ` (com ${dinheiro(p.taxa)} de tele)` : ''}</p>
    <div class="pedido-acoes">
      <select data-status aria-label="Situação do pedido">${Object.entries(SITUACOES).map(([v, n]) => `<option value="${v}" ${v === p.status ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <a class="botao contorno" target="_blank" rel="noopener" href="https://wa.me/${esc(tel)}?text=${encodeURIComponent(`Oi ${p.nome}! Aqui é da Kai Nails e Store, sobre o seu pedido ${doisDigitos(p.numero)}.`)}">Chamar cliente</a>
      <button type="button" class="apagar" data-apagar>apagar</button>
    </div>
  </article>`;
}

function desenharPedidos() {
  const todos = dados.pedidos;
  const novos = todos.filter((p) => p.status === 'novo').length;
  $('#n-novos').textContent = novos;
  $('#n-novos').hidden = !novos;

  const dia = (d) => new Date(d).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  const hoje = dia(Date.now());
  const vendidos = todos.filter((p) => ['pago', 'concluido'].includes(p.status));
  $('#numeros').innerHTML = `
    <div><b>${todos.filter((p) => dia(p.criado) === hoje).length}</b>pedidos hoje</div>
    <div><b>${novos}</b>aguardando</div>
    <div><b>${dinheiro(vendidos.reduce((s, p) => s + p.total, 0))}</b>pagos + concluídos</div>`;

  const filtro = $('#filtro-status').value;
  const termo = semAcento($('#busca-pedido').value.trim());
  const lista = todos.filter((p) => {
    // A busca ignora o filtro: assim o pedido que chegou no WhatsApp sempre aparece.
    if (/^\d+$/.test(termo)) return p.numero === Number(termo);
    if (termo) return semAcento(p.nome).includes(termo);
    return !filtro || (filtro === 'abertos' ? ['novo', 'pago'].includes(p.status) : p.status === filtro);
  });
  $('#pedidos').innerHTML = lista.map(cartaoPedido).join('') || '<p class="nada">Nenhum pedido aqui ainda.</p>';
}

/* ---------- Produtos ---------- */
function linhaProduto(p) {
  const todasFora = p.opcoes.length > 0 && p.opcoesEsgotadas.length === p.opcoes.length;
  const fora = p.esgotado || todasFora;
  const categoria = dados.categorias.find((c) => c.id === p.categoria)?.nome || '';
  return `<article class="linha-produto ${fora ? 'fora' : ''}" data-id="${p.id}">
    <img src="${esc(p.foto)}" alt="" loading="lazy" width="70" height="70">
    <div><h3><span>Nº ${doisDigitos(p.id)}</span>${esc(p.nome)}</h3>
      <p>${esc(p.marca)} · ${esc(categoria)}</p>
      <p><b>${p.preco == null ? 'Sem preço (aparece como "Consulte")' : dinheiro(p.preco)}</b>${p.oculto ? ' · 🙈 oculto na loja' : ''}</p></div>
    <div class="linha-acoes">
      <button type="button" class="estoque ${fora ? 'fora' : ''}" data-estoque="${fora ? 'voltar' : 'esgotar'}">${fora ? '✕ Esgotado · tocar para repor' : '✓ Em estoque · tocar para esgotar'}</button>
      ${!p.esgotado ? p.opcoes.map((o) => {
        const f = p.opcoesEsgotadas.includes(o);
        return `<button type="button" class="estoque ${f ? 'fora' : ''}" data-op="${esc(o)}" data-fora="${f}">${f ? '✕' : '✓'} ${esc(o)}</button>`;
      }).join('') : ''}
      <button type="button" data-editar>Editar</button>
      <button type="button" data-ocultar>${p.oculto ? 'Mostrar na loja' : 'Ocultar'}</button>
      ${p.doPainel ? '<button type="button" data-excluir>Excluir</button>' : ''}
    </div>
  </article>`;
}

function desenharProdutos() {
  const filtro = $('#filtro-produto').value;
  const termo = semAcento($('#busca-produto').value.trim());
  const lista = dados.produtos.filter((p) => {
    if (filtro === 'esgotados' && !p.esgotado && !p.opcoesEsgotadas.length) return false;
    if (filtro === 'ocultos' && !p.oculto) return false;
    if (/^\d+$/.test(termo)) return p.id === Number(termo);
    return semAcento(`${p.nome} ${p.marca}`).includes(termo);
  });
  $('#produtos').innerHTML = lista.map(linhaProduto).join('') || '<p class="nada">Nenhum produto neste filtro.</p>';
}

function desenhar() {
  desenharPedidos();
  desenharProdutos();
}

/* ---------- Editor de produto ---------- */
function abrirEditor(p) {
  editando = p;
  fotoNova = '';
  const f = $('#form-produto');
  f.reset();
  f.elements.categoria.innerHTML = dados.categorias.map((c) => `<option value="${c.id}">${esc(c.nome)}</option>`).join('');
  $('#editor-titulo').textContent = p ? `Produto Nº ${doisDigitos(p.id)}` : 'Novo produto';
  $('#erro-produto').hidden = true;
  $('#previa').hidden = !p;
  if (p) {
    $('#previa').src = p.foto;
    f.elements.nome.value = p.nome;
    f.elements.marca.value = p.marca;
    f.elements.categoria.value = p.categoria;
    f.elements.preco.value = p.preco == null ? '' : (p.preco / 100).toFixed(2).replace('.', ',');
    f.elements.opcoes.value = p.opcoes.join(', ');
  }
  $('#editor').showModal();
}

/** Recorta a foto em quadrado e reduz antes de enviar. */
async function prepararFoto(arquivo) {
  const img = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  const lado = Math.min(img.width, img.height);
  const tela = document.createElement('canvas');
  tela.width = tela.height = Math.min(lado, 800);
  const ctx = tela.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, tela.width, tela.height);
  ctx.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, tela.width, tela.height);
  let qualidade = 0.84;
  let url = tela.toDataURL('image/jpeg', qualidade);
  while (url.length > 600_000 && qualidade > 0.4) url = tela.toDataURL('image/jpeg', (qualidade -= 0.1));
  return url;
}

/** "19,90", "19.90", "R$ 1.299,00" → centavos. Vazio → null. */
function lerPreco(v) {
  let s = v.replace(/[R$\s]/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(s) && Number(s) > 0 ? Math.round(Number(s) * 100) : NaN;
}

$('#arquivo').addEventListener('change', async (ev) => {
  const arquivo = ev.target.files[0];
  if (!arquivo) return;
  try {
    fotoNova = await prepararFoto(arquivo);
    $('#previa').src = fotoNova;
    $('#previa').hidden = false;
    $('#erro-produto').hidden = true;
  } catch {
    fotoNova = '';
    $('#erro-produto').textContent = 'Não consegui abrir essa imagem. Tente uma foto JPG ou PNG.';
    $('#erro-produto').hidden = false;
  }
});

$('#form-produto').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.target.elements;
  const preco = lerPreco(f.preco.value);
  const erro = f.nome.value.trim().length < 2 ? 'Escreva o nome do produto.'
    : Number.isNaN(preco) ? 'Preço inválido. Use, por exemplo, 19,90.'
    : !editando && !fotoNova ? 'Coloque uma foto do produto.' : '';
  $('#erro-produto').textContent = erro;
  $('#erro-produto').hidden = !erro;
  if (erro) return;
  const botao = $('#salvar-produto');
  botao.disabled = true;
  const ok = await agir({
    acao: 'salvar',
    id: editando?.id,
    foto: fotoNova || undefined,
    produto: {
      nome: f.nome.value, marca: f.marca.value, categoria: f.categoria.value, preco,
      opcoes: f.opcoes.value.split(',').map((o) => o.trim()).filter(Boolean),
    },
  }, 'Produto salvo ✓');
  botao.disabled = false;
  if (ok) $('#editor').close();
});

$('#fechar-editor').addEventListener('click', () => $('#editor').close());
$('#novo-produto').addEventListener('click', () => abrirEditor(null));

/* ---------- Eventos ---------- */
$('#produtos').addEventListener('click', (ev) => {
  const linha = ev.target.closest('.linha-produto');
  const b = ev.target.closest('button');
  if (!linha || !b) return;
  const p = dados.produtos.find((x) => x.id === Number(linha.dataset.id));
  const n = doisDigitos(p.id);
  if (b.dataset.estoque) {
    const esgotado = b.dataset.estoque === 'esgotar';
    agir({ acao: 'esgotar', ids: [p.id], esgotado }, `Nº ${n} ${esgotado ? 'esgotado' : 'de volta ao estoque'} ✓`);
  } else if (b.dataset.op) {
    const esgotado = b.dataset.fora !== 'true';
    agir({ acao: 'opcao', id: p.id, opcao: b.dataset.op, esgotado }, `${b.dataset.op}: ${esgotado ? 'esgotado' : 'em estoque'} ✓`);
  } else if ('editar' in b.dataset) {
    abrirEditor(p);
  } else if ('ocultar' in b.dataset) {
    agir({ acao: 'visibilidade', id: p.id, oculto: !p.oculto }, p.oculto ? 'Aparecendo na loja ✓' : 'Escondido da loja ✓');
  } else if ('excluir' in b.dataset && confirm(`Excluir o produto Nº ${n} - ${p.nome}?`)) {
    agir({ acao: 'excluirProduto', id: p.id }, 'Produto excluído');
  }
});

$('#rapido').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const campo = $('#numeros-rapido');
  const texto = campo.value.trim();
  if (!/^\d+([\s,;]+\d+)*[\s,;]*$/.test(texto)) return toast('Digite só os números dos produtos.');
  const ids = [...new Set(texto.split(/[\s,;]+/).filter(Boolean).map(Number))];
  const esgotado = ev.submitter?.value !== 'voltar';
  const nomes = ids.map(doisDigitos).join(', ');
  if (await agir({ acao: 'esgotar', ids, esgotado }, `Nº ${nomes}: ${esgotado ? 'esgotado' : 'em estoque'} ✓`)) campo.value = '';
});

$('#pedidos').addEventListener('change', (ev) => {
  if (!ev.target.matches('[data-status]')) return;
  const numero = Number(ev.target.closest('.pedido').dataset.numero);
  agir({ acao: 'status', numero, status: ev.target.value }, `Pedido ${doisDigitos(numero)}: ${SITUACOES[ev.target.value]} ✓`);
});

$('#pedidos').addEventListener('click', (ev) => {
  if (!ev.target.closest('[data-apagar]')) return;
  const numero = Number(ev.target.closest('.pedido').dataset.numero);
  if (confirm(`Apagar o pedido ${doisDigitos(numero)} para sempre? Para só cancelar, mude a situação.`)) {
    agir({ acao: 'excluirPedido', numero }, 'Pedido apagado');
  }
});

for (const b of $$('.abas button')) {
  b.addEventListener('click', () => {
    $$('.abas button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    $('#aba-pedidos').hidden = b.dataset.aba !== 'pedidos';
    $('#aba-produtos').hidden = b.dataset.aba !== 'produtos';
  });
}
$('#filtro-status').addEventListener('change', desenharPedidos);
$('#busca-pedido').addEventListener('input', desenharPedidos);
$('#filtro-produto').addEventListener('change', desenharProdutos);
$('#busca-produto').addEventListener('input', desenharProdutos);
$('#atualizar').addEventListener('click', () => agir({ acao: 'dados' }, 'Atualizado ✓'));
$('#sair').addEventListener('click', async () => {
  await api('/api/admin', { acao: 'sair' }, token).catch(() => {});
  deslogar();
});

$('#form-login').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const botao = $('button', ev.target);
  botao.disabled = true;
  $('#erro-login').hidden = true;
  try {
    const r = await api('/api/admin', { acao: 'entrar', codigo: ev.target.elements.codigo.value.trim() });
    token = r.token;
    guardar.por('kai:token', token);
    ev.target.reset();
    tela(true);
    await agir({ acao: 'dados' });
  } catch (e) {
    $('#erro-login').textContent = e.message;
    $('#erro-login').hidden = false;
  } finally {
    botao.disabled = false;
  }
});

if (token) {
  tela(true);
  agir({ acao: 'dados' });
} else tela(false);

// Pedidos novos aparecem sozinhos, sem travar a tela.
setInterval(async () => {
  const mexendo = () => ocupado || $('#editor').open || document.activeElement?.matches('select');
  if (!token || document.hidden || mexendo()) return;
  const antes = JSON.stringify(dados);
  try {
    const novo = await api('/api/admin', { acao: 'dados' }, token);
    // Se a dona mexeu em algo durante a busca, esta resposta já está velha.
    if (!mexendo() && JSON.stringify(dados) === antes && JSON.stringify(novo) !== antes) {
      dados = novo;
      desenhar();
    }
  } catch (e) {
    if (e.status === 401) deslogar(e.message);
  }
}, 30000);
