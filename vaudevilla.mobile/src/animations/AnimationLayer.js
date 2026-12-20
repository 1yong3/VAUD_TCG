// ─────────────────────────────────────────────────────────────────────────────
// ANIMAÇÕES · Camada de overlay
//
// Fica por cima do tabuleiro e desenha o que o barramento publicar.
// Regras de ouro:
//   • pointerEvents="none" → nunca rouba toque de cartas, slots ou botões.
//   • Não conhece o reducer, não dá dispatch, não altera estado do jogo.
//   • Modais nativos (Modal) sempre ficam acima desta camada.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import animationBus from './animationBus';
import { ANIM_LAYERS } from './events';
import { getAnimationsFor } from './registry';

// Importar os efeitos registra todos eles. Novos efeitos entram em ./effects/index.js
import './effects';

const MAX_INSTANCES = 24;

const AnimationLayer = ({ enabled = true }) => {
  const [instances, setInstances] = useState([]);

  const removeInstance = useCallback((key) => {
    setInstances((prev) => prev.filter((item) => item.key !== key));
  }, []);

  useEffect(() => {
    if (!enabled) {
      setInstances([]);
      return undefined;
    }

    const unsubscribe = animationBus.on((detail) => {
      const definitions = getAnimationsFor(detail.event);
      if (!definitions.length) return;

      setInstances((prev) => {
        const next = [...prev];
        definitions.forEach((def) => {
          next.push({
            key: `${detail.id}:${def.id}`,
            def,
            payload: detail.payload || {},
          });
        });
        return next.length > MAX_INSTANCES
          ? next.slice(next.length - MAX_INSTANCES)
          : next;
      });
    });

    return unsubscribe;
  }, [enabled]);

  if (!enabled || instances.length === 0) return null;

  return (
    <View pointerEvents="none" style={styles.layer}>
      {instances.map(({ key, def, payload }) => {
        const Component = def.Component;
        const effectPayload = def.mapPayload ? def.mapPayload(payload) : payload;
        return (
          <View
            key={key}
            pointerEvents="none"
            style={[styles.item, { zIndex: def.layer ?? ANIM_LAYERS.OVER_BOARD }]}
          >
            <Component
              payload={effectPayload}
              duration={def.duration}
              onDone={() => removeInstance(key)}
            />
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: ANIM_LAYERS.OVER_BOARD,
  },
  item: {
    ...StyleSheet.absoluteFillObject,
  },
});

export default AnimationLayer;
