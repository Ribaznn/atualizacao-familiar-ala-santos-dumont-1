# Como ligar o site à planilha Google (uns 5 minutos)

Faça isso logado na **sua** conta Google, no computador.

## 1. Criar a planilha
1. Abra https://sheets.new
2. Dê o nome **Atualização Familiar — Ala Santos Dumont 1**.

## 2. Colar o script
1. Na planilha, menu **Extensões → Apps Script**.
2. Apague tudo o que estiver no editor e cole o conteúdo do arquivo `Codigo.gs` (desta pasta).
3. Clique no disquete (**Salvar**).

## 3. Preparar e autorizar
1. No topo do editor, escolha a função **preparar** e clique em **Executar**.
2. O Google pede autorização: **Revisar permissões** → escolha sua conta → **Avançado** → **Acessar Atualização Familiar (não seguro)** → **Permitir**.
   (Aparece "não seguro" porque o script é seu e não passou pela verificação do Google; é normal.)
3. Volte à planilha: devem aparecer as abas **Líderes** e **Respostas** e o menu **Atualização Familiar**.

## 4. Publicar como App da Web
1. No editor do Apps Script: **Implantar → Nova implantação**.
2. Na engrenagem, escolha **App da Web**.
3. **Executar como:** Eu · **Quem pode acessar:** Qualquer pessoa.
4. **Implantar** e copie o **URL do app da Web** (termina em `/exec`).
5. Mande esse URL no chat. Ele vai no `config.js` do site e o site sai do modo de teste.

## Como usar no dia a dia
- Quando um líder se cadastra, chega um e-mail para você.
- Na aba **Líderes**, confira e marque **Aprovado** na linha dele.
- Menu **Atualização Familiar → Liberar acesso dos líderes aprovados**. O script cria a planilha do distrito (se ainda não existir), compartilha só com o líder e os assistentes que têm e-mail e manda o link para eles.
- Cada resposta de família vai para a aba **Respostas** (todas) e para a planilha do distrito. Os líderes aprovados recebem um aviso por e-mail, sem dados pessoais no texto.

## Se mudar o script depois
**Implantar → Gerenciar implantações → editar (lápis) → Versão: Nova versão → Implantar.** O URL continua o mesmo.
