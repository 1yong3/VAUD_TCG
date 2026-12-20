# Supabase · Vaudevilla TCG

## Estrutura

```
supabase/
└── migrations/
    ├── 0001_init.sql        tabelas vd_*, RLS, trigger de perfil
    ├── 0002_seed_cards.sql  catálogo de cartas (de vaudevilla.api/Data/cards.json)
    ├── 0003_rooms.sql       funções de sala: criar, entrar por código, sair, iniciar
    └── 0004_match_private.sql estado privado autoritativo (só service_role)
```

> As tabelas existentes `salas` e `salas_jogadores` **não são alteradas** por estas migrations.

## Como aplicar

Opção A — SQL Editor do painel Supabase:
1. Abra o projeto no painel → SQL Editor.
2. Rode o conteúdo de `0001_init.sql` e depois `0002_seed_cards.sql`.

Opção B — CLI (com o projeto linkado):
```bash
supabase db push
```

As migrations são idempotentes o suficiente para reexecução segura:
- `0001`: `create table if not exists`, `drop policy if exists` antes de cada policy.
- `0002`: `insert ... on conflict (id) do update`.

## Tabelas criadas

| Tabela | Função | RLS |
|---|---|---|
| `vd_profiles` | Perfil (nome, vitórias/derrotas) espelhando `auth.users` | leitura livre; edição só do próprio |
| `vd_cards` | Catálogo de cartas (`kind`: hero/public/sabotage, `data` jsonb) | leitura livre; escrita só service_role |
| `vd_decks` | Baralhos do usuário | só o dono |
| `vd_deck_cards` | Cartas de cada deck (`quantity` 1–2) | via dono do deck |
| `vd_matches` | Salas/partidas (`code`, `state` jsonb, `version`) | membros (ou sala de espera) leem; anfitrião cria |
| `vd_match_players` | Participantes (assento `a`/`b`) | membros leem; cada um entra com seu id |
| `vd_player_state` | Estado privado (mão) por jogador | **cada um vê apenas o seu** |
| `vd_moves` | Histórico de jogadas/auditoria | membros leem; escrita só função/edge |

## Variáveis de ambiente (app Expo)

```
EXPO_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sua-chave-publishable
```

A chave `service_role` **nunca** vai no app.

## O que já existe no app

- `src/lib/supabase.js` — cliente Supabase (sessão persistida em AsyncStorage)
- `src/services/supabase/auth.js` — cadastro, login, logout, perfil
- `src/services/supabase/cards.js` — carregar catálogo
- `src/services/supabase/decks.js` — listar/salvar/equipar/excluir decks

## Salas (Etapa 3)

`src/services/supabase/rooms.js`:
- `createRoom()` / `joinRoomByCode(code)` / `leaveRoom(id)` / `startMatch(id)` (RPCs atômicas)
- `subscribeRoom(id, handlers)` usa:
  - **Presence** para saber quem está online (detecta desconexão/reconexão automaticamente)
  - **Broadcast** para eventos da sala
  - **Postgres Changes** para o estado persistido de `vd_matches` e participantes

## Motor autoritativo (Etapa 4)

`functions/vd-engine/`:
- `engine.ts` — porte em TypeScript do núcleo do `GameEngineService` (C#): setup da partida, compras, jogar herói/público, bastidores, fases, seleção de sabotagem, escolha de performer, dado, resolução e fechamento do confronto, contrato, ciclo e fim de jogo.
- `index.ts` — Edge Function: valida JWT, confere assento, controle de versão otimista, persiste em `vd_match_private`, registra em `vd_moves` e devolve a visão do jogador (sem vazar a mão do adversário).
- `engine_test.ts` — testes do núcleo (rode com `deno test` ou `node --experimental-strip-types engine_test.ts`).

### Paridade dos efeitos (implementada)
rmAud · pickAud · swapAud (2 etapas) · copyAud (2 etapas) · deactivateAud · negate (anula a
próxima ou desfaz a última) · reroll (rerrollDice/acceptReroll) · swapTI/swapCI · drawAud ·
extraDraw · winApp · passivas do **Bingo** (a cada 2 públicos) e do **Mandrake** (d4=4 rouba
um público do vencedor). As escolhas passam por `pendingChoice` e são validadas no servidor
(só quem usou a sabotagem decide; índices inválidos são recusados).

## Pendente (próximas etapas)

- Migração das telas do app (Lobby/PreGame/Stage) para os serviços Supabase.
- Testes com dois dispositivos reais.


## Executar o motor online (Edge Function)

```bash
# 1) instalar a CLI do Supabase (uma vez)
npm i -g supabase

# 2) logar e linkar o projeto
supabase login
cd "/home/yong/Documentos/teste tcg/vaudevilla-main-app"
supabase link --project-ref jwhlfctssofsxamqidpe

# 3) aplicar as migrations (0005_initialize_match)
supabase db push

# 4) publicar a função do motor
supabase functions deploy vd-engine --no-verify-jwt=false
```

Configuração no painel:
- Realtime ligado para `salas` (Database → Replication).
- Nenhuma chave `service_role` no app: a Edge Function recebe `SUPABASE_SERVICE_ROLE_KEY` automaticamente no servidor.

Teste local do motor:
```bash
cd supabase/functions/vd-engine
node --experimental-strip-types engine_test.ts   # ou: deno test
```
