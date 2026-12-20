// Efeito de exemplo: texto flutuante que sobe e desaparece.
// Payload: { text, color, fontSize, top }
import React, { useEffect, useRef } from 'react';
import { Animated, Text } from 'react-native';

import { useAnimationDone } from '../useAnimationDone';

const FloatingText = ({ payload = {}, duration = 1500, onDone }) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(14)).current;
  const scale = useRef(new Animated.Value(0.85)).current;

  useAnimationDone(onDone, duration);

  useEffect(() => {
    const fadeOutAt = Math.max(0, duration - 520);
    Animated.parallel([
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }),
        Animated.delay(fadeOutAt),
        Animated.timing(opacity, { toValue: 0, duration: 320, useNativeDriver: true }),
      ]),
      Animated.timing(translateY, {
        toValue: -14,
        duration: Math.max(200, duration - 60),
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 5,
        tension: 60,
        useNativeDriver: true,
      }),
    ]).start();
  }, [duration, opacity, translateY, scale]);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: payload.top ?? '16%',
        left: 0,
        right: 0,
        alignItems: 'center',
        opacity,
        transform: [{ translateY }, { scale }],
      }}
    >
      <Text
        style={{
          color: payload.color || '#ffe9a8',
          fontSize: payload.fontSize || 20,
          fontWeight: '800',
          letterSpacing: 0.5,
          textShadowColor: 'rgba(0,0,0,0.75)',
          textShadowOffset: { width: 0, height: 2 },
          textShadowRadius: 6,
        }}
      >
        {payload.text || ''}
      </Text>
    </Animated.View>
  );
};

export default FloatingText;
