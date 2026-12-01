# Kai Nails e Store 🍒

Loja online feita a partir do Catálogo de Beleza (Dezembro 2026).
A cliente monta o carrinho, escolhe tele-entrega (R$ 5,00 em Tramandaí) ou retirada
(Rua Sergipe, 1218, Nova Tramandaí) e é levada ao WhatsApp com a mensagem
"Fiz o pedido XX e gostaria de realizar o pagamento em …".
**Nenhum pagamento é feito no site.**

- Loja: `/`
- Painel da loja: `/admin`

## Colocar no ar (Vercel) – só na primeira vez

1. Entre em [vercel.com](https://vercel.com) com sua conta do GitHub.
2. **Add New → Project**, escolha o repositório `LojadaKai` e clique em **Deploy**
   (não precisa mudar nada; em *Framework Preset* deixe **Other**).
3. No projeto, abra **Storage** → crie um banco **Upstash → Redis** (tem plano grátis)
   e **conecte ao projeto**. É ele que guarda pedidos e estoque.
4. Em **Settings → Environment Variables**, crie `ADMIN_CODE` e, no valor,
   coloque o código que você quer usar para entrar no painel.
5. Em **Deployments**, no último deploy, clique em **⋯ → Redeploy**.

Pronto. Teste: entre em `/admin`, esgote um produto e veja na loja.

> O código do painel **não fica no repositório** de propósito: o repositório é público.
> Para trocar o código, mude `ADMIN_CODE` na Vercel e faça *Redeploy*.

## Usando o painel

- **Esgotar pelo número:** digite `3, 12, 40` e toque em *Marcar esgotado*.
- **Produtos com opções** (07, 16 e 49): dá para esgotar só uma opção (ex.: só o Shampoo).
- **Editar:** nome, marca, preço, categoria, opções e foto.
- **+ Novo produto:** recebe o próximo número automaticamente (52, 53…).
- **Pedidos:** atualizam sozinhos a cada 30 segundos. Mude a situação para
  Pago, Concluído ou Cancelado.
- Marcar um pedido não altera o estoque: quando um produto acabar, esgote pelo número.

⚠️ O **Nº 34 (Lip Gloss Borboleta 04#)** veio sem preço no catálogo. Ele aparece como
"Consulte o preço". Para vender pelo site, coloque o preço em *Editar*.

## Testar no computador

Crie um arquivo `.env` com `ADMIN_CODE=seu-codigo` e rode `npm run dev`
(abre em http://localhost:5210). Não precisa instalar nada além do Node.
Os dados de teste ficam na pasta `.dados` e não vão para a internet.

## Arquivos

| Pasta | O que tem |
|---|---|
| `public/` | Loja, painel, estilos e fotos |
| `api/` | Servidor (produtos, pedidos, painel) |
| `lib/catalogo.js` | Os 51 produtos do catálogo |
| `lib/loja.js` | Taxa da tele e regras do pedido |
