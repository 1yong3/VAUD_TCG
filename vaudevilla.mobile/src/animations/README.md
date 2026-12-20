# 🎬 ANIMAÇÕES

Território isolado para animações e efeitos visuais **por cima** do jogo.
Nada aqui altera regras, estado, fases, modais ou toques: a camada é 100% passiva.

```
src/animations/
├── animationBus.js      # barramento (emitir / escutar)
├── events.js            # ANIM_EVENTS, ANIM_LAYERS, PHASE_LABELS
├── registry.js          # registro central (evento → efeito)
├── AnimationLayer.js    # overlay passivo renderizado no StageScreen
├── useAnimationDone.js  # hook que garante a limpeza do efeito
├── effects/
│   ├── index.js         # onde os efeitos são registrados
│   ├── FloatingText.js  # exemplo: texto flutuante
│   └── ScreenFlash.js   # exemplo: clarão de tela
└── index.js             # ponto de entrada público
```

## Como funciona

1. O jogo publica um evento: `emitAnimation(ANIM_EVENTS.DICE_RESULT, { value: 4 })`.
2. O `animationBus` entrega o evento para a `AnimationLayer`.
3. A camada procura no `registry` os efeitos registrados para aquele evento.
4. Cada efeito é renderizado em um `View` absoluto com `pointerEvents="none"`.
5. Ao terminar, o efeito chama `onDone()` e é removido da camada.

A camada fica **entre o tabuleiro e os modais**. Modais nativos (`<Modal>`) sempre
aparecem acima dela. Toques nunca são interceptados.

## Como adicionar uma animação

### 1. Crie o componente

`src/animations/effects/MinhaAnimacao.js`

```jsx
import React, { useEffect, useRef } from 'react';
import { Animated } from 'react-native';
import { useAnimationDone } from '../useAnimationDone';

const MinhaAnimacao = ({ payload = {}, duration = 1200, onDone }) => {
  const opacity = useRef(new Animated.Value(0)).current;

  // Garante a limpeza mesmo se a animação falhar.
  useAnimationDone(onDone, duration);

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: 1,
      duration,
      useNativeDriver: true,
    }).start();
  }, [duration, opacity]);

  return (
    <Animated.View
      pointerEvents="none"
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', opacity }}
    >
      {/* seu desenho aqui */}
    </Animated.View>
  );
};

export default MinhaAnimacao;
```

**Contrato do componente:** recebe `{ payload, duration, onDone }`.
- `payload` → dados enviados no `emitAnimation`.
- `duration` → duração definida no registro.
- `onDone` → **chame sempre** quando terminar (ou use `useAnimationDone`).
- Use `pointerEvents="none"` em tudo que for decorativo.

### 2. Registre o efeito

Em `src/animations/effects/index.js`:

```js
import MinhaAnimacao from './MinhaAnimacao';
import { registerAnimation } from '../registry';
import { ANIM_EVENTS, ANIM_LAYERS } from '../events';

registerAnimation({
  id: 'minha-animacao',            // único dentro do evento
  event: ANIM_EVENTS.DICE_RESULT,  // evento que dispara
  layer: ANIM_LAYERS.OVER_BOARD,   // opcional (padrão OVER_BOARD)
  duration: 1200,                  // opcional (padrão 1600)
  Component: MinhaAnimacao,
  // opcional: transforma o payload do evento no payload do efeito
  mapPayload: ({ value }) => ({ value, text: `Saiu ${value}!` }),
});
```

### 3. Publique o evento

De qualquer ponto do jogo (ex.: `StageScreen.js`):

```js
import { emitAnimation, ANIM_EVENTS } from '../animations';

emitAnimation(ANIM_EVENTS.DICE_RESULT, { value: 4, winner: 'a' });
```

Eventos já publicados pelo `StageScreen` (modo local/Teste/Computador):

| Evento | Quando | Payload |
|---|---|---|
| `PHASE_CHANGE` | troca de fase | `{ phase, label }` |
| `CONFRONTO_OPENED` | confronto abriu | `{ a, b }` (nomes) |
| `SABOTAGE_APPLIED` | efeitos de sabotagem aplicados | `{ messages }` |
| `DICE_RESULT` | resultado do dado | `{ value, winner }` |

Os demais eventos (`DICE_ROLLED`, `CARD_DRAWN`, `CARD_DESTROYED`,
`AUDIENCE_ATTACHED`, `CUSTOM`) já existem no catálogo e podem ser publicados
quando você quiser criar os efeitos correspondentes.

