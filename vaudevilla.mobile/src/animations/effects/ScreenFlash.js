// Efeito de exemplo: clarão de tela.
// Payload: { color, intensity }
import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';

import { useAnimationDone } from '../useAnimationDone';

const ScreenFlash = ({ payload = {}, duration = 420, onDone }) => {
  const opacity = useRef(new Animated.Value(0)).current;

  useAnimationDone(onDone, duration);

  useEffect(() => {
    Animated.sequence([
      Animated.timing(opacity, {
        toValue: payload.intensity ?? 0.35,
        duration: 90,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: Math.max(120, duration - 90),
        useNativeDriver: true,
      }),
    ]).start();
  }, [duration, opacity, payload.intensity]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFillObject,
        { backgroundColor: payload.color || '#fff3c4', opacity },
      ]}
    />
  );
};

export default ScreenFlash;
