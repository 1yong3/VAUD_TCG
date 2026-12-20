import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';

const COLORS = ['#ffd166', '#ef4444', '#60a5fa', '#4ade80', '#c084fc', '#f97316'];

// Peças determinísticas: evita aleatoriedade a cada render.
const PIECES = Array.from({ length: 20 }, (_, i) => {
  const angle = (Math.PI * 2 * i) / 20;
  const distance = 55 + ((i * 37) % 70);
  return {
    dx: Math.cos(angle) * distance,
    dy: Math.sin(angle) * distance - 18,
    color: COLORS[i % COLORS.length],
    rotate: (i % 2 ? 1 : -1) * (90 + i * 18),
    w: 5 + (i % 3),
    h: 9 + (i % 4) * 2,
  };
});

/** Pequena explosão de confete para marcar a derrota. */
const ConfettiBurst = ({ active = true, duration = 900, delay = 0 }) => {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) return undefined;
    const timer = setTimeout(() => {
      Animated.timing(progress, {
        toValue: 1,
        duration,
        useNativeDriver: true,
      }).start();
    }, delay);
    return () => clearTimeout(timer);
  }, [active, delay, duration, progress]);

  return (
    <Animated.View pointerEvents="none" style={styles.wrap}>
      {PIECES.map((piece, i) => (
        <Animated.View
          key={i}
          style={[
            styles.piece,
            {
              left: -piece.w / 2,
              top: -piece.h / 2,
              width: piece.w,
              height: piece.h,
              backgroundColor: piece.color,
              opacity: progress.interpolate({
                inputRange: [0, 0.08, 0.75, 1],
                outputRange: [0, 1, 1, 0],
              }),
              transform: [
                {
                  translateX: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, piece.dx],
                  }),
                },
                {
                  translateY: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, piece.dy],
                  }),
                },
                {
                  rotate: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', `${piece.rotate}deg`],
                  }),
                },
              ],
            },
          ]}
        />
      ))}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: '50%',
    top: '38%',
    width: 0,
    height: 0,
  },
  piece: {
    position: 'absolute',
    borderRadius: 1,
  },
});

export default ConfettiBurst;