## Combate cinematográfico (tela nova)

No fluxo local (LOCAL/TESTE/COMPUTADOR) o confronto inteiro acontece em
`CombatArena`, **no lugar** do modal antigo. O modal antigo continua existindo
apenas para o multiplayer.

```
src/animations/combat/
├── CombatArena.js     # tela do confronto: intro + dado + botões + resultado
├── CombatPanel.js     # retrato grande + atributos + públicos + sabotagem
└── ConfettiBurst.js   # pequena explosão de confete
```

### Layout

Tudo centralizado na tela: **os dois painéis lado a lado**, o **dado no corredor
do meio** e os **botões de ação numa faixa embaixo dos painéis** (não existe
mais painel/botão fixo no canto direito, em nenhuma largura de tela).

### Sequência

1. `COMBATE` aparece no centro.
2. O painel do jogador A entra rápido (retrato, símbolo da classe, atributos,
   públicos e sabotagem).
3. O painel do jogador B entra da mesma forma e o **dado** aparece no meio dos
   dois, balançando devagar.
4. Os dois ficam lado a lado, flutuando lentamente, com o dado entre eles.
5. **Sabotagens:** a carta usada por cada lado aparece por cima do respectivo
   painel, uma de cada vez (`SABOTAGEM` + nome + dono). Os efeitos já foram
   aplicados na abertura do confronto, então o dado nunca usa atributos “puros”.
6. O painel de controle sobe: `Rolar Dado`, `Rerrolar`, `Manter`,
   `Continuar`, `Trocar Público` e `Desativar Público`.
7. Ao rolar, o dado do centro gira e o atributo sorteado acende nos dois
   painéis (verde/vermelho/amarelo), com o total de cada lado.
8. Tocar na sabotagem de um painel abre o zoom da carta (imagem, nome e efeito).
9. `Continuar`/`Manter` acendem o banner de resultado; o perdedor fica
   vermelho/tremendo com confete.
10. O **público que a rodada remove** sobe e some em cada painel
    (`PÚBLICO REMOVIDO`). Quem cumpre o **2º confronto** tem o painel inteiro
    subindo e desaparecendo (vai para os bastidores).
11. Só depois dessas animações o `CLOSE_CONFRONTO` é despachado.

### Como ajustar

- **Tempos da intro:** `setTimeout` em `CombatArena.js`
  (`2050`, `3350`, `4550`; sabotagem em `4780` e `+1350`; dock em
  `5700` ou depois das sabotagens).
- **Tempos do resultado:** `CombatArena.js` (perdedor `420`; público `320` +
  `1900`; herói saindo `1500` + `900`; fecha em `2500` ou `2900`).
- **Cores, bordas e sombras:** estilos no fim de `CombatArena.js` e
  `CombatPanel.js`.
- **Dados exibidos:** o `StageScreen` monta um snapshot congelado em
  `buildCombatSnapshot(c)` (herói, públicos e sabotagem); os atributos são
  lidos ao vivo para a comparação do dado.

> A intro tem **TOQUE PARA AVANÇAR**: o jogador pode pular direto para o painel
> de controle, mantendo a sequência completa quando quiser.

> No fluxo local o banner antigo de sabotagem é suprimido: a tela nova já mostra
> os nomes das sabotagens usadas.

## Camadas

| Camada | zIndex | Uso |
|---|---|---|
| `BACKDROP` | 10 | clarões/fundos atrás do tabuleiro |
| `BOARD` | 40 | efeitos junto ao tabuleiro |
| `OVER_BOARD` | 80 | padrão: efeitos sobre o tabuleiro |
| `BANNER` | 160 | faixas/anúncios |
| `TOP` | 240 | efeitos de destaque |

> Modais nativos ficam acima de todas as camadas.

## Regras de ouro

1. **Nunca** dê `dispatch` nem altere `gameState` dentro de uma animação.
2. **Nunca** use `pointerEvents` diferente de `none` em elementos decorativos.
3. **Sempre** chame `onDone` (use `useAnimationDone` como rede de segurança).
4. Prefira `useNativeDriver: true` para `opacity` e `transform`.
5. Um efeito = um arquivo. Registre em `effects/index.js`.
6. Se um efeito quebrar, o `animationBus` isola o erro e o jogo continua.
