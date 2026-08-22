import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Animated, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS } from '../theme/theme';
import { signalRService } from '../services/SignalRService';
import { WS_URL } from '../config';
import { S, V, WIDE_CONTENT } from '../utils/responsive';

const EQUIPPED_DECK_KEY = '@vaudevilla:equipped_deck';

const PreGameScreen = ({ route, navigation }) => {
  const { mode, matchId: givenMatchId, opponent, playerName: givenName, deckCards, userId, playerIdx } = route.params;
  const [isReady, setIsReady] = useState(false);
  const [fadeAnim] = useState(new Animated.Value(0));
  const [oppDeckCards, setOppDeckCards] = useState([]);
  const [localDeck, setLocalDeck] = useState(deckCards || []);
  const [matchStarted, setMatchStarted] = useState(false);
  const [waitingForOpponent, setWaitingForOpponent] = useState(false);
  const navigatedRef = useRef(false);

  const matchId = givenMatchId || `match-${Date.now()}`;
  const playerName = givenName || 'Artista';

  const normalizeDeck = (cards) => {
    const typeMap = { 0: 'Hero', 1: 'Public', 2: 'Event' };
    return (cards || []).map(c => ({
      ...c, _type: typeMap[c.type] || c._type || c.type || 'Hero'
    }));
  };

  const loadPlayerDeck = async () => {
    try {
      const saved = await AsyncStorage.getItem(EQUIPPED_DECK_KEY);
      if (saved) {
        const eq = JSON.parse(saved);
        if (eq.cards && eq.cards.length > 0) {
          setLocalDeck(normalizeDeck(eq.cards));
        }
      }
    } catch (e) {}
  };

  const loadOpponentDeck = async () => {
    try {
      const saved = await AsyncStorage.getItem('@vaudevilla:equipped_deck_p2');
      if (saved) {
        const eq = JSON.parse(saved);
        if (eq.cards && eq.cards.length > 0) {
          setOppDeckCards(eq.cards);
        }
      }
    } catch (e) {}
  };

  useEffect(() => {
    const normalizeDeck = (cards) => {
      const typeMap = { 0: 'Hero', 1: 'Public', 2: 'Event' };
      return (cards || []).map(c => ({
        ...c, _type: typeMap[c.type] || c._type || c.type || 'Hero'
      }));
    };

    const loadPlayerDeck = async () => {
      try {
        const saved = await AsyncStorage.getItem(EQUIPPED_DECK_KEY);
        if (saved) {
          const eq = JSON.parse(saved);
          if (eq.cards && eq.cards.length > 0) {
            setLocalDeck(normalizeDeck(eq.cards));
          }
        }
      } catch (e) {}
    };

    const loadOpponentDeck = async () => {
      try {
        const saved = await AsyncStorage.getItem('@vaudevilla:equipped_deck_p2');
        if (saved) {
          const eq = JSON.parse(saved);
          if (eq.cards && eq.cards.length > 0) {
            setOppDeckCards(eq.cards);
          }
        }
      } catch (e) {}
    };

    if (mode === 'AI') {
      loadOpponentDeck();
    } else {
      loadPlayerDeck();
    }
    if (mode !== 'Local') signalRService.startConnection(WS_URL);
    Animated.timing(fadeAnim, { toValue: 1, duration: 1000, useNativeDriver: true }).start();

    if (mode === 'Multiplayer') {
      signalRService.on('ReceiveAction', (action, payload) => {
        if (action === 'MATCH_STARTED' && !matchStarted && !navigatedRef.current) {
          setMatchStarted(true);
          navigatedRef.current = true;
          setTimeout(() => {
            navigation.replace('Stage', {
              matchId, playerIdx: playerIdx ?? 0, mode,
              deckCards: localDeck || [],
              oppDeckCards: oppDeckCards || []
            });
          }, 500);
        }
      });
    }

    return () => {
      signalRService.off('ReceiveAction');
    };
  }, [mode, matchId, matchStarted, localDeck, oppDeckCards]);

  const allCardIds = localDeck ? localDeck.map(c => c.id || c.cardId) : [];
  const deckHeroes = localDeck ? localDeck.filter(c => (c._type || c.type) === 'Hero').map(c => c.id || c.cardId) : [];
  const deckAudience = localDeck ? localDeck.filter(c => (c._type || c.type) === 'Public' || c._type === 'audience').map(c => c.id || c.cardId) : [];
  const deckEvents = localDeck ? localDeck.filter(c => (c._type || c.type) === 'Event').map(c => c.id || c.cardId) : [];

  // Opponent deck
  const oppHeroes = oppDeckCards ? oppDeckCards.filter(c => (c._type || c.type) === 'Hero').map(c => c.id || c.cardId) : [];
  const oppAudience = oppDeckCards ? oppDeckCards.filter(c => (c._type || c.type) === 'Public' || c._type === 'audience').map(c => c.id || c.cardId) : [];
  const oppEvents = oppDeckCards ? oppDeckCards.filter(c => (c._type || c.type) === 'Event').map(c => c.id || c.cardId) : [];

  const DEFAULT_EVENTS = ['e1','e2','e3','e4','e5','e6','e7','e8','e9','e10','eb1','eb2','eb5','eb6','em1','em8','eg4','eg7','ep1','ep4'];
  // Enforce exactly 10 events per player: use equipped events, pad with defaults if <10, truncate if >10
  const enforceTen = (arr) => arr.length >= 10 ? arr.slice(0, 10) : [...arr, ...DEFAULT_EVENTS.slice(0, 10 - arr.length)];
  const EVENT_IDS = enforceTen(deckEvents);
  const OPP_EVENT_IDS = enforceTen(oppEvents);

  const HERO_IDS = deckHeroes.length > 0 ? deckHeroes : ['bingo','balao','pipoca','mandrake','dama_de_diamantes','rubi','grogg','charco','tagarela','maskel'];
  const AUDIENCE_IDS = deckAudience.length > 0 ? deckAudience : ['a1','a2','a3','a5','a6','a7','a8','a9','a10','a15'];
  const OPP_HERO_IDS = oppHeroes.length > 0 ? oppHeroes : HERO_IDS;
  const OPP_AUDIENCE_IDS = oppAudience.length > 0 ? oppAudience : AUDIENCE_IDS;

  const handleReady = async () => {
    setIsReady(true);
    setWaitingForOpponent(mode === 'Multiplayer');
    let targetMatchId = matchId;
    try {
      const mainDeck = [...HERO_IDS, ...AUDIENCE_IDS];
      if (mode === 'Multiplayer') {
        await signalRService.submitDeck(matchId, playerName, mainDeck, EVENT_IDS);
      } else if (mode === 'Local') {
        targetMatchId = matchId;
      } else {
        const oppMainDeck = [...OPP_HERO_IDS, ...OPP_AUDIENCE_IDS];
        const allSharedEvents = [...EVENT_IDS, ...OPP_EVENT_IDS];
        await signalRService.startMatch(matchId, playerName, opponent || 'A Máquina', mainDeck, oppMainDeck, allSharedEvents);
        await signalRService.joinMatch(matchId);
      }
    } catch (e) {
      console.warn('SignalR offline, starting local match:', e);
    }
    if (mode !== 'Multiplayer') {
      setTimeout(() => {
        navigation.replace('Stage', {
          matchId: targetMatchId, playerIdx: 0, mode,
          deckCards: localDeck || [],
          oppDeckCards: (mode === 'Local' ? localDeck : oppDeckCards) || []
        });
      }, 1000);
    }
  };

  return (
    <LinearGradient colors={[COLORS.background, COLORS.surface]} style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>ABERTURA DAS CORTINAS</Text>
      <View style={styles.playersContainer}>
        <View style={styles.playerCard}>
          <Text style={styles.playerName}>{playerName}</Text>
          <Text style={[styles.status, { color: isReady ? COLORS.success : COLORS.danger }]}>
            {isReady ? 'PRONTO' : 'NO CAMARIM'}
          </Text>
        </View>
        <Text style={styles.vs}>VS</Text>
        <View style={styles.playerCard}>
          <Text style={styles.playerName}>{opponent || 'A Máquina'}</Text>
          <Text style={[styles.status, { color: mode === 'AI' || mode === 'Local' ? COLORS.success : COLORS.danger }]}>
            {mode === 'AI' || mode === 'Local' ? 'PRONTO' : 'AGUARDANDO'}
          </Text>
        </View>
      </View>
      <Text style={styles.sectionTitle}>Seu Baralho: {allCardIds.length > 0 ? allCardIds.length : (HERO_IDS.length + AUDIENCE_IDS.length + EVENT_IDS.length)} cartas</Text>
      <Animated.View style={[styles.handArea, { opacity: fadeAnim }]}>
        <Text style={styles.heroList}>Heróis: {HERO_IDS.join(', ').toUpperCase()}</Text>
        <Text style={styles.heroList}>Público: {AUDIENCE_IDS.join(', ').toUpperCase()}</Text>
        <Text style={styles.heroList}>Eventos: {EVENT_IDS.join(', ').toUpperCase()}</Text>
      </Animated.View>
      {!isReady && (
        <TouchableOpacity style={styles.readyBtn} onPress={handleReady}>
          <Text style={styles.readyBtnText}>TUDO PRONTO! (ENTRAR NO PALCO)</Text>
        </TouchableOpacity>
      )}
      </ScrollView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: S(20), flexGrow: 1, justifyContent: 'center', paddingVertical: V(24), ...(WIDE_CONTENT || {}) },
  title: { fontSize: S(24), color: COLORS.secondary, textAlign: 'center', marginBottom: V(18), fontWeight: 'bold', fontFamily: 'serif', letterSpacing: 2 },
  playersContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: V(24), flexWrap: 'wrap' },
  playerCard: { backgroundColor: 'rgba(0,0,0,0.5)', padding: V(13), borderRadius: 5, alignItems: 'center', width: S(130), borderWidth: 1, borderColor: COLORS.secondary },
  playerName: { color: '#fff', fontWeight: 'bold', fontSize: S(15), marginBottom: 4, fontFamily: 'serif', textAlign: 'center' },
  status: { fontWeight: 'bold', fontSize: S(10), letterSpacing: 1 },
  vs: { color: COLORS.primary, fontSize: S(24), marginHorizontal: S(16), fontWeight: '900', fontFamily: 'serif' },
  sectionTitle: { fontSize: S(16), color: COLORS.accent, marginBottom: V(14), fontStyle: 'italic', textAlign: 'center' },
  handArea: { backgroundColor: 'rgba(0,0,0,0.3)', borderTopWidth: 2, borderBottomWidth: 2, borderColor: COLORS.secondary, paddingVertical: V(10), paddingHorizontal: S(16) },
  heroList: { color: COLORS.textMuted, fontSize: S(12), marginVertical: 2 },
  readyBtn: { backgroundColor: COLORS.primary, padding: V(18), borderRadius: 10, alignItems: 'center', marginTop: V(32), elevation: 5, borderWidth: 2, borderColor: COLORS.secondary },
  readyBtnText: { color: COLORS.secondary, fontWeight: 'bold', fontSize: S(16), letterSpacing: 1, fontFamily: 'serif', textAlign: 'center' },
});

export default PreGameScreen;
