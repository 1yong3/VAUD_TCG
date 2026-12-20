# Vaudevilla TCG — Mecânicas do Jogo (v1.0)

> Documentação técnica completa baseada no protótipo `vaudevilla-tcg` (HTML/CSS/JS).
> Data: 2026-07-21

---

## 1. Estrutura de Estado do Jogo

### 1.1 Estado Global (`G`)

```ts
interface GameState {
  p: {
    a: PlayerState
    b: PlayerState
  }
  sabotageDeck: Card[]           // baralho compartilhado de sabotagens
  phase: Phase                // fase atual
  turn: 'a' | 'b'            // indicador de turno
  sel: { p: 'a'|'b', i: number } | null  // carta selecionada na mão
  perf: { a: Performer|null, b: Performer|null }  // heróis em confronto
  fx: { a: FXEffect[], b: FXEffect[] }  // efeitos ativos por jogador
  sabTarget: 'a' | 'b' | null  // quem deve jogar sabotagem agora
  gameOver: boolean
  _pendingSabotages: PendingSabotage[]  // fila de sabotagens para processar antes do dado
  _rerollPending: boolean
  _rerollFrom: 'a' | 'b' | null
  _rerollName: string | null
  _sabLog: SabLogEntry[]
  _swapAudLog: SwapAudLogEntry[]
  _pickAudLog: PickAudLogEntry[]
  _copyAudLog: CopyAudLogEntry[]
  _swapAudData: SwapAudData | null
  _copyAudData: CopyAudData | null
  _rmAudNext: (() => void) | null
  _pickAudNext: (() => void) | null
  _swapAudNext: (() => void) | null
  _copyAudNext: (() => void) | null
  _tar: { p: 'a'|'b', i: number } | null  // highlight para anexar público
}
```

### 1.2 Estado do Jogador

```ts
interface PlayerState {
  name: string
  deck: Card[]        // pilha de saque (heróis + público embaralhados)
  hand: Card[]        // cartas na mão
  discard: Card[]     // descartes
  stage: (Performer|null)[]  // 2 slots, cada um contém um herói (ou null)
  app: number         // aplausos
  boo: number         // vaias (5 = derrota)
  maxDraw: number     // contador de compras nesta fase (max 1)
  maxAud: number      // contador de anexos de público (max 2)
  maxEv: number       // contador de compras de sabotagem (max 1)
  sab: Card | null    // sabotagem selecionado para sabotagem
}
```

### 1.3 Herói em Palco (Performer)

```ts
interface Performer {
  // Dados originais da carta
  id: string
  name: string
  cls: string           // 'palhaco' | 'magico' | 'mimo' | 'mimico'
  clss: string          // 'Palhaço' | 'Mágico' | 'Mimo' | 'Mimico'
  f: number             // Fama base
  c: number             // Carisma base
  i: number             // Improviso base
  t: number             // Técnica base
  img?: string

  // Anexos
  aud: Audience[]       // cartas de público anexadas (max 5)

  // Stats computados (preenchidos durante confronto)
  _audF: number         // soma dos bônus de público para Fama
  _audC: number
  _audI: number
  _audT: number
  _fxF: number          // soma dos efeitos de sabotagens para Fama
  _fxC: number
  _fxI: number
  _fxT: number
  _fA: number           // total final (f + _audF + _fxF)
  _cA: number
  _iA: number
  _tA: number

  // Bônus especiais (resetam por ciclo)
  _bAudCount?: number   // contagem de público para Bingo
  _bFBonus?: number     // bônus de Fama do Bingo
}
```

### 1.4 Fases

```ts
type Phase =
  | 'init'       // inicializando
  | 'prep1_a'    // 1ª preparação — jogador A
  | 'prep1_b'    // 1ª preparação — jogador B
  | 'prep2_a'    // 2ª preparação — jogador A
  | 'prep2_b'    // 2ª preparação — jogador B
  | 'sabotage'   // sabotagem (ambos jogam sabotagens)
  | 'pick_a'     // escolha de performer — A
  | 'pick_b'     // escolha de performer — B
  | 'chain'      // confronto (overlay ativo)
  | 'over'       // fim de jogo
```

---

## 2. Fluxo de Jogo

### 2.1 Ciclo de Jogo

Cada **ciclo** (rodada) segue a sequência:

