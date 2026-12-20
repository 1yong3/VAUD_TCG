# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

# Vaudevilla TCG - Contexto do Projeto e Implementação

Este documento provê o contexto geral de negócio (regras do jogo) e o status atualizado da arquitetura do projeto. Use estas informações como base de conhecimento antes de propor alterações sistêmicas ou estruturais no código.

## 1. Stack Tecnológico Atual
- **Frontend (Mobile):** React Native com Expo, utilizando `@react-navigation/native` (Stack Navigator) para transições de telas. A interface utiliza um **Tema Premium Circo/Teatro** (Cores: Dark `#1a1025`, `#2d1b42`; Highlights `#ff2a5f` Rosa, `#f39c12` Dourado, `#2ecc71` Verde, `#e74c3c` Vermelho).
- **Backend (API):** .NET Minimal API utilizando Entity Framework Core com PostgreSQL. O banco de dados gerencia Autenticação, Estatísticas de Jogadores e Cartas. A API utiliza **SignalR** (`GameHub.cs`) para atualizações em tempo real do jogo.
- **Infraestrutura:** Banco PostgreSQL rodando no Docker via `docker-compose.yml`.

## 2. Regras e Mecânicas do Jogo

**Objetivo:** Jogo de cartas focado em artistas de palco. Vence quem tiver maior saldo de Tokens de Aplauso e menor de Vaia. O jogo acaba se o deck esvaziar ou todos os Heróis de um jogador forem descartados.

**O Palco (Campo de Jogo):**
- Máximo de **2 Heróis** por jogador simultaneamente.
- Máximo de **5 Cartas de Público** anexadas por Herói.
- **4 Atributos Base:** Fama, Carisma, Improviso e **Técnica** (escala geralmente de 1 a 10).

**Decks:**
- **Deck Principal:** 25 cartas (Heróis e Público).
- **Deck Compartilhado de Sabotagens:** 10 cartas totais embaralhadas no centro da mesa (Cada jogador submete **exatamente 5 cartas** na fase de Preparação pré-jogo).

**Fluxo de Fases do Turno (Conforme GameEngineService.cs):**
1. **Fase de Preparação 1:** Jogadores puxam cartas, baixam Heróis e Públicos. Aguardam o oponente clicar em "Pronto".
2. **Fase de Preparação 2:** Mesma lógica da Fase 1, dando a chance final de reforçar o palco.
3. **Sabotagem:** Ambos os jogadores escolhem secretamente 1 Carta de Sabotagem para entregar ao oponente e forçar sua ativação.
4. **Performance (Chain):** O confronto! Habilidades e Públicos podem ser ativados em cadeia. Na UI, jogadores escolhem dinamicamente entre `Ativar` ou `Passar`.
5. **Resolução:** Rola-se o dado (d6), comparam-se os atributos totais, o vencedor leva Tokens de Aplauso, o perdedor perde 2 públicos e ganha Tokens de Vaia. Empates rendem Vaias a ambos. A rodada recomeça.

## 3. Status Atual de Implementação (MVP)

### ✅ Concluído
- **APIs de Autenticação:** Endpoints criados (`/auth/login` e `/auth/register`) no `Program.cs`. Entidade `User` inclui `Wins` e `Losses`.
- **Motor de Regras:** `GameEngineService.cs` implementa a Máquina de Estados (Enum `GamePhase`), fluxo em passos com ações unificadas e suporte a "Passar a Vez" e "Desistir" (`SURRENDER`).
- **Telas de Abertura:** `LoginScreen`, `RegisterScreen`, `HomeScreen` (com Histórico e painel de Vitórias/Derrotas).
- **Lobby e Pré-Jogo:** `LobbyScreen` estilizada. `PreGameScreen` exige obrigatoriamente a seleção de **5 Cartas de Sabotagem** mockadas na UI antes do jogador se declarar pronto.
- **O Palco de Batalha (Stage):** A tela `StageScreen` suporta o cabeçalho dinâmico informando a `GamePhase` atual, botões contextuais (Ativar/Passar, Confirmar Sabotagem, Pronto) e botão fixo de Desistir.
- **Relatório Pós-Jogo:** `ReportScreen` exibe se foi Vitória/Derrota e sumariza os Tokens.
- **Infraestrutura:** Banco criado, migrations de Auth e Stats aplicadas e API rodando conteinerizada.
- **Integração Real (Backlog Finalizado):** Telas de Auth utilizam `fetch` conectadas ao banco, o motor do `.NET` desserializa atributos e anexos das Cartas usando `System.Text.Json`, interface Mobile apresenta Timers regressivos anti-AFK (20s e 10s) baseados na Fase, e modal para vincular o Público a um Herói alvo específico no palco.
- **Integração de Regras (Sincronização 2.0):** Implementação da Compra de Cartas de Sabotagens (probabilidade no sorteio de deck), trava de Desistência para o emissor (W.O. resolvido), intercepção de UI para Rolagem de Dado (`PERFORMANCE_RESULT`) e sincronia do backend para notificar a UI e renderizar o Palco da Inteligência Artificial em tempo real via SignalR.
