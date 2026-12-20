import React, { useState, useEffect } from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme/theme';
import { setMusicMuted, isMusicMuted, onMuteChange } from '../utils/BackgroundMusic';
import { S } from '../utils/responsive';

const MuteButton = ({ style }) => {
  const insets = useSafeAreaInsets();
  const [muted, setMuted] = useState(isMusicMuted());

  useEffect(() => onMuteChange(setMuted), []);

  return (
    <TouchableOpacity
      style={[styles.btn, { top: insets.top + 4 }, style]}
      onPress={() => setMusicMuted(!muted)}
      accessibilityLabel={muted ? 'Ativar som' : 'Mutar som'}
    >
      <Text style={styles.icon}>{muted ? '🔇' : '🔊'}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  btn: {
    position: 'absolute',
    right: 8,
    zIndex: 60,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(20,10,25,0.72)',
    borderWidth: 1,
    borderColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { fontSize: 19 },
});

export default MuteButton;