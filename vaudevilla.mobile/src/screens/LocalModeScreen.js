import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS } from '../theme/theme';
import { signalRService } from '../services/SignalRService';
import { WS_URL } from '../config';
import HEROES from '../data/heroes';
import PUBLICS from '../data/audiences';
import { EVENT_CARDS } from '../data/events';
import { CARD_IMAGES } from '../constants/cardImages';
import { S, V, WIDE_CONTENT } from '../utils/responsive';

const EQUIPPED_DECK_KEY = '@vaudevilla:equipped_deck';

const buildDefaultDeck = () => {
  const heroes = Object.keys(HEROES).slice(0, 8).map(k => ({ ...HEROES[k], image: CARD_IMAGES.herois?.[k] }));
  const publics = ['a1', 'a2', 'a3', 'a5', 'a6', 'a8', 'a9', 'a10', 'a12', 'a15'].map(k => ({ ...PUBLICS[k], image: CARD_IMAGES.public?.[k] }));
  const events = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7'].map(k => ({ ...EVENT_CARDS[k], image: CARD_IMAGES.events?.[k] }));
  return [...heroes, ...publics, ...events];
};

const LocalModeScreen = ({ navigation, route }) => {
  const { userId, username } = route.params || {};
  const [deckCards, setDeckCards] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(EQUIPPED_DECK_KEY);
        if (saved) {
          const eq = JSON.parse(saved);
          const typeMap = { 0: 'Hero', 1: 'Public', 2: 'Event' };
          const normalized = (eq.cards || []).map(c => ({
            ...c, _type: typeMap[c.type] || c._type || c.type || 'Hero'
          }));
          setDeckCards(normalized.length > 0 ? normalized : buildDefaultDeck());
        } else {
          setDeckCards(buildDefaultDeck());
        }
      } catch (e) {
        setDeckCards(buildDefaultDeck());
      }
    })();
  }, []);

  const deckHeroes = deckCards.filter(c => (c._type || c.type) === 'Hero').map(c => c.id || c.cardId);
  const deckAudience = deckCards.filter(c => (c._type || c.type) === 'Public' || c._type === 'audience').map(c => c.id || c.cardId);
  const deckEvents = deckCards.filter(c => (c._type || c.type) === 'Event').map(c => c.id || c.cardId);

  const HERO_IDS = deckHeroes.length > 0 ? deckHeroes : ['bingo','balao','pipoca','mandrake','dama_de_diamantes','rubi','grogg','charco','tagarela','maskel'];
  const AUDIENCE_IDS = deckAudience.length > 0 ? deckAudience : ['a1','a2','a3','a5','a6','a7','a8','a9','a10','a15'];
  const EVENT_IDS = deckEvents.length > 0 ? deckEvents : ['e1','e2','e3','e4','e5'];

  const handleComputer = async () => {
    setLoading(true);
    const matchId = `ai-${Date.now()}`;
    const mainDeck = [...HERO_IDS, ...AUDIENCE_IDS];
    try {
      await signalRService.startConnection(WS_URL);
      await signalRService.startMatch(matchId, username || 'Artista', 'A Máquina', mainDeck, mainDeck, EVENT_IDS);
      await signalRService.joinMatch(matchId);
    } catch (e) {
      console.warn('SignalR offline, starting local AI match:', e);
    }
    navigation.replace('Stage', {
      matchId, playerIdx: 0, mode: 'AI',
      deckCards: deckCards || [],
      oppDeckCards: deckCards || []
    });
  };

  const handleTeste = () => {
    setLoading(true);
    const matchId = `teste-${Date.now()}`;
    navigation.replace('Stage', {
      matchId, playerIdx: 0, mode: 'Teste',
      deckCards: deckCards || [],
      oppDeckCards: deckCards || []
    });
  };

  const handleLocal = () => {
    const matchId = `local-${Date.now()}`;
    navigation.replace('Stage', {
      matchId, playerIdx: 0, mode: 'Local',
      deckCards: deckCards || [],
      oppDeckCards: deckCards || []
    });
  };

  return (
    <LinearGradient colors={[COLORS.background, COLORS.surface]} style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>MODO LOCAL</Text>
      <Text style={styles.subtitle}>Escolha como quer jogar neste aparelho</Text>

      <TouchableOpacity style={styles.modeBtn} onPress={handleComputer} disabled={loading}>
        <Text style={styles.modeIcon}>{loading ? <ActivityIndicator color={COLORS.secondary} /> : '🤖'}</Text>
        <View style={styles.modeInfo}>
          <Text style={styles.modeTitle}>COMPUTADOR</Text>
          <Text style={styles.modeSub}>Enfrente a máquina</Text>
        </View>
        <Text style={styles.modeArrow}>→</Text>
      </TouchableOpacity>

      <TouchableOpacity style={[styles.modeBtn, styles.testBtn]} onPress={handleTeste} disabled={loading}>
        <Text style={styles.modeIcon}>{loading ? <ActivityIndicator color={COLORS.secondary} /> : '🧪'}</Text>
        <View style={styles.modeInfo}>
          <Text style={styles.modeTitle}>TESTE</Text>
          <Text style={styles.modeSub}>Ambiente de teste contra a máquina</Text>
        </View>
        <Text style={styles.modeArrow}>→</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.modeBtn} onPress={handleLocal}>
        <Text style={styles.modeIcon}>📶</Text>
        <View style={styles.modeInfo}>
          <Text style={styles.modeTitle}>LOCAL</Text>
          <Text style={styles.modeSub}>2 jogadores, mesmo celular</Text>
        </View>
        <Text style={styles.modeArrow}>→</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
        <Text style={styles.backText}>VOLTAR AOS CORREDORES</Text>
      </TouchableOpacity>
      </ScrollView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: S(20), justifyContent: 'center', flexGrow: 1, paddingVertical: V(28), ...(WIDE_CONTENT || {}) },
  title: { fontSize: S(28), color: COLORS.secondary, fontWeight: 'bold', fontFamily: 'serif', letterSpacing: 3, textAlign: 'center', marginBottom: 4 },
  subtitle: { color: COLORS.textMuted, fontSize: S(13), textAlign: 'center', fontStyle: 'italic', marginBottom: V(24) },

  modeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceHighlight,
    padding: V(16),
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.secondary,
    marginBottom: V(12),
    elevation: 4,
  },
  modeIcon: { fontSize: S(32), marginRight: S(12) },
  modeInfo: { flex: 1, minWidth: 0 },
  modeTitle: { fontSize: S(19), fontWeight: 'bold', color: COLORS.secondary, letterSpacing: 1 },
  modeSub: { fontSize: S(12), color: COLORS.textMuted, marginTop: 2 },
  modeArrow: { fontSize: S(24), color: COLORS.accent },

  testBtn: { borderColor: COLORS.accent, borderStyle: 'dashed' },

  backBtn: {
    marginTop: V(18),
    backgroundColor: 'rgba(255,255,255,0.04)',
    padding: V(14),
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.danger,
    alignItems: 'center',
  },
  backText: { color: COLORS.danger, fontWeight: 'bold', letterSpacing: 1 },
});

export default LocalModeScreen;
