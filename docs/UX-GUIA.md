# Guia de UX do My Routine

Princípios: centralização no usuário · simplicidade · consistência · eficiência · feedback e orientação · acessibilidade · escalabilidade.

## Padrões (use sempre os mesmos)
| Situação | Padrão | Onde |
|---|---|---|
| Criar algo | Janela de baixo para cima (`dialog.folha`) com alça, título, botão × e botões de ação no fim | `css/app.css` (Janelas) |
| Confirmar que algo aconteceu | `aviso("Mensagem", desfazer?)` → aviso flutuante com "Desfazer" | `js/avisos.js`, `js/toast.js` |
| Anotar sem decidir | "+" → campo de anotação rápida (entende "amanhã 9h") | `js/rapido-base.js` |
| Achar qualquer coisa | Lupa no topo (ou tecla `/`) | `js/busca-base.js`, `js/busca.js` |
| Trocar de período | Botões ‹ › **e** deslizar para os lados (`data-swipe-prev` / `data-swipe-next`) | `js/gestos.js` |
| Voltar | Botão "Voltar" no topo fora das telas principais; o botão voltar do Android também funciona (hash) | `js/app.js` (`marcarNav`) |
| Carregando | Esqueleto (`.sk`) no lugar do conteúdo; só mostra "dia livre" depois da 1ª leitura | `js/agenda.js` |
| Tela vazia | Mensagem curta + ações para começar (`.guia`) | `index.html` (`#vazio-hoje`) |

## Acessibilidade (conferir ao mudar cores ou componentes)
- Texto pequeno: contraste mínimo 4,5:1. Use `--tinta`, `--tinta-suave`, `--tinta-fraca` e as variantes de texto `--verde-t`, `--azul-t`, `--laranja-t`, `--alerta-t`. As cores vivas (`--verde`, `--laranja`…) são só para ícones e fundos.
- Alvos de toque: pelo menos 44 × 44 px.
- Todo `dialog.folha` com `<h3>` e `id` ganha `aria-labelledby` automaticamente; avisos usam `role="status"`.
- Respeitar `prefers-reduced-motion` e a opção "Menos animações".
- Tema: automático, claro ou escuro (`data-tema` no `<html>`); texto: 3 tamanhos (`data-texto`).

## Personalização (tudo em `js/prefs.js`, guardado no aparelho)
Tema · tamanho do texto · cores suaves · menos animações · atalho da barra inferior · cartões do Hoje · "Hoje simples" · áreas ligadas/desligadas · clima · metas e limites.

## Escalabilidade
- Cada área (Estudos, Finanças, Remédios, Relatório) é um módulo carregado só quando aberta (`CAMINHOS` em `js/app.js`).
- Nova área = nova pasta em `js/areas/`, uma `<section data-view>` no `index.html`, uma linha em `TITULOS` e `CAMINHOS`.
- Dados sempre em `users/{uid}/...` com validação no `firestore.rules`.
