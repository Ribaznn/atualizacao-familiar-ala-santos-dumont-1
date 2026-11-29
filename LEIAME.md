# Atualização Familiar — Ala Santos Dumont 1

Site estático (mesmo visual do Mapa dos Distritos) para recadastrar famílias com dados desatualizados.

| Página | O que faz |
|---|---|
| `index.html` | Início: caminho do líder e explicação para as famílias. |
| `lider.html` | Cadastro do líder (nome, e-mail, WhatsApp, distrito, assistentes). Gera o link `familia.html?d=<distrito>&l=<código>&n=<primeiro nome>` com botões de copiar, WhatsApp e compartilhar. |
| `familia.html` | Formulário em tópicos: seus dados, cônjuge (só se casado), filhos, quem mora no lar, saúde, medicações, revisão + autorização. Rascunho fica salvo no aparelho até enviar. |

- `config.js`: URL do App da Web do Google Apps Script. Vazio = modo de teste (nada é gravado).
- `apps-script/Codigo.gs` + `COMO-INSTALAR.md`: planilha mestre (abas Líderes e Respostas), uma planilha por distrito compartilhada só com o líder/assistentes aprovados, avisos por e-mail sem dados pessoais.
- `app.js`: animações de mola (botões, abrir/fechar, passos, selo de concluído), validação, listas, envio. Com "reduzir movimento" ligado, sem animação.
- `estilo.css` + `tema.css` (visual da Igreja) + `img/logo-igreja.svg`.
