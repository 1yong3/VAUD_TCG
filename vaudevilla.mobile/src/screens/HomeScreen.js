import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Image, Platform, TouchableOpacity } from 'react-native';
import { COLORS } from '../theme/theme';
import { API_DECKS_URL } from '../config';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { S, V, WIDE_CONTENT } from '../utils/responsive';
import { startBackgroundMusic, ensureWebAutoplay } from '../utils/BackgroundMusic';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MuteButton from '../components/MuteButton';

const EQUIPPED_DECK_KEY = '@vaudevilla:equipped_deck';

// Paleta local da Home: botões SEMPRE marrons; laranja APENAS no hover/click.
const BTN_BROWN = '#3a2a1a';
const BTN_BROWN_BORDER = '#5a3a2a';
const HOVER_ORANGE = '#ff8c00';
const HOVER_ORANGE_BORDER = '#ffb347';

const HomeScreen = ({ route, navigation }) => {
  const insets = useSafeAreaInsets();
  const userId = route.params?.userId || '00000000-0000-0000-0000-000000000000';
  const username = route.params?.username || 'Artista Desconhecido';
  const wins = route.params?.wins || 0;
  const losses = route.params?.losses || 0;
  const [equippedDeck, setEquippedDeck] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const level = Math.floor((wins + losses) / 5) + 1;
  const xp = ((wins + losses) % 5) / 5;
  const gold = wins * 10 + losses * 2;

  useEffect(() => {
    const init = async () => {
      try {
        await loadEquippedDeck();
        startBackgroundMusic();
        ensureWebAutoplay();
      } catch (e) {
        console.error('HomeScreen init error:', e);
        setError(e.message);
      }
    };
    init();
  }, []);

  useEffect(() => {
    const unsub = navigation.addListener('focus', async () => {
      try {
        await loadEquippedDeck();
        startBackgroundMusic();
        ensureWebAutoplay();
      } catch (e) {
        console.error('HomeScreen focus error:', e);
      }
    });
    return unsub;
  }, [navigation]);

  const loadEquippedDeck = async () => {
    try {
      if (!API_DECKS_URL) throw new Error('API de decks não configurada');
      const res = await fetch(`${API_DECKS_URL}/equipped/${userId}`);
      if (res.ok) {
        const data = await res.json();
        setEquippedDeck(data);
        AsyncStorage.setItem(EQUIPPED_DECK_KEY, JSON.stringify({ id: data.id, name: data.name, cards: data.cards }));
        setLoading(false);
        return;
      }
    } catch (e) {
      console.warn('loadEquippedDeck fetch error:', e);
    }
    try {
      const saved = await AsyncStorage.getItem(EQUIPPED_DECK_KEY);
      if (saved) setEquippedDeck(JSON.parse(saved));
    } catch (e) {
      console.warn('loadEquippedDeck storage error:', e);
    }
    setLoading(false);
  };

  const isWeb = Platform.OS === 'web';

  const MenuBtn = ({ style, children, onPress, disabled, ...props }) => (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ hovered, pressed }) => [
        styles.menuBtn,
        style,
        (hovered || pressed) && !disabled && styles.hoverEffect,
        isWeb && { transitionDuration: '150ms' },
      ]}
      {...props}
    >
      {children}
    </Pressable>
  );

  const renderContent = () => {
    try {
      return (
        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + V(8), paddingBottom: insets.bottom + V(20) }]}>
          <View style={styles.logoRow}>
            <Image source={require('../../assets/img/vaud_icon2.png')} style={styles.logoIcon} />
            <Text style={styles.logoText}>VAUDEVILLA</Text>
          </View>

          <View style={styles.profileCard}>
            <View style={styles.profileRow}>
              <View style={styles.avatarWrap}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarText}>{(username[0] || '?').toUpperCase()}</Text>
                </View>
                <View style={styles.levelBadge}>
                  <Text style={styles.levelText}>{level}</Text>
                </View>
              </View>
              <View style={styles.profileInfo}>
                <Text style={styles.profileName} numberOfLines={1}>{username}</Text>
                <View style={styles.xpBarBg}>
                  <View style={[styles.xpBarFill, { width: `${xp * 100}%` }]} />
                </View>
                <Text style={styles.xpLabel}>{xp * 5}/5 XP</Text>
              </View>
              <View style={styles.goldBox}>
                <Image source={require('../../assets/img/icon_coin.png')} style={styles.goldIcon} />
                <Text style={styles.goldValue}>{gold}</Text>
              </View>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.halfCard}>
              <Image source={require('../../assets/img/token_aplauso.png')} style={styles.halfIcon} />
              <Text style={styles.halfNumber}>{wins}</Text>
              <Text style={styles.halfLabel}>Vitórias</Text>
            </View>
            <View style={styles.halfCard}>
              <Image source={require('../../assets/img/token_vaia.png')} style={styles.halfIcon} />
              <Text style={[styles.halfNumber, { color: COLORS.danger }]}>{losses}</Text>
              <Text style={styles.halfLabel}>Derrotas</Text>
            </View>
          </View>

          <MenuBtn
            style={styles.wideBtn}
            onPress={() => navigation.navigate('DeckBuilder', { userId })}
          >
            <Image source={require('../../assets/img/deck_icon.png')} style={styles.btnIcon} />
            <Text style={styles.btnText}>CRIAR DECK</Text>
          </MenuBtn>

          <View style={styles.btnRow}>
            <MenuBtn
              style={styles.halfBtn}
              onPress={() => navigation.navigate('Lobby', { userId })}
            >
              <Image source={require('../../assets/img/icon_multiplayer.png')} style={styles.btnIcon} />
              <View style={styles.btnInfo}>
                <Text style={styles.btnText} numberOfLines={1}>JOGAR ONLINE</Text>
                <Text style={styles.btnSub} numberOfLines={1}>vs um Rival</Text>
              </View>
            </MenuBtn>
            <MenuBtn
              style={styles.halfBtn}
              onPress={() => navigation.navigate('LocalMode', { userId, username, wins, losses })}
            >
              <Image source={require('../../assets/img/icon_multiplayer.png')} style={styles.btnIcon} />
              <View style={styles.btnInfo}>
                <Text style={styles.btnText} numberOfLines={1}>LOCAL</Text>
                <Text style={styles.btnSub} numberOfLines={1}>2 jogadores ou máquina</Text>
              </View>
            </MenuBtn>
          </View>

          <View style={styles.btnRow}>
            <MenuBtn
              style={styles.halfBtn}
              onPress={() => navigation.navigate('LocalMode', { userId, username, wins, losses })}
            >
              <Image source={require('../../assets/img/icon_multiplayer.png')} style={styles.btnIcon} />
              <View style={styles.btnInfo}>
                <Text style={styles.btnText} numberOfLines={1}>SINGLE PLAYER</Text>
                <Text style={styles.btnSub} numberOfLines={1}>contra a máquina</Text>
              </View>
            </MenuBtn>
            <MenuBtn
              style={styles.halfBtn}
              onPress={() => navigation.navigate('Instructions')}
            >
              <Image source={require('../../assets/img/deck_icon.png')} style={styles.btnIcon} />
              <View style={styles.btnInfo}>
                <Text style={styles.btnText} numberOfLines={1}>INSTRUÇÕES</Text>
                <Text style={styles.btnSub} numberOfLines={1}>como jogar</Text>
              </View>
            </MenuBtn>
          </View>

          <View style={styles.btnRow}>
            <TouchableOpacity style={styles.decorBtn} disabled>
              <Image source={require('../../assets/img/icon_friends.png')} style={styles.decorIcon} />
              <Text style={styles.decorLabel}>Amigos</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.decorBtn} disabled>
              <Image source={require('../../assets/img/icon_loja.png')} style={styles.decorIcon} />
              <Text style={styles.decorLabel}>Loja</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.soloRow}>
            <TouchableOpacity style={styles.decorBtn} disabled>
              <Text style={styles.decorIcon}>🃏</Text>
              <Text style={styles.decorLabel}>Coleção</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      );
    } catch (e) {
      console.error('renderContent error:', e);
      setError(e.message);
      return null;
    }
  };

  if (error) {
    return (
      <View style={[styles.container, { backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center', padding: 20 }]}>
        <Text style={{ color: '#ff6b6b', textAlign: 'center' }}>Erro ao carregar Home:</Text>
        <Text style={{ color: '#ffd700', textAlign: 'center', marginTop: 8, fontFamily: 'monospace' }}>{error}</Text>
      </View>
    );
  }

  const content = renderContent();

  return (
    <View style={[styles.container, { backgroundColor: COLORS.background }]}>
      {content}
      <MuteButton />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: S(16), paddingBottom: V(36), flexGrow: 1, ...(WIDE_CONTENT || {}) },

  // ─── Botões: marrom normal | laranja no hover/click ─────────────────────
  menuBtn: {
    backgroundColor: BTN_BROWN,
    borderWidth: 1,
    borderColor: BTN_BROWN_BORDER,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: V(12),
    paddingHorizontal: S(8),
  },
  hoverEffect: {
    backgroundColor: HOVER_ORANGE,
    borderColor: HOVER_ORANGE_BORDER,
    boxShadow: `0 0 14px ${HOVER_ORANGE}`,
  },
  wideBtn: { marginBottom: V(18), paddingVertical: V(14) },
  halfBtn: { flex: 1, minWidth: 0 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: S(10), marginBottom: V(10) },
  btnInfo: { flexShrink: 1 },
  btnIcon: { width: S(40), height: S(40), resizeMode: 'contain', marginRight: S(6) },
  btnText: { color: COLORS.text, fontSize: S(12), fontWeight: 'bold', letterSpacing: 0.8, textAlign: 'center' },
  btnSub: { color: 'rgba(240,230,211,0.65)', fontSize: S(9), marginTop: 1, textAlign: 'center' },

  profileCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: V(12),
    marginBottom: V(14),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center' },
  avatarWrap: { position: 'relative', marginRight: S(12) },
  avatarCircle: {
    width: V(52),
    height: V(52),
    borderRadius: V(26),
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: COLORS.secondary,
  },
  avatarText: { fontSize: S(22), fontWeight: 'bold', color: COLORS.text },
  levelBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: V(20),
    height: V(20),
    borderRadius: V(10),
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.background,
  },
  levelText: { fontSize: S(11), fontWeight: 'bold', color: COLORS.textDark },
  profileInfo: { flex: 1, marginRight: S(8) },
  profileName: { fontSize: S(18), fontWeight: 'bold', color: COLORS.secondary, marginBottom: 4 },
  xpBarBg: {
    height: V(8),
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 3,
  },
  xpBarFill: { height: '100%', backgroundColor: COLORS.success, borderRadius: 4 },
  xpLabel: { fontSize: S(10), color: COLORS.textMuted },
  goldBox: { alignItems: 'center', paddingLeft: S(8), borderLeftWidth: 1, borderLeftColor: COLORS.border },
  goldIcon: { width: S(40), height: S(40), resizeMode: 'contain' },
  goldValue: { fontSize: S(16), fontWeight: 'bold', color: COLORS.secondary },

  statsRow: { flexDirection: 'row', gap: S(10), marginBottom: V(18) },
  halfCard: {
    flex: 1,
    borderRadius: 12,
    padding: V(12),
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  halfIcon: { width: S(32), height: S(32), resizeMode: 'contain', marginBottom: 2 },
  halfNumber: { fontSize: S(26), fontWeight: 'bold', color: COLORS.text },
  halfLabel: { fontSize: S(10), color: COLORS.textMuted, marginTop: 2, letterSpacing: 1 },

  decorBtn: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: V(10),
    paddingHorizontal: S(4),
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  soloRow: { alignItems: 'center', marginTop: 8 },
  decorIcon: { width: S(38), height: S(38), resizeMode: 'contain', marginRight: S(4), fontSize: S(26) },
  decorLabel: { fontSize: S(13), color: COLORS.textMuted, letterSpacing: 0.5, flexShrink: 1 },

  logoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: V(18), marginTop: V(8) },
  logoIcon: { width: S(34), height: S(34), resizeMode: 'contain', marginRight: S(8) },
  logoText: { fontSize: S(24), fontWeight: 'bold', color: COLORS.secondary, fontFamily: 'serif', letterSpacing: 3 },
});

export default HomeScreen;
