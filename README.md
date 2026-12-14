# Palco Livre — Repertório e pedal (versão servidor, login + sincronização)

Criado por Adriano Moura.

Versão com **login por e-mail e senha**: o repertório fica salvo no servidor,
por conta, e aparece igual no celular e no computador. Depois do login, o
aplicativo abre na tela inicial **Palco Livre**, com descrição e botões
grandes: **Repertório**, **Listas de show**, **Palco Livre** (toca todo o
repertório em ordem, sem precisar de lista), **Pedal** (instruções do
M-Vave Cube Turner e teste ao vivo do pedal) e **+ Nova música**.

## O que você precisa criar
Uma conta gratuita em **um** destes serviços (escolha um):
- **Render** — https://render.com (plano gratuito de Web Service)
- **Railway** — https://railway.app (créditos/plano inicial)

Nenhum dos dois é a Play Store: o aplicativo abre pelo **link** do seu
servidor, no navegador do celular e do computador. No celular, dá para
adicionar o link à tela inicial pelo Chrome (⋮ → Adicionar à tela inicial),
ficando com ícone como um aplicativo comum.

## Publicar no Render (passo a passo)
1. Crie a conta no Render e confirme o e-mail.
2. Suba esta pasta (`musicos-app-servidor`) para um repositório no GitHub
   (ou use "New → Web Service" e conecte o repositório).
3. No Render: **New → Web Service**, escolha o repositório.
   - Runtime: **Node** (ou Docker, usando o `Dockerfile` incluído)
   - Build Command: *(vazio — não há dependências para instalar)*
   - Start Command: `node server.js`
   - Plano: Free
   O arquivo `render.yaml` incluído já traz essa configuração (Blueprint).
4. Variáveis de ambiente (Environment):
   - `NODE_ENV` = `production`
   - `DATA_DIR` = `/data` **somente se** você adicionar um disco persistente
     (Persistent Disk, recurso pago no Render). Sem disco, deixe sem essa
     variável — mas leia o aviso abaixo.
   - A porta (`PORT`) o próprio Render define; não precisa configurar.
5. Clique em **Create Web Service** e aguarde o deploy. Você recebe um
   endereço tipo `https://musicos-app.onrender.com`.
6. Abra o endereço, toque em **Criar conta**, cadastre seu e-mail e senha
   (guarde a senha: não há recuperação por e-mail). A conta nova já começa
   com as 4 músicas e a lista "Show de Sexta".
7. No outro aparelho, abra o mesmo endereço e **entre com o mesmo e-mail e
   senha** — o repertório é o mesmo e sincroniza.

## Publicar no Railway (alternativa)
1. Crie a conta em https://railway.app.
2. **New Project → Deploy from GitHub repo** (suba esta pasta antes) ou
   **Empty Project** e envie os arquivos. O `Dockerfile` incluído é detectado.
3. Em **Variables**, adicione `NODE_ENV=production`.
4. Para os dados não sumirem, adicione um **Volume** montado em `/data` e a
   variável `DATA_DIR=/data`.
5. Em **Settings → Networking**, gere o domínio público e abra o link.

## ⚠️ Aviso importante sobre os dados
As contas e músicas ficam num arquivo (`db.json`) no servidor.
- No plano **gratuito do Render, o disco é temporário**: a cada novo deploy
  ou reinício, contas e músicas podem ser apagadas. Para uso sério, use um
  disco persistente (pago) ou o volume do Railway, com `DATA_DIR` apontando
  para ele.
- Faça cópia de segurança de vez em quando pelo botão
  **Exportar repertório (JSON)** dentro do aplicativo.

## Rodar no seu computador (teste)
Requer Node.js 18 ou mais novo (https://nodejs.org):
```
cd musicos-app-servidor
node server.js
```
Abra http://localhost:3000 — crie a conta e teste. Para parar, Ctrl+C.
Os dados de teste ficam na pasta `data/` (não compartilhe essa pasta:
ela contém os hashes das senhas).

## Segurança
- Senhas guardadas só como hash (scrypt com salt), nunca em texto puro.
- Sessões guardadas só como hash do token; cookie HttpOnly.
- Use sempre o endereço **https://** da hospedagem (o cookie de sessão
  vira "Secure" com `NODE_ENV=production`).
- Qualquer pessoa com o link pode criar a própria conta (cada conta vê só
  o seu repertório). Não compartilhe sua senha.

## O que tem
Tela inicial Palco Livre, repertório, listas de show, palco livre (todo o
repertório em ordem), tela do pedal com instruções e teste, modo palco com
tela cheia, avanço por pedal (PageDown/PageUp/setas), teclado e toque,
tamanho da letra, transposição de tom, formatação de letra/cifras
preservada ao colar, exportar/importar JSON e sincronização automática
entre aparelhos logados.

## Atualizar uma versão já publicada (GitHub + Render)
Descompacte o zip novo, no repositório do GitHub use **Add file → Upload
files**, arraste todo o conteúdo da pasta (mantendo a pasta `public` como
pasta) e confirme com **Commit changes**. O Render publica a nova versão
sozinho. Atenção: no plano gratuito do Render o disco é temporário e o
novo deploy pode apagar contas e músicas — exporte o repertório (JSON)
antes de atualizar; se apagar, crie a conta de novo (ela já vem com as
4 músicas e a lista "Show de Sexta") e importe o JSON.
