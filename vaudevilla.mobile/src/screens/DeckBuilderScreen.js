
import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  Alert, ActivityIndicator, Modal, useWindowDimensions
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { COLORS } from '../theme/theme';
import Card from '../components/Card';
import { CARD_IMAGES } from '../constants/cardImages';
import HEROES from '../data/heroes';
import PUBLICS from '../data/audiences';
import { SABOTAGE_CARDS } from '../data/sabotages';
import { getStatDelta } from '../constants/sabotageEffects';
import { S, V, IS_DESKTOP } from '../utils/responsive';

import { loadCards } from '../services/supabase/cards';
import {
  listMyDecks,
  saveDeck as saveDeckRemote,
  equipDeck as equipDeckRemote,
  deleteDeck as deleteDeckRemote,
  renameDeck as renameDeckRemote,
} from '../services/supabase/decks';

const EQUIPPED_DECK_KEY = '@vaudevilla:equipped_deck';
const EQUIPPED_DECK_KEY_P2 = '@vaudevilla:equipped_deck_p2';

const FALLBACK_CARDS = {};

Object.keys(HEROES).forEach(k => {
  FALLBACK_CARDS[k] = {
    ...HEROES[k],
    image: CARD_IMAGES.herois?.[k],
  };
});

Object.keys(PUBLICS).forEach(k => {
  FALLBACK_CARDS[k] = {
    ...PUBLICS[k],
    image: CARD_IMAGES.public?.[k],
  };
});

Object.keys(SABOTAGE_CARDS).forEach(k => {
  FALLBACK_CARDS[k] = {
    ...SABOTAGE_CARDS[k],
    image: CARD_IMAGES.sabotages?.[k],
  };
});

const buildFallbackCollection = () => {
  const cards = Object.values(FALLBACK_CARDS);

  return {
    Heroes: cards.filter(c => c._type === 'Hero'),
    Publics: cards.filter(c => c._type === 'Public'),
    Sabotages: cards.filter(c => c._type === 'Sabotage'),
  };
};