```
prep1_a → prep1_b → prep2_a → prep2_b → sabotage → pick_a → pick_b → chain → (fim do ciclo → novo ciclo ou game over)
```

### 2.2 Início da Partida

```ts
function start()
```
- Cada jogador recebe 5 cartas do próprio deck
- Cada jogador recebe 1 sabotagem do baralho compartilhado
- Jogador A compra 1 carta extra (devido ao auto-draw do prep1_a)
- `G.phase = 'prep1_a'`

### 2.3 Fases de Preparação (prep1 / prep2)

**Auto-Draw** no início de cada fase de preparação:
- `prep1_*`: compra 1 carta do próprio deck
- `prep2_*`: compra 1 carta do próprio deck + 1 sabotagem do baralho compartilhado

**Ações disponíveis** (via botões na UI):
| Ação | Descrição | Limite |
|---|---|---|
| **Comprar** | Compra 1 carta do deck para a mão | 1 por fase |
| **Herói** | Coloca herói da mão em slot vazio do palco | 2 slots max |
| **Público** | Anexa carta de público a um herói no palco | 2 por fase, 5 por herói |
| **Sabotagem** | Compra 1 sabotagem do baralho compartilhado | 1 por fase |
| **Passar** | Avança para a próxima fase | — |

**Regras de anexo de público:**
- Clique em carta de público na mão, depois clique no herói alvo
- Se o herói já tiver 5 públicos, modal de substituição é aberto
- Máximo 2 anexos por fase por jogador

### 2.4 Fase de Sabotagem

```ts
function chkSab(pid)
function applySab()
```
- Jogador A age primeiro (`sabTarget = 'a'`)
- Jogador clica em um sabotagem na mão para selecioná-lo como sabotagem
- O sabotagem é movido da mão para o descarte e armazenado em `G.p[pid].sab`
- Após ambos agirem (ou passarem) → `applySab()`:
  - Ambos os `sab` são movidos para `G._pendingSabotages[]` com `{ from, target }`
  - `G.sab` é limpo
  - Avança para `pick_a`

### 2.5 Escolha de Performer

```ts
function chkPick(pid)
function goChain()
```
- Jogador clica em um herói no palco para selecioná-lo como performer
- `G.perf[pid]` recebe o herói escolhido
- Se não houver heróis no palco, `G.perf[pid] = null`
- Após ambos escolherem → `goChain()` inicia o confronto

### 2.6 Fim de Ciclo

Após o confronto:
- Cada herói perde 1 público (o último da lista)
- Se `boo >= 5` → game over (jogador perde)
- Senão → `startNewCycle()`

```ts
function startNewCycle()
```
- Reseta `maxDraw / maxAud / maxEv` para 0
- Reseta bônus especiais (Bingo)
- Avança para `prep1_a`
- Jogador A compra 1 carta do deck

---

## 3. Tipos de Carta

### 3.1 Heróis

```ts
interface HeroCard {
  id: string
  name: string
  cls: string        // 'palhaco' | 'magico' | 'mimo' | 'mimico'
  clss: string       // 'Palhaço' | 'Mágico' | 'Mimo' | 'Mimico'
  f: number          // Fama (1-8)
  c: number          // Carisma (1-8)
  i: number          // Improviso (1-8)
  t: number          // Técnica (1-8)
  img?: string
}
```

**Habilidade Especial de Herói:**
- **Bingo (`hb1`)**: A cada 2 públicos anexados no mesmo ciclo, Bingo ganha +1 Fama permanente no ciclo. O contador (`_bAudCount`) reseta a cada novo ciclo.

### 3.2 Público

```ts
interface AudienceCard {
  id: string
  name: string
  b: {                // bônus (podem ser negativos)
    f: number         // -2 a +3
    c: number
    i: number
    t: number
  }
  img?: string
  _inactive?: boolean // marcado como inativo durante confronto (Desaparecimento)
}
```

### 3.3 Sabotagens

```ts
interface SabotageCard {
  id: string
  name: string
  desc: string
  fx: FxType           // tipo de efeito (ver seção 4)
  img?: string
}
```

---

## 4. Catálogo de Efeitos (`fx`)

### 4.1 Efeitos Diretos de Pontuação

