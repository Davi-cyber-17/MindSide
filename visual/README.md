# MindSide — versão estática (GitHub Pages)

Só o visual e o que funciona no navegador: **HTML + CSS + JS puros**, sem backend, sem build, sem instalar nada.

## Como usar no GitHub Pages

1. Copie a pasta `mindside/` para dentro do seu repositório (por exemplo, ao lado do `index.html` do portfólio).
2. Faça commit e push.
3. Acesse `https://SEU-USUARIO.github.io/SEU-REPOSITORIO/mindside/`.
4. Para linkar a partir do portfólio: `<a href="mindside/index.html">MindSide</a>` (ou use `mindside/dashboard.html` para abrir direto no painel).

Todos os caminhos são relativos, então funciona em qualquer subpasta.

## O que já funciona

- Visão geral, Assistente, Tarefas, Compromissos, Objetivos, Agenda Semanal, Histórico e Configurações.
- Dados de exemplo carregados na primeira visita (tarefas, objetivos, compromissos, horários livres, rotina fixa, plano de estudos e duas sugestões pendentes — uma delas com conflito de horário de propósito).
- Assistente que interpreta texto livre ("Tenho uma consulta amanhã às 14h e uma prova na sexta") e gera sugestões para aprovar, editar ou rejeitar.
- Detecção de conflitos (compromissos, tarefas agendadas e rotina fixa) e botão "Sugerir outro horário".
- Concluir tarefas atualiza o progresso do objetivo; cronômetro de foco; modo Completo/Simplificado; tema claro/escuro.

## Como os dados são guardados

Tudo fica no `localStorage` do navegador de quem visita. Nada é enviado a servidor, e cada visitante enxerga apenas os próprios dados.

- **Configurações → Excluir dados** apaga tudo; **Carregar cenário** traz os exemplos de volta.
- O botão **Nova sessão** (menu lateral) reinicia o site com os dados de exemplo originais.
- Login e cadastro são só visuais: qualquer e-mail/senha entra e nenhuma senha é guardada.

## Limites desta versão

- O "assistente de IA" é um interpretador de texto que roda no navegador (regras em português), não um modelo de linguagem — por isso entende frases comuns, mas não qualquer texto.
- Os dados não sincronizam entre aparelhos nem navegadores.
- As fontes vêm do Google Fonts; sem internet o site usa as fontes padrão do sistema.

## Estrutura

```
mindside/
├── index.html, dashboard.html, assistente.html, tarefas.html, compromissos.html,
│   objetivos.html, agenda.html, historico.html, configuracoes.html, login.html, cadastro.html
├── css/global.css
├── js/api.js        ← camada de dados local (substitui o backend FastAPI)
├── js/*.js          ← telas, tema, mascote, etc.
└── assets/          ← mascote (SVG) e ícones
```
