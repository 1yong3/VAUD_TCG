import React, { useRef, useState } from 'react';
import { Image, Modal, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { IS_PHONE } from '../utils/responsive';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const MIN_SCALE = 1;
const MAX_SCALE = 5;

/**
 * Mostra uma imagem em tela cheia com ZOOM e MOVIMENTO.
 * No celular: pinça com dois dedos para o zoom e arrastar para mover (sem botões).
 * No desktop/web: arrastar move e os botões −/＋ dão o zoom (mouse não tem pinça).
 * Não altera nenhum estado do jogo: é só uma lente para ler o texto da imagem.
 */
const ZoomableImage = ({ visible, source, aspectRatio = 0.72, onClose }) => {
  const { width: W, height: H } = useWindowDimensions();
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  // Refs espelham o estado para os handlers do PanResponder (criado uma única vez).
  const scaleRef = useRef(1);
  scaleRef.current = scale;
  const offsetRef = useRef({ x: 0, y: 0 });
  offsetRef.current = offset;
  const gesture = useRef({ pinch: null, pan: null }).current;

  // Tamanho base: a imagem cabe inteira na tela.
  const baseW = Math.min(W, H * 0.82 * aspectRatio);
  const baseH = baseW / aspectRatio;

  const maxOffset = (sc) => ({
    x: Math.max(0, (baseW * sc - W) / 2),
    y: Math.max(0, (baseH * sc - H * 0.86) / 2),
  });

  const applyScale = (sc) => {
    const next = clamp(sc, MIN_SCALE, MAX_SCALE);
    const mo = maxOffset(next);
    const clamped = {
      x: clamp(offsetRef.current.x, -mo.x, mo.x),
      y: clamp(offsetRef.current.y, -mo.y, mo.y),
    };
    // Refs atualizados na hora: cliques/toques seguidos não usam valor antigo.
    scaleRef.current = next;
    offsetRef.current = clamped;
    setScale(next);
    setOffset(clamped);
  };

  const zoomBy = (delta) => applyScale(scaleRef.current + delta);

  const reset = () => {
    scaleRef.current = 1;
    offsetRef.current = { x: 0, y: 0 };
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        gesture.pinch = null;
        gesture.pan = null;
      },
      onPanResponderMove: (e, g) => {
        const touches = e.nativeEvent.touches || [];
        if (touches.length >= 2) {
          // Pinça: zoom pela distância entre os dois dedos.
          gesture.pan = null;
          const dx = touches[0].pageX - touches[1].pageX;
          const dy = touches[0].pageY - touches[1].pageY;
          const dist = Math.hypot(dx, dy);
          if (!gesture.pinch) gesture.pinch = { dist, scale: scaleRef.current };
          else applyScale(gesture.pinch.scale * (dist / gesture.pinch.dist));
        } else {
          // Arrasto: um dedo (celular) ou mouse (web).
          gesture.pinch = null;
          if (!gesture.pan) {
            gesture.pan = { ox: offsetRef.current.x, oy: offsetRef.current.y, x0: g.moveX, y0: g.moveY };
          }
          const mo = maxOffset(scaleRef.current);
          setOffset({
            x: clamp(gesture.pan.ox + (g.moveX - gesture.pan.x0), -mo.x, mo.x),
            y: clamp(gesture.pan.oy + (g.moveY - gesture.pan.y0), -mo.y, mo.y),
          });
        }
      },
      onPanResponderRelease: () => {
        gesture.pinch = null;
        gesture.pan = null;
      },
      onPanResponderTerminate: () => {
        gesture.pinch = null;
        gesture.pan = null;
      },
    })
  ).current;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.layer}>
        <View style={styles.stage} {...pan.panHandlers}>
          <View style={{ transform: [{ translateX: offset.x }, { translateY: offset.y }, { scale }] }}>
            <Image source={source} style={{ width: baseW, height: baseH }} resizeMode="contain" />
          </View>
        </View>

        {IS_PHONE ? (
          // Celular: sem botões de zoom — pinça + arrastar. Só um fechar discreto.
          <Pressable style={styles.closeFab} onPress={onClose} hitSlop={10}>
            <Text style={styles.closeFabText}>✕</Text>
          </Pressable>
        ) : (
          <View style={styles.controls}>
            <Pressable style={styles.btn} onPress={() => zoomBy(-0.5)}>
              <Text style={styles.btnText}>−</Text>
            </Pressable>
            <Pressable style={styles.btn} onPress={() => zoomBy(0.5)}>
              <Text style={styles.btnText}>＋</Text>
            </Pressable>
            <Pressable style={styles.btn} onPress={reset}>
              <Text style={styles.btnText}>{scale.toFixed(1)}x</Text>
            </Pressable>
            <Pressable style={[styles.btn, styles.close]} onPress={onClose}>
              <Text style={[styles.btnText, styles.closeText]}>Fechar</Text>
            </Pressable>
          </View>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  layer: {
    flex: 1,
    backgroundColor: 'rgba(4,2,6,0.96)',
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  closeFab: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e3b341',
    backgroundColor: 'rgba(227,179,65,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeFabText: { color: '#ffd166', fontWeight: '900', fontSize: 16 },
  controls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  btn: {
    minWidth: 48,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e3b341',
    backgroundColor: 'rgba(227,179,65,0.16)',
    alignItems: 'center',
  },
  btnText: { color: '#ffd166', fontWeight: '900', fontSize: 15 },
  close: { borderColor: '#ff7878', backgroundColor: 'rgba(255,120,120,0.14)' },
  closeText: { color: '#ff9c9c', fontSize: 13 },
});

export default ZoomableImage;