| fx | Descrição | Detalhes |
|---|---|---|
| `boo` | Alvo +1 Vaia | Aplicado imediatamente ou via fila |
| `applause` | Alvo +1 Aplauso | Aplicado imediatamente ou via fila |

### 4.2 Efeitos de Manipulação de Público

| fx | Descrição | Detalhes |
|---|---|---|
| `rmAud` | Remove público | Modal: atacante escolhe qual público remover do performer alvo. Remoção **permanente** (vai para descarte). |
| `pickAud` | Inativa público | Modal: atacante escolhe qual público **inativar** no performer alvo. Carta fica no array com `_inactive=true`. Seus bônus não contam para os stats. **Temporário** — revertido ao fechar confronto. |
| `swapAud` | Troca público | Two-step modal: (1) escolhe um público seu, (2) escolhe um público do alvo. As cartas **trocam de lugar** entre os performers. **Temporário** — revertido ao fechar confronto. |
| `copyAud` | Troca atributos | Two-step modal: (1) escolhe um público do alvo, (2) escolhe um seu. Os objetos de bônus (`.b`) são **trocados** entre as duas cartas. **Temporário** — revertido ao fechar confronto. |
| `drawAud` | Compra público aleatório | Sorteia um público que ainda não está na mão/palco do alvo e adiciona à sua mão. |

### 4.3 Buffs/Debuffs de Atributo

Aplicados ao performer **durante o confronto** (acumulados em `_fxF/C/I/T`).

| fx | F | C | I | T |
|---|---|---|---|---|
| `buffAll` | +2 | +2 | +2 | +2 |
| `nerfAll` | -1 | -1 | -1 | -1 |
| `buffF` | +3 | — | — | — |
| `buffI` | — | — | +3 | — |
| `buffT` | — | — | — | +2 |
| `buffC` | — | +2 | — | — |
| `nerfC` | — | -2 | — | — |
| `nerfF` | -3 | — | — | — |
| `nerfF2` | -2 | — | — | — |
| `nerfI` | — | — | -3 | — |
| `nerfI2` | — | — | -2 | — |
| `nerfT` | — | — | — | -3 |
| `nerfFC` | -2 | -1 | — | — |

### 4.4 Efeitos Especiais

| fx | Descrição | Detalhes |
|---|---|---|
| `swapTI` | Troca Improviso ↔ Técnica | Após todos os sabotagens processados, `_iA` e `_tA` são trocados em **ambos** os performers. |
| `reroll` | Rerrola o dado | Define `G._rerollPending=true`. Durante o dado, em vez de resolver, mostra botões Aceitar/Rerrolar. Rerrolar re-anima o D4. |
| `extraDraw` | Compra extra | Decrementa `maxDraw` (-1), permitindo 1 compra adicional na próxima preparação. |
| `winApp` | Aplauso condicional | Marca efeito no alvo. Se o alvo vencer o confronto, recebe +1 Aplauso. |
| `negate` | Anula sabotagem | Se houver sabotagem pendente do oponente na fila, marca como `_negated=true`. Se já processado, chama `revertEffect()` para desfazê-lo. |

### 4.5 Target dos Efeitos

- Buffs (`buff*`): **`from`** (quem jogou o sabotagem recebe o buff)
- Nerfs/debuffs (`nerf*`, `nerfF2`, etc.): **`target`** (oponente)
- Demais efeitos: conforme a lógica específica

---

## 5. Pipeline de Processamento de Sabotagens

### 5.1 Visão Geral

```ts
function processPendingSabotages(callback, dom?)
```

Chamado de dentro de `showConfronto()`, quando `G._pendingSabotages` tem itens.

### 5.2 Fluxo

```
1. Copiar G._pendingSabotages para queue[] local, limpar G._pendingSabotages
2. Para cada sabotagem em queue (processNext):
   a. Mostrar modal de animação do sabotagem
   b. Se for efeito de stat (buff/nerf):
      - Atualizar _fxF/C/I/T do performer alvo
      - Recalcular _fA/C/I/A
      - Atualizar display do confronto
   c. Se for manipulação de audiência:
      - Adicionar à fila específica (rmAudQueue, pickAudQueue, swapAudQueue, copyAudQueue)
3. Após todos sabotagens processados → processar filas:
   a. rmAudQueue → modal de escolha → remove permanentemente
   b. pickAudQueue → modal de escolha → seta _inactive=true (temporário)
   c. swapAudQueue → two-step modal → troca cartas (temporário)
   d. copyAudQueue → two-step modal → troca .b (temporário)
4. Ao final → callback():
   a. Aplicar swapTI (trocar _iA e _tA se houver efeito)
   b. Iniciar animação do dado
```

