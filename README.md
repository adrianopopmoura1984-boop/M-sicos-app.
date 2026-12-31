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
6. Abra o endereço, toque em **Criar conta**, cadastre seu e-mail e senha.
   Ao criar a conta, o aplicativo mostra um **código de recuperação** uma
   única vez: copie e guarde num lugar seguro. A conta nova já começa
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

## Login, senha e código de recuperação
- Botão **👁 Mostrar/Ocultar** em todos os campos de senha, para conferir
  o que foi digitado.
- **Continuar conectado neste aparelho** (marcado): o login fica lembrado
  por até 180 dias no celular/computador. Desmarcado, o login vale só
  enquanto o navegador estiver aberto (até 12 horas). O navegador (Chrome)
  também pode oferecer **salvar a senha** neste aparelho — aceite se o
  aparelho for só seu.
- **Código de recuperação**: ao criar a conta, o aplicativo mostra um
  código (formato `XXXX-XXXX-XXXX-XXXX`) uma única vez. Guarde bem: se
  esquecer a senha, toque em **Esqueci minha senha** na tela de login e
  use o e-mail + código para criar uma senha nova. O código é de uso
  único; depois de usar, entre e gere outro em **Minha conta**. Em
  **Minha conta** também dá para gerar um código novo a qualquer momento
  (pede a senha atual e apaga o código antigo).
- Não há recuperação por e-mail, SMS ou WhatsApp nesta versão. Sem a
  senha e sem o código de recuperação, não dá para recuperar a conta.

## Segurança
- Senhas e códigos de recuperação guardados só como hash (scrypt com
  salt), nunca em texto puro.
- Sessões guardadas só como hash do token; cookie HttpOnly.
- Use sempre o endereço **https://** da hospedagem (o cookie de sessão
  vira "Secure" com `NODE_ENV=production`).
- Qualquer pessoa com o link pode criar a própria conta (cada conta vê só
  o seu repertório). Não compartilhe sua senha.

## O que tem
Tela inicial Palco Livre, repertório, listas de show, palco livre (todo o
repertório em ordem), tela do pedal com instruções e teste, modo palco com
tela cheia (controles ocultos; toque no meio da tela para mostrar),
limitador de tela digitável, prévia da edição por formato de aparelho
(celular/tablet/notebook/computador), avanço por pedal
(PageDown/PageUp/setas), teclado e toque, tamanho da letra, transposição
de tom, formatação de letra/cifras preservada ao colar, exportar/importar
JSON e sincronização automática entre aparelhos logados.

## Atualizar uma versão já publicada (GitHub + Render)
Descompacte o zip novo, no repositório do GitHub use **Add file → Upload
files**, arraste todo o conteúdo da pasta (mantendo a pasta `public` como
pasta) e confirme com **Commit changes**. O Render publica a nova versão
sozinho. Atenção: no plano gratuito do Render o disco é temporário e o
novo deploy pode apagar contas e músicas — exporte o repertório (JSON)
antes de atualizar; se apagar, crie a conta de novo (ela já vem com as
4 músicas e a lista "Show de Sexta") e importe o JSON.

## Novidades da v3 (correções)
- **Letra sem passar da tela**: no palco, na tela da música e na prévia do
  editor, linhas longas quebram junto com a linha de cifras, mantendo cada
  cifra em cima da sílaba certa, em qualquer tamanho de letra.
- **Cores**: cifras em dourado, diferentes da letra. No botão **Cores**
  (tela inicial ou palco) dá para escolher a cor da tela, da letra e das
  cifras; a escolha fica guardada no aparelho.
- **Botão ← Voltar** nas telas de repertório, listas, música, pedal, cores
  e editor, voltando para a tela anterior.
- **Pedal: rolagem**: no palco, o botão "Pedal: próxima música / Pedal:
  rolagem" escolhe se o pedal passa de música ou rola a letra; no modo
  rolagem, ao chegar no fim da música, mais um toque passa pra próxima
  (e no início, um toque pra cima volta pra anterior).
- **Logo nova**: emblema circular dourado com violão, luzes de palco e o
  pedal grande escrito Palco Livre; as cores do aplicativo combinam com ela.
- **Login melhorado**: botão de olho para mostrar/ocultar a senha,
  "Continuar conectado neste aparelho", código de recuperação para trocar
  a senha esquecida (sem e-mail/SMS) e tela **Minha conta** para gerar um
  código novo.

## Novidades da v5 (observações do Adriano, 16/12)
- **Botão de sair da tela cheia oculto**: no modo palco em tela cheia, a
  barra de controles e o botão "Sair da tela cheia" ficam ocultos, só a
  letra na tela. Toque (ou clique) no meio da tela para mostrar os botões;
  eles somem de novo sozinhos depois de alguns segundos. No computador, a
  tecla Esc continua saindo da tela cheia. Pedal e toque nas bordas para
  avançar/voltar funcionam igual, sem fazer os botões aparecerem.
- **Limitador de tela digitável**: no palco, o botão **Limite de tela**
  (também dentro do painel Cores) abre um campo para digitar quantos por
  cento da largura da tela a letra pode usar, de 50% a 100%, com botões
  −/+ e atalhos 70%, 80%, 90% e "Tela toda (100%)". O padrão é 100%
  (tela toda). Em notebook e computador, um limite menor deixa a letra
  mais no meio e mais fácil de ler; a quebra das linhas respeita o limite
  e a escolha fica guardada no aparelho.
- **Prévia por formato na edição**: ao editar ou criar uma música, os
  botões **Celular / Tablet / Notebook / Computador** mostram a prévia
  ("como vai aparecer no palco") na largura típica de cada aparelho
  (aprox. 390, 820, 1280 e 1600 px), para conferir como a letra e as
  cifras quebram em cada formato antes de salvar. Formatos maiores que a
  tela atual aparecem reduzidos só para caber, com a mesma quebra. Trocar
  o formato da prévia não altera a letra/cifra salva — o conteúdo continua
  exatamente como foi colado. A escolha do formato fica guardada no
  aparelho.


## Novidades da v7 (repertório não some mais, 31/12/2026)
O disco gratuito do Render é temporário e o repertório voltou de 7 para as
4 músicas originais mais de uma vez (17, 18 e 31/12). A v7 resolve sem
custo e sem conta nova, com **backup automático neste aparelho**:
- Toda vez que o repertório é carregado, salvo ou importado, o aplicativo
  guarda uma cópia completa no próprio celular/computador (por conta, com
  data/hora, contagem de músicas e um marcador de versão).
- Ao abrir/entrar, se o servidor devolver menos músicas ou uma versão mais
  antiga que a cópia deste aparelho, o aplicativo restaura a cópia sozinho,
  envia de volta ao servidor e avisa: "Repertório restaurado da cópia
  deste aparelho". Sair do aplicativo no meio do show e reabrir mantém as
  músicas.
- Excluir uma música de propósito continua funcionando: a exclusão sobe a
  versão, então ela não volta — nem neste aparelho, nem no outro.
- O servidor recusa sobrescrita com versão antiga (aparelho atrasado) e
  devolve a biblioteca atual para ele adotar.
- Exportar/importar JSON continua igual. A cópia de cada aparelho protege
  aquele aparelho: se o servidor apagar tudo e o celular também for trocado
  sem exportar, volta para as 4 originais — por isso o JSON exportado de
  vez em quando continua sendo a cópia de segurança definitiva.
- Conferir a versão no ar: abrir `/api/version` no endereço do aplicativo
  deve responder `{"app":"Palco Livre","version":7}`.