const DeckBuilderScreen = ({ route, navigation }) => {
  const userId = route.params?.userId || null;

  const [collection, setCollection] = useState(buildFallbackCollection());
  const [loading, setLoading] = useState(true);
  const [deck, setDeck] = useState([]);
  const [deckName, setDeckName] = useState('Meu Espetáculo');
  const [deckId, setDeckId] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [savedDecks, setSavedDecks] = useState([]);
  const [showSavedDecks, setShowSavedDecks] = useState(false);
  const [equippedDeckId, setEquippedDeckId] = useState(null);
  const [equippedDeckIdP2, setEquippedDeckIdP2] = useState(null);
  const [equipTarget, setEquipTarget] = useState('p1');
  const [selectedSavedDeckId, setSelectedSavedDeckId] = useState(null);
  const [renamingDeckId, setRenamingDeckId] = useState(null);
  const [renameInput, setRenameInput] = useState('');
  const [previewCard, setPreviewCard] = useState(null);

  const { width: winW, height: winH } = useWindowDimensions();
  const stacked = winW < 560;

  const zoomScale = Math.max(
    1.2,
    Math.min(2.4, Math.min((winH * 0.52) / V(169), (winW * 0.8) / 130))
  );

  useEffect(() => {
    fetchCards();
    loadSavedDecks();
    loadEquippedInfo();
  }, []);

  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      loadSavedDecks();
      loadEquippedInfo();
    });

    return unsub;
  }, [navigation]);

  const loadEquippedInfo = async () => {
    try {
      const saved = await AsyncStorage.getItem(EQUIPPED_DECK_KEY);

      if (saved) {
        const eq = JSON.parse(saved);
        setEquippedDeckId(eq.id);
      }

      const savedP2 = await AsyncStorage.getItem(EQUIPPED_DECK_KEY_P2);

      if (savedP2) {
        const eq = JSON.parse(savedP2);
        setEquippedDeckIdP2(eq.id);
      }

      const remoteDecks = await listMyDecks();
      const equipped = remoteDecks.find(d => d.equipped);

      if (equipped) {
        setEquippedDeckId(equipped.id);
      }
    } catch (e) {
      console.error('Erro ao carregar baralho equipado:', e);
    }
  };

  // Cartas carregadas diretamente do Supabase.
  const fetchCards = async () => {
    try {
      const data = await loadCards();

      const heroes = data.heroes.map(c => ({
        ...c,
        image: CARD_IMAGES.herois?.[c.id] || c.image,
      }));

      const publics = data.publics.map(c => ({
        ...c,
        bonusF: c.f,
        bonusC: c.c,
        bonusI: c.i,
        bonusT: c.t,
        image: CARD_IMAGES.public?.[c.id],
      }));

      const sabotages = data.sabotages.map(c => ({
        ...c,
        image: CARD_IMAGES.sabotages?.[c.id] || c.image,
      }));

      setCollection({
        Heroes: heroes,
        Publics: publics,
        Sabotages: sabotages,
      });
    } catch (err) {
      console.error('Erro ao carregar cartas do Supabase:', err);

      Alert.alert(
        'Erro',
        'Não foi possível carregar as cartas do Supabase.'
      );
    } finally {
      setLoading(false);
    }
  };

  const getCardId = c => c.id || c.cardId || c.Id;

  // Regras do deck:
  // Máximo 45 cartas.
  // Máximo 5 heróis, sem repetir.
  // Máximo 10 sabotagens, até 2 cópias.
  // Públicos: restante, até 2 cópias.
  const addCard = card => {
    const cardType =
      card._type === 'Hero' || card.type === 'Hero'
        ? 'Hero'
        : card._type === 'Sabotage' || card.type === 'Sabotage'
          ? 'Sabotage'
          : 'Public';

    const copies = deck.filter(
      c => getCardId(c) === getCardId(card)
    ).length;

    if (deck.length >= 45) {
      Alert.alert('Limite', 'Máximo 45 cartas');
      return;
    }

    if (cardType === 'Hero' && copies >= 1) {
      Alert.alert('Limite', 'Heróis não podem repetir');
      return;
    }

    if (cardType !== 'Hero' && copies >= 2) {
      Alert.alert('Limite', 'Máximo 2 cópias da mesma carta');
      return;
    }

    if (
      cardType === 'Hero' &&
      deck.filter(c => (c._type || c.type) === 'Hero').length >= 5
    ) {
      Alert.alert('Limite', 'Máximo 5 heróis');
      return;
    }

    if (
      cardType === 'Sabotage' &&
      deck.filter(c => (c._type || c.type) === 'Sabotage').length >= 10
    ) {
      Alert.alert('Limite', 'Máximo 10 sabotagens');
      return;
    }

    setDeck(prev => [...prev, card]);
  };

  const removeCard = idx => {
    setDeck(prev => prev.filter((_, i) => i !== idx));
  };

  // Lista os baralhos da conta autenticada no Supabase.
  const loadSavedDecks = async () => {
    try {
      const decks = await listMyDecks();
      setSavedDecks(decks);
    } catch (e) {
      console.error('Erro ao carregar baralhos:', e);
      Alert.alert(
        'Erro',
        'Não foi possível carregar seus baralhos.'
      );
    }
  };

  // Salva ou atualiza um baralho no Supabase.
  const saveDeck = async () => {
    if (deck.length === 0) {
      Alert.alert('Vazio', 'Adicione cartas ao deck');
      return;
    }

    if (!deckName.trim()) {
      Alert.alert('Nome inválido', 'Digite um nome para o deck.');
      return;
    }

    try {
      setLoading(true);

      const existing = deckId &&
        savedDecks.some(d => d.id === deckId);

      const result = await saveDeckRemote(
        deckName.trim(),
        deck,
        false,
        existing ? deckId : null
      );

      setDeckId(result.Id);

      await loadSavedDecks();

      Alert.alert(
        'Salvo!',
        `Deck "${deckName}" salvo (${deck.length} cartas).`
      );
    } catch (e) {
      console.error('Erro ao salvar deck:', e);

      Alert.alert(
        'Erro',
        e.message || 'Não foi possível salvar o deck.'
      );
    } finally {
      setLoading(false);
    }
  };

  const clearDeck = () => {
    setDeck([]);
    setDeckName('Meu Espetáculo');
    setDeckId(null);
  };

  // P1 é salvo na conta Supabase.
  // P2 permanece local para o modo contra a máquina.
  const equipDeck = async () => {
    if (deck.length === 0) {
      Alert.alert('Vazio', 'Adicione cartas ao deck primeiro');
      return;
    }

    if (!deckName.trim()) {
      Alert.alert('Nome inválido', 'Digite um nome para o deck.');
      return;
    }

    const deckData = {
      id: deckId,
      name: deckName,
      cards: deck,
    };

    try {
      if (equipTarget === 'p2') {
        await AsyncStorage.setItem(
          EQUIPPED_DECK_KEY_P2,
          JSON.stringify(deckData)
        );

        setEquippedDeckIdP2(deckId || 'local-p2');

        Alert.alert(
          'Equipado!',
          `Deck "${deckName}" equipado para Jogador 2.`
        );

        return;
      }

      setLoading(true);

      const existing = deckId &&
        savedDecks.some(d => d.id === deckId);

      const saved = await saveDeckRemote(
        deckName.trim(),
        deck,
        false,
        existing ? deckId : null
      );

      await equipDeckRemote(saved.Id);

      const equippedData = {
        ...deckData,
        id: saved.Id,
      };

      await AsyncStorage.setItem(
        EQUIPPED_DECK_KEY,
        JSON.stringify(equippedData)
      );

      setDeckId(saved.Id);
      setEquippedDeckId(saved.Id);

      await loadSavedDecks();

      Alert.alert(
        'Equipado!',
        `Deck "${deckName}" equipado para Jogador 1.`
      );
    } catch (e) {
      console.error('Erro ao equipar deck:', e);

      Alert.alert(
        'Erro',
        e.message || 'Falha ao equipar deck.'
      );
    } finally {
      setLoading(false);
    }
  };

  // Reconstrói as cartas a partir dos IDs vindos do Supabase.
  const loadDeck = saved => {
    const cards = (saved.cardIds || [])
      .map(id => allCards.find(c => getCardId(c) === id))
      .filter(Boolean);

    if (cards.length === 0) {
      Alert.alert('Vazio', 'Nenhuma carta encontrada');
      return;
    }

    setDeck(cards);
    setDeckName(saved.name);
    setDeckId(saved.id);
    setShowSavedDecks(false);
    setSelectedSavedDeckId(null);
  };

  // Renomeia diretamente no Supabase.
  const renameSavedDeck = async sd => {
    const newName = renameInput.trim();

    if (!newName) {
      Alert.alert('Nome inválido', 'Digite um nome para o deck.');
      return;
    }

    try {
      await renameDeckRemote(sd.id, newName);

      setSavedDecks(prev =>
        prev.map(d =>
          d.id === sd.id ? { ...d, name: newName } : d
        )
      );

      if (deckId === sd.id) {
        setDeckName(newName);
      }

      setRenamingDeckId(null);
      setRenameInput('');

      Alert.alert('Atualizado', 'Nome do deck alterado.');
    } catch (e) {
      console.error('Erro ao renomear:', e);

      Alert.alert(
        'Erro',
        e.message || 'Não foi possível renomear.'
      );
    }
  };

  // Exclui diretamente do Supabase.
  const deleteSavedDeck = async sd => {
    try {
      await deleteDeckRemote(sd.id);

      setSavedDecks(prev =>
        prev.filter(d => d.id !== sd.id)
      );

      if (selectedSavedDeckId === sd.id) {
        setSelectedSavedDeckId(null);
      }

      if (deckId === sd.id) {
        setDeckId(null);
      }

      if (equippedDeckId === sd.id) {
        setEquippedDeckId(null);
        await AsyncStorage.removeItem(EQUIPPED_DECK_KEY);
      }

      Alert.alert(
        'Excluído',
        `Deck "${sd.name}" excluído.`
      );
    } catch (e) {
      console.error('Erro ao excluir deck:', e);

      Alert.alert(
        'Erro',
        e.message || 'Não foi possível excluir.'
      );
    }
  };

  const navigateToGame = () => {
    if (deck.length === 0) {
      Alert.alert('Deck vazio', 'Monte um deck antes de jogar');
      return;
    }

    const heroCount = deck.filter(
      c => (c._type || c.type) === 'Hero'
    ).length;

    if (heroCount < 1) {
      Alert.alert('Sem heróis', 'Adicione pelo menos 1 herói ao deck');
      return;
    }

    navigation.navigate('PreGame', {
      mode: 'AI',
      matchId: `match-${Date.now()}`,
      opponent: 'A Máquina',
      playerName: 'Artista',
      deckCards: deck,
      userId,
    });
  };

  const typeIcon = c => {
    const t = c._type || c.type;

    if (t === 'Hero' || t === 0) return '🤡';
    if (t === 'Public' || t === 1 || t === 'Audience') return '🎟️';

    return '🎭';
  };

  const allCards = [
    ...collection.Heroes,
    ...collection.Publics,
    ...collection.Sabotages,
  ];

  const filteredCards = activeTab === 'all'
    ? allCards
    : activeTab === 'hero'
      ? collection.Heroes
      : activeTab === 'audience'
        ? collection.Publics
        : collection.Sabotages;

  const typeCounts = {
    hero: collection.Heroes.length,
    audience: collection.Publics.length,
    sabotage: collection.Sabotages.length,
  };

  // Cria um deck automático.
  const createAutoDeck = () => {
    const shuffled = [...allCards].sort(() => Math.random() - 0.5);

    const heroes = shuffled
      .filter(c => (c._type || c.type) === 'Hero')
      .slice(0, 5);

    const sabotages = shuffled
      .filter(c => (c._type || c.type) === 'Sabotage')
      .slice(0, 10);

    const remaining = 45 - heroes.length - sabotages.length;

    const auds = shuffled
      .filter(c => (c._type || c.type) === 'Public')
      .slice(0, remaining);

    setDeck([...heroes, ...sabotages, ...auds].slice(0, 45));
    setDeckId(null);
    setDeckName('Meu Espetáculo');
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator
          size="large"
          color={COLORS.secondary}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backBtn}>⬅</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>🎪 Deck Espetáculo</Text>

        <TouchableOpacity
          style={styles.playBtn}
          onPress={navigateToGame}
        >
          <Text style={styles.playBtnText}>▶ Jogar</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.body, stacked && styles.bodyStacked]}>
        {/* LEFT: Deck settings + deck list */}
        <View style={[styles.leftPanel, stacked && styles.leftPanelStacked]}>
          <View style={styles.deckNameRow}>
            <TextInput
              style={styles.deckNameInput}
              value={deckName}
              onChangeText={setDeckName}
              placeholderTextColor="#666"
            />

            {equippedDeckId === deckId && (
              <Text style={styles.equippedBadge}>✅ Equipado P1</Text>
            )}

            {equippedDeckIdP2 === deckId && (
              <Text style={styles.equippedBadge}>✅ Equipado P2</Text>
            )}
          </View>

          {/* Selecionar jogador */}
          <View style={styles.equipTargetSelector}>
            <Text style={styles.selectorLabel}>Equipar para:</Text>

            <View style={styles.selectorButtons}>
              <TouchableOpacity
                style={[
                  styles.selectorBtn,
                  equipTarget === 'p1' && styles.selectorBtnActive,
                ]}
                onPress={() => setEquipTarget('p1')}
              >
                <Text
                  style={[
                    styles.selectorBtnText,
                    equipTarget === 'p1' && styles.selectorBtnTextActive,
                  ]}
                >
                  👤 Jogador 1
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.selectorBtn,
                  equipTarget === 'p2' && styles.selectorBtnActive,
                ]}
                onPress={() => setEquipTarget('p2')}
              >
                <Text
                  style={[
                    styles.selectorBtnText,
                    equipTarget === 'p2' && styles.selectorBtnTextActive,
                  ]}
                >
                  🤖 Jogador 2
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.deckActions}>
            <TouchableOpacity style={styles.saveBtn} onPress={saveDeck}>
              <Text style={styles.saveBtnText}>💾 Salvar</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.equipBtn} onPress={equipDeck}>
              <Text style={styles.equipBtnText}>⚔ Equipar</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.deckActions}>
            <TouchableOpacity style={styles.delBtn} onPress={clearDeck}>
              <Text style={styles.delBtnText}>🗑 Limpar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.deckListBtn}
              onPress={() => {
                loadSavedDecks();
                setShowSavedDecks(!showSavedDecks);
              }}
            >
              <Text style={styles.deckListBtnText}>📂 Decks</Text>
            </TouchableOpacity>
          </View>

          {showSavedDecks && (
            <View style={styles.savedDecksBox}>
              <Text style={styles.sectionLabel}>
                Toque nos ícones para ações
              </Text>

              {savedDecks.length === 0 ? (
                <Text style={styles.emptyDeck}>
                  Nenhum deck salvo.
                </Text>
              ) : (
                <ScrollView
                  style={styles.savedDecksList}
                  scrollEnabled
                >
                  {savedDecks.map(sd => (
                    <View key={sd.id} style={styles.savedDeckRowFlat}>
                      <Text style={styles.savedDeckName} numberOfLines={1}>
                        {sd.id === equippedDeckId ? '✅ ' : ''}
                        {sd.name}
                      </Text>

                      <Text style={styles.savedDeckCount}>
                        {sd.cardIds.length}
                      </Text>

                      <View style={styles.sdActionRow}>
                        <TouchableOpacity
                          style={styles.sdActionBtn}
                          onPress={() => loadDeck(sd)}
                        >
                          <Text style={styles.sdActionText}>▶</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.sdActionBtn}
                          onPress={() => {
                            setRenameInput(sd.name);
                            setRenamingDeckId(sd.id);
                          }}
                        >
                          <Text style={styles.sdActionText}>✏</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[
                            styles.sdActionBtn,
                            styles.sdActionDanger,
                          ]}
                          onPress={() => deleteSavedDeck(sd)}
                        >
                          <Text style={styles.sdActionDangerText}>🗑</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </ScrollView>
              )}

              {renamingDeckId && (
                <View style={styles.renameRow}>
                  <TextInput
                    style={styles.renameInput}
                    value={renameInput}
                    onChangeText={setRenameInput}
                    placeholderTextColor="#666"
                  />

                  <TouchableOpacity
                    style={styles.renameConfirmBtn}
                    onPress={() => {
                      const sd = savedDecks.find(
                        d => d.id === renamingDeckId
                      );

                      if (sd) renameSavedDeck(sd);
                    }}
                  >
                    <Text style={styles.renameConfirmText}>OK</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.renameConfirmBtn}
                    onPress={() => {
                      setRenamingDeckId(null);
                      setRenameInput('');
                    }}
                  >
                    <Text style={styles.renameConfirmText}>✕</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          <View style={styles.prebuiltRow}>
            <TouchableOpacity
              style={styles.prebuiltBtn}
              onPress={createAutoDeck}
            >
              <Text style={styles.prebuiltText}>🎲 Auto Deck</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionLabel}>
            Cartas no Deck ({deck.length}/45)
          </Text>

          <ScrollView
            style={[styles.deckList, stacked && styles.deckListStacked]}
            showsVerticalScrollIndicator
          >
            {deck.length === 0 ? (
              <Text style={styles.emptyDeck}>Nenhuma carta ainda</Text>
            ) : (
              deck.map((c, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.miniCard}
                  onPress={() => removeCard(i)}
                  onLongPress={() => setPreviewCard(c)}
                  delayLongPress={400}
                >
                  <Text style={styles.miniIcon}>{typeIcon(c)}</Text>

                  <Text style={styles.miniName} numberOfLines={1}>
                    {c.name || c.cardName}
                  </Text>

                  <Text style={styles.miniRemove}>✕</Text>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </View>

        {/* RIGHT: Card browser */}
        <View style={styles.rightPanel}>
          <View style={styles.tabsRow}>
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'all' && styles.tabActive]}
              onPress={() => setActiveTab('all')}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'all' && styles.tabTextActive,
                ]}
              >
                Todas ({allCards.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'hero' && styles.tabActive]}
              onPress={() => setActiveTab('hero')}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'hero' && styles.tabTextActive,
                ]}
              >
                Heróis ({typeCounts.hero})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.tabBtn,
                activeTab === 'audience' && styles.tabActive,
              ]}
              onPress={() => setActiveTab('audience')}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'audience' && styles.tabTextActive,
                ]}
              >
                Público ({typeCounts.audience})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.tabBtn,
                activeTab === 'sabotage' && styles.tabActive,
              ]}
              onPress={() => setActiveTab('sabotage')}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'sabotage' && styles.tabTextActive,
                ]}
              >
                Sabotagens ({typeCounts.sabotage})
              </Text>
            </TouchableOpacity>
          </View>

          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="🔍 Buscar carta pelo nome..."
            placeholderTextColor="#555"
          />

          <ScrollView
            style={styles.cardGrid}
            contentContainerStyle={styles.cardGridInner}
          >
            {filteredCards
              .filter(c =>
                !searchQuery ||
                (c.name || '').toLowerCase().includes(searchQuery.toLowerCase())
              )
              .map(card => (
                <TouchableOpacity
                  key={card.id}
                  style={styles.cardWrap}
                  onPress={() => addCard(card)}
                  onLongPress={() => setPreviewCard(card)}
                  delayLongPress={400}
                >
                  <Card
                    title={card.name}
                    type={card._type}
                    description={card.description || card.fx}
                    attributes={
                      card._type === 'Hero'
                        ? {
                            fame: card.fame,
                            charisma: card.charisma,
                            improv: card.improv,
                            technique: card.technique,
                          }
                        : card._type === 'Public'
                          ? {
                              bonusF: card.bonusF,
                              bonusC: card.bonusC,
                              bonusI: card.bonusI,
                              bonusT: card.bonusT,
                            }
                          : card._type === 'Sabotage'
                            ? getStatDelta(card.id)
                            : null
                    }
                    heroClass={card.class}
                    image={
                      card.image ||
                      (card._type === 'Hero'
                        ? CARD_IMAGES.herois?.[card.id]
                        : card._type === 'Public'
                          ? CARD_IMAGES.public?.[card.id]
                          : CARD_IMAGES.sabotages?.[card.id])
                    }
                  />

                  <Text style={styles.addHint}>+</Text>
                </TouchableOpacity>
              ))}
          </ScrollView>
        </View>
      </View>

      {/* Card preview modal */}
      <Modal
        visible={!!previewCard}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewCard(null)}
      >
        <TouchableOpacity
          style={styles.previewOverlay}
          activeOpacity={1}
          onPress={() => setPreviewCard(null)}
        >
          <TouchableOpacity activeOpacity={1}>
            {previewCard && (
              <View style={styles.previewBox}>
                <View
                  style={[
                    styles.previewScale,
                    {
                      transform: [{ scale: zoomScale }],
                      marginBottom:
                        Math.round(V(169) * (zoomScale - 1)) + 24,
                    },
                  ]}
                >
                  <Card
                    title={previewCard.name}
                    type={previewCard._type}
                    description={previewCard.description || previewCard.fx}
                    attributes={
                      previewCard._type === 'Hero'
                        ? {
                            fame: previewCard.fame,
                            charisma: previewCard.charisma,
                            improv: previewCard.improv,
                            technique: previewCard.technique,
                          }
                        : previewCard._type === 'Public'
                          ? {
                              bonusF: previewCard.bonusF,
                              bonusC: previewCard.bonusC,
                              bonusI: previewCard.bonusI,
                              bonusT: previewCard.bonusT,
                            }
                          : previewCard._type === 'Sabotage'
                            ? getStatDelta(previewCard.id)
                            : null
                    }
                    heroClass={previewCard.class}
                    image={
                      previewCard.image ||
                      (previewCard._type === 'Hero'
                        ? CARD_IMAGES.herois?.[previewCard.id]
                        : previewCard._type === 'Public'
                          ? CARD_IMAGES.public?.[previewCard.id]
                          : CARD_IMAGES.sabotages?.[previewCard.id])
                    }
                    nameLines={3}
                    attrScale={0.9}
                    fullDesc
                  />
                </View>

                <Text style={styles.previewHint}>
                  Toque para fechar
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: V(8),
    paddingHorizontal: S(10),
    backgroundColor: '#1a0e14',
    borderBottomWidth: 1,
    borderBottomColor: '#3a2a3a',
  },

  backBtn: {
    color: '#d8b4fe',
    fontSize: S(18),
    paddingHorizontal: S(4),
  },

  headerTitle: {
    color: '#d8b4fe',
    fontSize: S(15),
    fontWeight: 'bold',
    letterSpacing: 1,
  },

  playBtn: {
    backgroundColor: '#5a2a5a',
    paddingHorizontal: S(12),
    paddingVertical: V(6),
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#d8b4fe',
  },

  playBtnText: {
    color: '#d8b4fe',
    fontWeight: 'bold',
    fontSize: S(13),
  },

  body: {
    flex: 1,
    flexDirection: 'row',
    padding: S(6),
    gap: S(6),
    ...(IS_DESKTOP
      ? { width: '100%', maxWidth: 1200, alignSelf: 'center' }
      : null),
  },

  bodyStacked: {
    flexDirection: 'column',
    overflow: 'hidden',
  },

  leftPanel: {
    width: '42%',
    minWidth: S(150),
    maxWidth: 240,
    gap: S(6),
  },

  leftPanelStacked: {
    width: '100%',
    minWidth: 0,
    maxWidth: 9999,
  },

  deckListStacked: {
    maxHeight: 150,
    flex: 0,
  },

  deckNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S(4),
  },

  deckNameInput: {
    flex: 1,
    backgroundColor: '#1a0e14',
    borderWidth: 1,
    borderColor: '#3a2a3a',
    borderRadius: 6,
    padding: V(8),
    color: '#ddd',
    fontSize: S(13),
    fontWeight: 'bold',
  },

  equippedBadge: {
    color: '#4ade80',
    fontSize: S(10),
    fontWeight: 'bold',
  },

  deckActions: {
    flexDirection: 'row',
    gap: S(4),
  },

  saveBtn: {
    flex: 1,
    backgroundColor: '#2a1a2a',
    borderWidth: 1,
    borderColor: '#d8b4fe',
    borderRadius: 6,
    paddingVertical: V(8),
    alignItems: 'center',
  },

  saveBtnText: {
    color: '#d8b4fe',
    fontWeight: 'bold',
    fontSize: S(12),
  },

  equipBtn: {
    flex: 1,
    backgroundColor: '#1a2a1a',
    borderWidth: 1,
    borderColor: '#4ade80',
    borderRadius: 6,
    paddingVertical: V(8),
    alignItems: 'center',
  },

  equipBtnText: {
    color: '#4ade80',
    fontWeight: 'bold',
    fontSize: S(12),
  },

  delBtn: {
    flex: 1,
    backgroundColor: '#2a1a1a',
    borderWidth: 1,
    borderColor: '#a44',
    borderRadius: 6,
    paddingVertical: V(8),
    alignItems: 'center',
  },

  delBtnText: {
    color: '#f66',
    fontWeight: 'bold',
    fontSize: S(12),
  },

  deckListBtn: {
    flex: 1,
    backgroundColor: '#1a1a2a',
    borderWidth: 1,
    borderColor: '#60a5fa',
    borderRadius: 6,
    paddingVertical: V(8),
    alignItems: 'center',
  },

  deckListBtnText: {
    color: '#60a5fa',
    fontWeight: 'bold',
    fontSize: S(12),
  },

  equipTargetSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S(8),
    marginVertical: 4,
    paddingVertical: 4,
  },

  selectorLabel: {
    color: '#b8a',
    fontSize: S(11),
    fontWeight: 'bold',
    flexShrink: 1,
  },

  selectorButtons: {
    flexDirection: 'row',
    gap: S(6),
    flex: 1,
  },

  selectorBtn: {
    flex: 1,
    paddingVertical: V(6),
    paddingHorizontal: S(8),
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#3a2a3a',
    backgroundColor: 'rgba(255,255,255,0.03)',
    alignItems: 'center',
  },

  selectorBtnActive: {
    backgroundColor: '#1a2a1a',
    borderColor: '#4ade80',
  },

  selectorBtnText: {
    color: '#888',
    fontSize: S(10),
    fontWeight: 'bold',
    textAlign: 'center',
  },

  selectorBtnTextActive: {
    color: '#4ade80',
  },

  savedDecksBox: {
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#3a2a3a',
    padding: 4,
    maxHeight: V(220),
  },

  savedDecksList: {
    maxHeight: V(200),
  },

  savedDeckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#2a1a2a',
    borderRadius: 4,
  },

  savedDeckRowSelected: {
    backgroundColor: 'rgba(216,180,254,0.1)',
    borderColor: '#d8b4fe',
  },

  savedDeckRowFlat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#2a1a2a',
  },

  savedDeckName: {
    flex: 1,
    color: '#ccc',
    fontSize: S(11),
  },

  savedDeckCount: {
    color: '#888',
    fontSize: S(10),
    width: 20,
    textAlign: 'right',
  },

  savedDeckActions: {
    flexDirection: 'row',
    gap: 4,
    paddingVertical: 4,
    paddingLeft: 4,
  },

  sdActionRow: {
    flexDirection: 'row',
    gap: 2,
  },

  sdActionBtn: {
    backgroundColor: '#2a1a2a',
    borderWidth: 1,
    borderColor: '#5a3a5a',
    borderRadius: 4,
    paddingHorizontal: S(7),
    paddingVertical: 4,
    minWidth: S(30),
    alignItems: 'center',
  },

  sdActionText: {
    color: '#d8b4fe',
    fontSize: S(11),
    fontWeight: 'bold',
  },

  sdActionDanger: {
    borderColor: '#a44',
  },

  sdActionDangerText: {
    color: '#f66',
    fontSize: S(11),
    fontWeight: 'bold',
  },

  renameRow: {
    flexDirection: 'row',
    gap: 4,
    paddingVertical: 4,
    paddingLeft: 4,
    alignItems: 'center',
  },

  renameInput: {
    flex: 1,
    backgroundColor: '#1a0e14',
    borderWidth: 1,
    borderColor: '#3a2a3a',
    borderRadius: 4,
    padding: 4,
    color: '#ddd',
    fontSize: S(11),
  },

  renameConfirmBtn: {
    backgroundColor: '#1a2a1a',
    borderWidth: 1,
    borderColor: '#4ade80',
    borderRadius: 4,
    paddingHorizontal: S(11),
    justifyContent: 'center',
  },

  renameConfirmText: {
    color: '#4ade80',
    fontWeight: 'bold',
    fontSize: S(12),
  },

  sectionLabel: {
    color: '#b8a',
    fontSize: S(11),
    fontWeight: 'bold',
    marginTop: 4,
  },

  prebuiltRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },

  prebuiltBtn: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: '#3a2a3a',
    borderRadius: 4,
    paddingVertical: 4,
    paddingHorizontal: S(8),
  },

  prebuiltText: {
    color: '#b8a',
    fontSize: S(10),
  },

  deckList: {
    flex: 1,
    minHeight: 100,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#3a2a3a',
    padding: 4,
  },

  emptyDeck: {
    color: '#555',
    fontStyle: 'italic',
    fontSize: S(11),
    textAlign: 'center',
    marginTop: 20,
  },

  miniCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 4,
    padding: 4,
    marginBottom: 2,
  },

  miniIcon: {
    fontSize: S(14),
  },

  miniName: {
    flex: 1,
    color: '#ccc',
    fontSize: S(11),
    flexShrink: 1,
  },

  miniRemove: {
    color: '#f66',
    fontWeight: 'bold',
    fontSize: S(13),
    paddingHorizontal: S(6),
  },

  rightPanel: {
    flex: 1,
    gap: S(6),
    minWidth: 0,
  },

  tabsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },

  tabBtn: {
    paddingVertical: V(6),
    paddingHorizontal: S(10),
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#3a2a3a',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },

  tabActive: {
    backgroundColor: '#3a2a3a',
    borderColor: '#d8b4fe',
  },

  tabText: {
    color: '#888',
    fontSize: S(11),
    fontWeight: 'bold',
  },

  tabTextActive: {
    color: '#d8b4fe',
  },

  searchInput: {
    backgroundColor: '#1a0e14',
    borderWidth: 1,
    borderColor: '#3a2a3a',
    borderRadius: 6,
    padding: V(8),
    color: '#ccc',
    fontSize: S(12),
    marginBottom: 4,
  },

  equipToggleRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
    marginTop: 4,
  },

  equipToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: V(8),
    paddingHorizontal: S(10),
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#3a2a3a',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },

  equipToggleBtnActive: {
    backgroundColor: '#3a2a3a',
    borderColor: '#d8b4fe',
  },

  equipToggleText: {
    color: '#888',
    fontSize: S(11),
    fontWeight: 'bold',
  },

  equipToggleTextActive: {
    color: '#d8b4fe',
  },

  cardGrid: {
    flex: 1,
  },

  cardGridInner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: S(6),
    paddingBottom: 20,
    justifyContent: 'center',
  },

  cardWrap: {
    position: 'relative',
  },

  addHint: {
    position: 'absolute',
    top: S(4),
    right: S(4),
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 10,
    width: S(20),
    height: S(20),
    textAlign: 'center',
    lineHeight: S(20),
    color: '#d8b4fe',
    fontWeight: 'bold',
    fontSize: S(14),
    overflow: 'hidden',
  },

  previewOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.85)',
  },

  previewBox: {
    alignItems: 'center',
    padding: 8,
  },

  previewScale: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  previewHint: {
    color: '#888',
    fontSize: S(12),
    marginTop: 12,
    textAlign: 'center',
  },
});

export default DeckBuilderScreen;