### 5.3 Reversão (Grande Ilusão / `negate`)

```ts
function revertEffect(ef: AppliedEffect)
```

Desfaz um efeito já aplicado:
- `boo` / `applause`: decrementa contador
- `extraDraw`: incrementa `maxDraw`
- `drawAud`: remove carta da mão, coloca no descarte
- `winApp`: remove da lista `G.fx[target]`
- `fx` (buff/nerf): subtrai valores de `_fxF/C/I/T`, recalcula stats, atualiza display
- `reroll`: limpa flags
- `rmAud`: remove da fila (se não processado) ou log de impossibilidade
- `pickAud`: remove da fila, ou restaura `_inactive=false` via `G._pickAudLog`
- `swapAud`: restaura troca via `G._swapAudLog`
- `copyAud`: restaura troca de atributos via `G._copyAudLog`

---

## 6. Mecânica de Confronto

### 6.1 Início

```ts
function goChain()
```

1. Se **nenhum** performer: confronto cancelado, novo ciclo
2. Se **apenas um** performer (WO): o presente vence (+1 aplauso), ausente perde (+1 vaia), novo ciclo
3. Se **ambos** os performers → confronto direto

### 6.2 Confronto Direto

```ts
function showConfronto()
```

1. **Cálculo de Stats Base:**
   ```
   h._audF = sum(audience.b.f for each audience)
   h._audC = sum(audience.b.c)
   h._audI = sum(audience.b.i)
   h._audT = sum(audience.b.t)
   h._fxF = h._fxC = h._fxI = h._fxT = 0
   h._fA  = h.f + h._audF + h._fxF
   h._cA  = h.c + h._audC + h._fxC
   h._iA  = h.i + h._audI + h._fxI
   h._tA  = h.t + h._audT + h._fxT
   ```
2. **Processar Sabotagens** (se houver pendentes) → `processPendingSabotages()`
3. **Dado** (D4):
   - 120ms intervalos por ~1.8s
   - Mapeamento: 1=Fama, 2=Carisma, 3=Improviso, 4=Técnica
4. **Resolução**:
   - Se `_rerollPending`: mostrar Aceitar (resolve) e Rerrolar (re-anima dado). Apenas 1 reroll.
5. **Comparação** (`finishConfronto`):
   - Compara `perf.a[attr.k]` vs `perf.b[attr.k]`
   - Maior vence: vencedor +1 aplauso, perdedor +1 vaia
   - Empate: ambos +1 vaia
6. **Pós-Confronto**:
   - Cada performer perde 1 público (o último)
   - **Mandrake (`hm1`)**: se venceu com Técnica (d4=4), rouba 1 público do perdedor
   - Reverte todas as trocas temporárias (`_swapAudLog`, `_pickAudLog`, `_copyAudLog`)
   - Limpa `G.fx`, `G.perf`, `G._sabLog`, `G._rerollPending`
7. **Fim de Jogo** ou **Novo Ciclo**

### 6.3 Cálculo de Atributo Vencedor

```
Resultado do D4:
  1 → h._fA (Fama)
  2 → h._cA (Carisma)
  3 → h._iA (Improviso)
  4 → h._tA (Técnica)

Se swapTI ativo:
  h._iA e h._tA são trocados (ambos os jogadores)
```

---

## 7. Condições de Vitória

| Condição | Resultado |
|---|---|
| `p.boo >= 5` | Jogador perde imediatamente. Oponente vence. |
| Nenhum atinge 5 boos | Jogo continua indefinidamente em ciclos. |

**Função de fim de jogo:**
```ts
function endG(w: 'a' | 'b' | null)
```
- Se `w` for fornecido: esse jogador vence
- Se `w` for null: compara `p.app - p.boo` de cada jogador, maior diferença vence

---

## 8. Sistema de Decks

### 8.1 Construção de Deck

- Máximo **5 heróis** por deck
- Máximo **10 sabotagens** por deck
- Máximo **30 cartas** totais por deck
- Sabotagens são armazenados separadamente e formam o **baralho compartilhado**

