# ♟️ Xadrez Matemático

Um jogo de xadrez interativo desenvolvido em **React + TypeScript + Vite** onde cada movimento exige resolver uma conta matemática — **acertou, a peça se move; errou ou estourou o tempo, passa a vez!**

## ✨ Funcionalidades

- **Regras completas de Xadrez (`chess.js`)**: roque, *en passant*, promoção de peão, xeque, xeque-mate, afogamento, repetição tripla e regra dos 50 lances.
- **Mecânica de Passar a Vez**: errar a conta ou deixar o cronômetro zerar cancela o movimento e passa o turno ao adversário.
- **Regra de Xeque Fatal**: se você estiver em xeque e errar (ou estourar o tempo), seu Rei fica indefeso e o adversário vence imediatamente.
- **Dificuldade Proporcional à Peça + Nível Geral (`Fácil`, `Médio`, `Difícil`)**:
  - **Peão** (Nível 1) → operações diretas
  - **Cavalo / Bispo** (Nível 2) → operações intermediárias
  - **Torre / Rei** (Nível 3) → multiplicação, divisão exata e expressões
  - **Dama** (Nível 4) → expressões compostas, potências, raízes exatas e equações de 1º grau
- **Cronômetro por Desafio**: tempo base configurável (`15s`, `25s`, `40s`) com bônus de segundos para peças mais difíceis.
- **3 Modos de Jogo**:
  - **Salas Online 1vs1 (WebSocket em tempo real)** com código da sala e link de convite (`?sala=CODIGO`), sincronização em tempo real de lances, contas, erros/passar a vez e revanche com troca de cores — funciona em qualquer rede (4G, 5G e Wi-Fi) via `wss://`.
  - **Contra IA (Bot)** nos níveis `Iniciante`, `Intermediário` e `Forte` (minimax com poda alfa-beta — e o Bot também precisa acertar contas!).
  - **2 Jogadores (Local)** com opção de girar o tabuleiro automaticamente a cada turno.
- **Interface Moderna**: peças SVG estilo Staunton, suporte a clique e *drag & drop*, efeitos sonoros sintetizados via Web Audio, placar de acertos/erros e histórico completo da partida.

## 🚀 Como rodar localmente

Pré-requisito: [Node.js](https://nodejs.org/) 18+

```bash
npm install
npm run build
npm start
```

Abra `http://localhost:3001` no navegador (com front-end + salas online WebSocket funcionando juntos).

Para desenvolvimento com hot-reload:
```bash
npm run server   # terminal 1 (WebSocket em :3001)
npm run dev      # terminal 2 (Vite em :5173 com proxy /ws)
```

## ☁️ Deploy no Render (Web Service)

Crie um **Web Service** no Render apontando para este repositório:
- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start`

## 🧪 Testes e Build

```bash
npm test       # Executa os testes unitários (Vitest)
npm run build  # Verifica tipos (TypeScript) e gera o build de produção
```

## 🛠️ Tecnologias

- [React 19](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vite.dev/)
- [chess.js](https://github.com/jhlywa/chess.js)
- [Lucide Icons](https://lucide.dev/)
- [Vitest](https://vitest.dev/)
