# Bataille de Verbes

Jogo educacional em React para praticar francês (conjugação verbal, gramática e vocabulário), com modo multiplayer/equipes, sorteio de cartas com efeitos, ranking da turma, painel do moderador, exportação de PDF puro e **Modo Dicionário** baseado em JSONs categorizados.

## O que tem no projeto

- **Modo Normal (`App.jsx`)**
  - Até 10 jogadores com avatares aleatórios (evitando repetição inicial) e escolha manual.
  - Filtros por nível CEFR (`A0`–`B1`), categorias (seleção múltipla), grupo verbal (`1º`, `2º`, `3º grupo`) e filtros especiais (pronominais, casinha / *être*, negativas).
  - Resposta por múltipla escolha (`10 pts`) ou digitação (`20 pts`), com dica de letra e temporizador opcional.
  - Mecânica de cartas após acerto/contestação, controle de áudio (música de fundo pausada durante áudios de carta e interrompida ao avançar) e painel do moderador com backup JSON.
- **Modo Dicionário (`DictionaryMode.jsx`)**
  - Submodos **Quiz Clássico** (`FR → PT` e `PT → FR`) e **Intruso**.
  - Filtros por CEFR, classes gramaticais (`noun`, `verb`, `adj`, `adv`, `prep`, `pron`, `conj`, `det`), categorias temáticas e bloqueio de tags sensíveis (`adulto`, `ofensivo`).
  - Dica contextual com redução de pontos.
- **Comunidade e Relatórios (`CommunityModals.jsx`)**
  - Ranking e termômetro de dificuldades integrados via Cloudflare Workers.
  - Exportação de PDF puro no fim do round (sem biblioteca externa), com ranking, **Correta** entre **Pergunta** e **Status**, **CEFR**, contexto e **Resp. dada** abaixo quando não há acerto.

## Observação sobre o repositório

Este repositório não contém todos os arquivos de dados/áudio completos versionados (como os JSONs lexicais brutos ou áudios locais). Para rodar localmente, garanta a presença de `public/dictionary/*.json`, `public/sounds/*.mp3` e a URL do Worker configurada em `API_URL`.

## Como rodar

npm install
npm run dev

## Créditos

- Desenvolvido por **Myqueias Costa**, com apoio de **Gemini** e **Claude**.
- Dados lexicais enriquecidos por **kaikki.org**.
- Supervisão e aulas de francês: **Profª Bianca** (`@francescombiancacortez`).
- Infraestrutura: **Cloudflare Workers**.