### 8.2 Resolução de Deck

```ts
function resolveDeck(deckDef: string[], name: string)
```

- Mapeia IDs para dados das cartas
- Adiciona `type: 'hero' | 'audience' | 'sabotage'`
- Heróis recebem array `aud: []` vazio
- Retorna `{ name, deck: [...herois+publico embaralhados], sabotages: [...] }`

### 8.3 Decks Pré-Montados

| Deck | Pref. Heróis | Pref. Sabotagens | Tema |
|---|---|---|---|
| Bingo | `hb1`-`hb6` | `ab1`-`ab10` | Palhaços |
| Mandrake | `hm1`-`hm6` | `am1`-`am10` | Mágicos |
| Grogg | `hg1`-`hg6` | `ag1`-`ag10` | Mímicos |
| Pedro | `hp1`-`hp6` | `ap1`-`ap10` | Mímicos |

### 8.4 Deck Padrão (fallback)

- 5 heróis aleatórios
- 10 público aleatórios
- 0 sabotagens (nenhum)

### 8.5 Deck Automático (coop)

- 5 heróis aleatórios
- 10 sabotagens aleatórios
- Restante de público até 30

---

## 9. Lista Completa de Cartas

### 9.1 Heróis

| ID | Nome | Classe | F | C | I | T |
|---|---|---|---|---|---|---|
| h1 | Risonho | Palhaço | 4 | 5 | 6 | 2 |
| h2 | Chamativo | Palhaço | 6 | 4 | 2 | 3 |
| h3 | Dramático | Palhaço | 2 | 6 | 3 | 4 |
| h4 | Grosseiro | Palhaço | 3 | 1 | 5 | 5 |
| h5 | Atrapalhado | Palhaço | 5 | 2 | 4 | 5 |
| h6 | Romântico | Palhaço | 3 | 4 | 5 | 6 |
| h7 | Sombrio | Mágico | 5 | 2 | 6 | 3 |
| h8 | Misterioso | Mágico | 6 | 3 | 5 | 2 |
| h9 | Ilusionista | Mágico | 3 | 5 | 2 | 6 |
| h10 | Rabugento | Mágico | 2 | 6 | 4 | 5 |

#### Decks Temáticos

| ID | Nome | Classe | F | C | I | T |
|---|---|---|---|---|---|---|
| hb1 | Bingo | Palhaço | 3 | 4 | 6 | 2 |
| hb2 | Joca | Palhaço | 5 | 2 | 3 | 4 |
| hb3 | Bolota | Palhaço | 4 | 5 | 2 | 3 |
| hb4 | Dado | Palhaço | 2 | 3 | 5 | 5 |
| hb5 | Carequinha | Palhaço | 1 | 6 | 4 | 3 |
| hb6 | Espalhafatoso | Palhaço | 6 | 1 | 3 | 4 |
| hm1 | Mandrake | Mágico | 6 | 5 | 2 | 7 |
| hm2 | Merlin | Mágico | 5 | 4 | 3 | 6 |
| hm3 | Zazá | Mágico | 4 | 6 | 2 | 5 |
| hm4 | Mystic | Mágico | 7 | 3 | 5 | 4 |
| hm5 | Shadow | Mágico | 5 | 2 | 4 | 6 |
| hm6 | Dama de Diamantes | Mágico | 5 | 3 | 2 | 4 |
| hg1 | Grogg | Mimo | 3 | 5 | 6 | 2 |
| hg2 | Mímico Triste | Mimo | 2 | 4 | 5 | 3 |
| hg3 | Mímica Ágil | Mimo | 4 | 3 | 6 | 5 |
| hg4 | Mímico Invisível | Mimo | 1 | 2 | 7 | 4 |
| hg5 | Mímica Silenciosa | Mimo | 3 | 5 | 4 | 2 |
| hg6 | Pálhaço Mimico | Mimo | 5 | 1 | 3 | 4 |
| hp1 | Pedro | Mimo | 3 | 4 | 5 | 2 |
| hp2 | Pedrinho | Mimo | 4 | 3 | 2 | 5 |
| hp3 | Pedrona | Mimo | 5 | 4 | 3 | 2 |
| hp4 | Pedra | Mimo | 2 | 5 | 4 | 3 |
| hp5 | Pedroca | Mimo | 4 | 2 | 3 | 5 |
| hp6 | Pedrolo | Mimo | 3 | 5 | 2 | 4 |

