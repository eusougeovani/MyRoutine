# Bibliotecas de terceiros (hospedadas aqui para funcionar offline e sem CDN)

Carregadas **somente** quando a pessoa importa ou exporta um pacote do Anki.

| Arquivo | Biblioteca | Versão | Licença |
|---|---|---|---|
| `jszip.min.js` | [JSZip](https://stuk.github.io/jszip/) — ler/gerar arquivos ZIP (.apkg/.colpkg) | 3.10.1 | MIT (ou GPL-3.0-or-later) |
| `sql-wasm.js`, `sql-wasm.wasm` | [sql.js](https://github.com/sql-js/sql.js) — SQLite compilado para WebAssembly | 1.10.3 | MIT |
| `fzstd.js` | [fzstd](https://github.com/101arrowz/fzstd) — descompressão Zstandard (pacotes novos do Anki, `collection.anki21b`) | 0.1.1 | MIT |

Para atualizar uma biblioteca, troque o arquivo e **aumente `CACHE_VERSION`** em `firebase-messaging-sw.js`
(os arquivos desta pasta ficam guardados no cache do aparelho depois do primeiro uso).
