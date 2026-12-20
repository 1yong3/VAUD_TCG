import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../theme/theme';
import { API_DECKS_URL } from '../config';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { S, V, WIDE_CONTENT } from '../utils/responsive';

const EQUIPPED_DECK_KEY = '@vaudevilla:equipped_deck';

const ModeSelectionScreen = ({ route, navigation }) => {
  const { userId } = route.params;
  const [equippedDeck, setEquippedDeck] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEquippedDeck();
  }, []);

  useEffect(() => {
    const unsub = navigation.addListener('focus', () => { loadEquippedDeck(); });
    return unsub;
  }, [navigation]);

  const loadEquippedDeck = async () => {
    try {
      if (!API_DECKS_URL) throw new Error('API de decks não configurada');
      const res = await fetch(`${API_DECKS_URL}/equipped/${userId}`);
      if (res.ok) {
        const data = await res.json();
        setEquippedDeck(data);
        await AsyncStorage.setItem(EQUIPPED_DECK_KEY, JSON.stringify({ id: data.id, name: data.name, cards: data.cards }));
        setLoading(false);
        return;
      }
    } catch (e) {}
    try {
      const saved = await AsyncStorage.getItem(EQUIPPED_DECK_KEY);
      if (saved) setEquippedDeck(JSON.parse(saved));
    } catch (e) {}
    setLoading(false);
  };

  const handleVsMachine = () => {
    if (equippedDeck && equippedDeck.cards && equippedDeck.cards.length > 0) {
      const typeMap = { 0: 'Hero', 1: 'Public', 2: 'Sabotage' };
      const normalizedCards = equippedDeck.cards.map(c => ({
        ...c, _type: typeMap[c.type] || c._type || c.type || 'Hero'
      }));
      navigation.navigate('PreGame', {
        userId, mode: 'AI', matchId: `ai-${Date.now()}`,
        opponent: 'A Máquina', playerName: userId || 'Artista',
        deckCards: normalizedCards
      });
    } else {
      navigation.navigate('PreGame', {
        userId, mode: 'AI', matchId: `ai-${Date.now()}`,
        opponent: 'A Máquina', playerName: userId || 'Artista'
      });
    }
  };

  return (
    <LinearGradient colors={[COLORS.background, COLORS.surface]} style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>CORREDORES DO TEATRO</Text>
      <Text style={styles.subtitle}>Para onde você deseja ir?</Text>

      <TouchableOpacity 
        style={styles.cardBtn}
        onPress={() => navigation.navigate('Lobby', { userId, mode: 'Multiplayer' })}
      >
        <Text style={styles.cardIcon}>🤺</Text>
        <Text style={styles.cardTitle}>Desafiar um Rival</Text>
        <Text style={styles.cardDesc}>Enfrente outro diretor de teatro em tempo real pela glória (Multiplayer).</Text>
      </TouchableOpacity>

      <TouchableOpacity 
        style={[styles.cardBtn, { borderColor: COLORS.danger }]}
        onPress={handleVsMachine}
      >
        <Text style={styles.cardIcon}>⚙️</Text>
        <Text style={styles.cardTitle}>Enfrentar a Máquina</Text>
        <Text style={styles.cardDesc}>Apresente-se para a Inteligência Artificial e teste seus roteiros.</Text>
        {equippedDeck && equippedDeck.cards?.length > 0 && (
          <Text style={styles.equippedHint}>🎪 Deck equipado: {equippedDeck.name} ({equippedDeck.cards.length} cartas)</Text>
        )}
      </TouchableOpacity>
      </ScrollView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: S(20), justifyContent: 'center', flexGrow: 1, paddingVertical: V(28), ...(WIDE_CONTENT || {}) },
  title: { fontSize: S(26), color: COLORS.secondary, textAlign: 'center', fontWeight: 'bold', fontFamily: 'serif', letterSpacing: 1 },
  subtitle: { fontSize: S(14), color: COLORS.accent, textAlign: 'center', marginBottom: V(32), fontStyle: 'italic' },
  cardBtn: { backgroundColor: 'rgba(0,0,0,0.6)', padding: V(20), borderRadius: 10, borderWidth: 2, borderColor: COLORS.secondary, marginBottom: V(16), alignItems: 'center' },
  cardIcon: { fontSize: S(36), marginBottom: V(8) },
  cardTitle: { color: COLORS.secondary, fontSize: S(19), fontWeight: 'bold', marginBottom: 4, fontFamily: 'serif' },
  cardDesc: { color: '#ccc', textAlign: 'center', fontSize: S(12) },
  equippedHint: { color: '#d8b4fe', fontSize: S(11), marginTop: V(8), fontStyle: 'italic' }
});

export default ModeSelectionScreen;