### 9.2 Sabotagens — Catálogo Completo

#### Sabotagens Globais

| ID | Nome | Descrição | fx |
|---|---|---|---|
| e1 | Vaias | Oponente +1 Vaia | `boo` |
| e2 | Aplausos | +1 Aplauso | `applause` |
| e3 | Torta na Cara | Herói adversário -2 Carisma | `nerfC` |
| e4 | Sapato Solado | Herói adversário -3 Técnica | `nerfT` |
| e5 | Escorregão | Herói adversário -3 Improviso | `nerfI` |
| e6 | Nevoeiro | Herói adversário -3 Fama | `nerfF` |
| e7 | Caco de Vidro | Herói adversário -2 Fama e -1 Carisma | `nerfFC` |
| e8 | Gás Tonteante | Todos atributos -1 | `nerfAll` |
| e9 | Gran Finale | Se vencer +1 Aplauso | `winApp` |
| e10 | Grande Ilusão | Anule o sabotagem adversário | `negate` |

#### Decks Temáticos — Sabotagens

| ID | Nome | Descrição | fx |
|---|---|---|---|
| eb1 | Palhaçada | Adversário perde 2 Carisma | `nerfC` |
| eb2 | Confete Infinito | Compre uma carta a mais na sua próxima vez | `extraDraw` |
| eb3 | Nariz Vermelho | Herói adversário -3 de Fama | `nerfF` |
| eb4 | Mímica | Se o adversário jogar um sabotagem, o efeito é anulado | `negate` |
| eb5 | Roda Gigante | +2 em todos os atributos | `buffAll` |
| eb6 | Malabares | +3 Improviso | `buffI` |
| eb7 | Show Improvisado | Role novamente o atributo do confronto | `reroll` |
| eb8 | União | Adversário +1 Vaia | `boo` |
| eb9 | Bola Murcha | Adversário perde 1 Técnica | `nerfT` |
| eb10 | Trapézio | +2 Carisma | `buffC` |
| eb11 | Puxada Estratégica | Compre 1 carta extra na próxima preparação | `extraDraw` |
| em1 | Hipnose | Herói adversário -2 Carisma | `nerfC` |
| em2 | Espelhos Místicos | Troque atributos entre dois públicos neste confronto | `copyAud` |
| em3 | Cortina de Fumaça | Adversário perde 2 Improviso | `nerfI2` |
| em4 | Caixa Misteriosa | Compre uma carta a mais na sua próxima fase de preparação | `extraDraw` |
| em5 | Desaparecimento | Inative um Público do herói adversário neste confronto | `pickAud` |
| em6 | Mãos Invisíveis | Troque um Público entre dois heróis (temporário) | `swapAud` |
| em7 | Manipular Destino | Escolha novamente o atributo do confronto | `reroll` |
| em8 | Ilusionismo | +2 Técnica | `buffT` |
| em9 | Contrato Exclusivo | Herói adversário -2 Fama e -1 Carisma | `nerfFC` |
| em10 | Mágica | +2 em todos os atributos | `buffAll` |
| eg1 | Gargalhada | Adversário +1 Vaia | `boo` |
| eg2 | Piada Sem Graça | O herói adversário perde 2 Fama | `nerfF2` |
| eg3 | Sapatos Barulhentos | Herói adversário -2 Carisma | `nerfC` |
| eg4 | Cara de Tacho | +3 Improviso | `buffI` |
| eg5 | Trapalhada | Adversário perde 1 de todos os atributos | `nerfAll` |
| eg6 | Piada Interna | Anule o sabotagem adversário | `negate` |
| eg7 | Careta | +3 Fama | `buffF` |
| eg8 | Confusão Generalizada | Escolha novamente o atributo do confronto | `reroll` |
| eg9 | Golpe Baixo | O herói adversário perde 3 Improviso | `nerfI` |
| eg10 | Técnica Secreta | Herói adversário -3 Técnica | `nerfT` |
| ep1 | Abraço | +1 Aplauso | `applause` |
| ep2 | Amizade Verdadeira | Recupere um Público descartado | `drawAud` |
| ep3 | Fofoca | Adversário +1 Vaia | `boo` |
| ep4 | Risada Contagiante | +2 Carisma | `buffC` |
| ep5 | Dança | Herói adversário -2 Improviso | `nerfI2` |
| ep6 | Drama | Adversário perde 1 de todos os atributos | `nerfAll` |
| ep7 | História Triste | Adversário perde 3 Fama | `nerfF` |
| ep8 | Abraço de Urso | +2 em todos os atributos | `buffAll` |
| ep9 | História Comovente | +2 Carisma e compre um Público | `buffC` + `drawAud` (apenas buffC no código atual) |
| ep10 | Amigo Imaginário | Troque um Público entre dois heróis (temporário) | `swapAud` |

### 9.3 Público — Catálogo

*(IDs e bônus completos no arquivo `cards.js`, array `AUDIENCES`)*

Cada carta de público fornece bônus de -2 a +3 em um ou mais atributos. Exemplos:

| ID | Nome | F | C | I | T |
|---|---|---|---|---|---|
| a1 | Fãs Entusiasmados | 2 | 0 | 0 | 0 |
| a2 | Crítico de Arte | 0 | 0 | 0 | 3 |
| a3 | Crianças | 0 | 1 | 2 | 0 |
| a4 | Velhinhas | 1 | 2 | 0 | 0 |
| a5 | Turistas | 0 | 0 | 1 | 1 |
| a6 | Casal Romântico | 0 | 2 | 0 | 1 |
| a7 | Grupo de Teatro | 0 | 0 | 2 | 1 |
| a8 | Bêbados | 1 | -1 | 2 | -1 |
| a9 | Policiais | 0 | -2 | 0 | 3 |
| a10 | Mendigos | -1 | 0 | 1 | 0 |

*(Demais cards nos decks temáticos com IDs ab*, am*, ag*, ap*)*

---

## 10. Comportamento da IA

### 10.1 Visão Geral

- Executa em `setInterval(aiPoll, 700)`
- Respeita `_aiPaused` (toggle via botão de pausa)
- Auto-clica primeiro botão em modais de `pickAud` / `swapAud`

### 10.2 Dispatcher

```ts
function aiPoll()
```

| Fase | Ação |
|---|---|
| `prep*` | `aiPrep(pid)` |
| `sabotage` | `aiSab(sabTarget)` |
| `pick_*` | `aiPick(pid)` |
| `chain` | Clica Aceitar (se visível) ou Fechar (após 120s de safety) |

### 10.3 Preparação (`aiPrep`)

Prioridade:
1. Slot vazio + herói na mão → jogar herói
2. `maxAud < 2` + público na mão → anexar ao herói com menos público
3. `maxEv < 1` + sabotagem disponível + fase prep1 → comprar sabotagem
4. Senão → Passar

### 10.4 Sabotagem (`aiSab`)

- Se houver sabotagem na mão → jogar o primeiro
- Senão → passar

### 10.5 Escolha (`aiPick`)

- Herói aleatório do palco (se houver)
- Se não houver herói → `G.perf[pid] = null`

---

## 11. Estrutura da UI

### 11.1 Layout

```
┌─────────────────────────────────────────────────┬──────────────┐
│ TOPBAR (título, fase, turno)                    │              │
├─────────────────────────────────────────────────┤  LOG         │
│ JOGADOR B                                       │  (painel     │
│  - Mão (heróis + público)                       │   direito,   │
│  - Mão de sabotagens                               │   toggle 📜) │
│  - Palco (2 slots de herói)                     │              │
├─────────────────────────────────────────────────┤              │
│ HEADER B (nome, aplausos, vaias, contagem mão)  │              │
├─────────────────────────────────────────────────┤              │
│ CENTRO                                          │              │
│  - Arena (performer A vs performer B)           │              │
│  - Baralho de sabotagens                           │              │
│  - Bastidores (descarte)                        │              │
│  - Botão Passar                                 │              │
├─────────────────────────────────────────────────┤              │
│ HEADER A                                        │              │
├─────────────────────────────────────────────────┤              │
│ JOGADOR A                                       │              │
│  - Mão (heróis + público)                       │              │
│  - Mão de sabotagens                               │              │
│  - Palco (2 slots de herói)                     │              │
├─────────────────────────────────────────────────┤              │
│ BARRA DE AÇÕES                                  │              │
│ [Comprar] [Herói] [Público] [Sabotagem] [📜 Log]  │              │
└─────────────────────────────────────────────────┴──────────────┘
```

### 11.2 Modais

| Modal | ID | Uso |
|---|---|---|
| Genérico | `#modal` | Escolha de público, construção de deck |
| Notificação | `#notify` | Auto-esconde 1.5-3s |
| Confronto | `#confronto` | Overlay fullscreen com dado, stats, resultado |
| Sabotagem | `#evModal` | Animação de sabotagem durante sabotagem |
| Sabotagem | `#sabModal` | (não usado — substituído por evModal) |

### 11.3 Temas

- **Dark**: cores escuras (`#080404`, `#1e1410`), dourado (`#ffd700`), sombras gold
- **Light**: toggle via `body.light-theme`, persistido em localStorage

---

## 12. Regras de Implementação para o Backend (.NET)

### 12.1 Models

```csharp
// Card base (TPH)
abstract class Card {
  public string Id { get; set; }
  public string Name { get; set; }
  public CardType Type { get; set; } // Hero, Audience, Sabotage
}

class HeroCard : Card {
  public string Class { get; set; }  // palhaco, magico, mimo, mimico
  public int F { get; set; }
  public int C { get; set; }
  public int I { get; set; }
  public int T { get; set; }
  public string Image { get; set; }
}

class AudienceCard : Card {
  public int BonusF { get; set; }
  public int BonusC { get; set; }
  public int BonusI { get; set; }
  public int BonusT { get; set; }
}

class SabotageCard : Card {
  public string Fx { get; set; }  // tipo de efeito
  public string Description { get; set; }
}
```

### 12.2 Game Engine (SignalR Hub)

O `GameHub.cs` já existe com SignalR. O `GameEngineService.cs` deve implementar:

- Gerenciamento de estado (`GameState` record/serializable)
- Máquina de fases (transições)
- Processamento de sabotagens (pipeline)
- Lógica de confronto (dado, comparação, reroll)
- Timer de fases
- Persistência de partida no banco (opcional)

### 12.3 SignalR Métodos do Hub

| Método Cliente → Servidor | Descrição |
|---|---|
| `DrawCard` | Comprar carta do deck |
| `PlayHero(stageIndex, cardId)` | Jogar herói no palco |
| `AttachAudience(heroIndex, cardId)` | Anexar público a herói |
| `DrawSabotage` | Comprar sabotagem |
| `PlaySabotage(cardId)` | Jogar sabotagem |
| `PickPerformer(heroIndex)` | Escolher performer |
| `PassTurn` | Passar fase |
| `AcceptReroll` | Aceitar resultado do dado |
| `RerollDice` | Rerrolar dado |
| `CloseConfronto` | Fechar confronto |

| Método Servidor → Cliente | Descrição |
|---|---|
| `StateUpdate(GameState)` | Estado completo do jogo |
| `ShowModal(ModalData)` | Exibir modal de escolha |
| `HideModal` | Fechar modal |
| `ConfrontoResult(ResultData)` | Resultado do confronto |
| `GameOver(WinnerData)` | Fim de jogo |

---

## 13. Observações e Edge Cases

### 13.1 Persistência de Efeitos Temporários

- `swapAud`, `copyAud`, `pickAud` afetam apenas o confronto atual
- **Todas as alterações são revertidas** ao clicar "Fechar" no confronto
- `rmAud` é **permanente** (carta vai para o descarte)

### 13.2 Ordem de Processamento

A ordem importa para `negate` (Grande Ilusão):
1. Sabotagens são processados na ordem em que foram jogados
2. `negate` busca na fila de pendentes primeiro
3. Se não encontrar, reverte o último efeito aplicado do oponente

### 13.3 Herói Sem Público

- Se o performer não tiver público, `_aud*` será 0
- Ainda pode vencer com stats base + sabotage effects

### 13.4 Deck Vazio

- Se o deck acabar, o jogador não pode mais comprar cartas
- O jogo continua com as cartas restantes na mão

### 13.5 Mão Cheia

- Não há limite explícito de mão no protótipo
- O limite prático é a quantidade de cartas disponíveis

---

*Documento gerado a partir do protótipo `vaudevilla-tcg` (HTML/CSS/JS) para referência na implementação do `vaudevilla-main-app`.*
