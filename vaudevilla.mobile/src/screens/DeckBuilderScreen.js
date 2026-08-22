import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator, Modal, Dimensions, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS } from '../theme/theme';
import Card from '../components/Card';
import { API_CARDS_URL, API_DECKS_URL } from '../config';
import { CARD_IMAGES } from '../constants/cardImages';
import HEROES from '../data/heroes';
import PUBLICS from '../data/audiences';
import { EVENT_CARDS } from '../data/events';
import { getStatDelta } from '../constants/eventEffects';
import { S, V, IS_DESKTOP } from '../utils/responsive';

const EQUIPPED_DECK_KEY = '@vaudevilla:equipped_deck';
const EQUIPPED_DECK_KEY_P2 = '@vaudevilla:equipped_deck_p2';
const SAVED_DECKS_KEY = '@vaudevilla:saved_decks';

const FALLBACK_CARDS = {};
Object.keys(HEROES).forEach(k => { FALLBACK_CARDS[k] = { ...HEROES[k], image: CARD_IMAGES.herois?.[k] }; });
Object.keys(PUBLICS).forEach(k => { FALLBACK_CARDS[k] = { ...PUBLICS[k], image: CARD_IMAGES.public?.[k] }; });
Object.keys(EVENT_CARDS).forEach(k => { FALLBACK_CARDS[k] = { ...EVENT_CARDS[k], image: CARD_IMAGES.events?.[k] }; });


const buildFallbackCollection = () => {
  const cards = Object.values(FALLBACK_CARDS);
  return {
    Heroes: cards.filter(c => c._type === 'Hero'),
    Publics: cards.filter(c => c._type === 'Public'),
    Events: cards.filter(c => c._type === 'Event'),
  };
};

const DeckBuilderScreen = ({ route, navigation }) => {
  const userId = route.params?.userId || null;
  const [collection, setCollection] = useState(buildFallbackCollection());
  const [loading, setLoading] = useState(true);
  const [deck, setDeck] = useState([]);
  const [deckName, setDeckName] = useState('Meu Espetáculo');
  const [deckId, setDeckId] = useState(Date.now().toString());
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [savedDecks, setSavedDecks] = useState([]);
  const [showSavedDecks, setShowSavedDecks] = useState(false);
  const [equippedDeckId, setEquippedDeckId] = useState(null);
  const [equippedDeckIdP2, setEquippedDeckIdP2] = useState(null);
  const [equipTarget, setEquipTarget] = useState('p1'); // 'p1' ou 'p2'
  const [selectedSavedDeckId, setSelectedSavedDeckId] = useState(null);
  const [renamingDeckId, setRenamingDeckId] = useState(null);
  const [renameInput, setRenameInput] = useState('');
  const [previewCard, setPreviewCard] = useState(null);
  const { width: winW } = useWindowDimensions();
  const stacked = winW < 560;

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
    } catch (e) {}
  };

  const fetchCards = async () => {
    try {
      const res = await fetch(API_CARDS_URL);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const heroes = (data.heroes || []).map(c => ({ ...c, _type: 'Hero', image: CARD_IMAGES.herois?.[c.id] }));
      const publics = (data.publics || []).map(c => ({ ...c, _type: 'Public', image: CARD_IMAGES.public?.[c.id] }));
      const events = (data.events || []).map(c => ({ ...c, _type: 'Event', image: CARD_IMAGES.events?.[c.id] }));
      if (heroes.length || publics.length || events.length) {
        setCollection({ Heroes: heroes, Publics: publics, Events: events });
      }
    } catch (err) {
      console.warn('Falha ao carregar cartas da API, usando fallback:', err);
    }
    setLoading(false);
  };

  const getCardId = (c) => c.id || c.cardId;

  const addCard = (card) => {
    if (deck.length >= 30) { Alert.alert('Limite', 'Máximo 30 cartas'); return; }
    if (deck.filter(c => getCardId(c) === getCardId(card)).length >= 2) { Alert.alert('Limite', 'Máximo 2 cópias da mesma carta'); return; }
    const cardType = card._type === 'Hero' || card.type === 'Hero' ? 'Hero' : card._type === 'Event' || card.type === 'Event' ? 'Event' : 'Public';
    if (cardType === 'Hero' && deck.filter(c => (c._type || c.type) === 'Hero').length >= 5) { Alert.alert('Limite', 'Máximo 5 heróis'); return; }
    if (cardType === 'Event' && deck.filter(c => (c._type || c.type) === 'Event').length >= 10) { Alert.alert('Limite', 'Máximo 10 eventos'); return; }
    setDeck([...deck, card]);
  };

  const removeCard = (idx) => setDeck(deck.filter((_, i) => i !== idx));

  const loadSavedDecks = async () => {
    try {
      const saved = await AsyncStorage.getItem(SAVED_DECKS_KEY);
      if (saved) setSavedDecks(JSON.parse(saved));
    } catch (e) {}
  };

  const persistSavedDecks = async (decks) => {
    try {
      await AsyncStorage.setItem(SAVED_DECKS_KEY, JSON.stringify(decks));
    } catch (e) { console.error('persistSavedDecks error:', e); }
  };

  const saveDeck = async () => {
    if (deck.length === 0) { Alert.alert('Vazio', 'Adicione cartas ao deck'); return; }
    setLoading(true);
    const cardIds = deck.map(getCardId);
    const entry = { id: deckId, name: deckName, cardIds };
    const updated = [...savedDecks.filter(d => d.id !== deckId), entry];
    setSavedDecks(updated);
    await persistSavedDecks(updated);

    if (userId) {
      try {
        const res = await fetch(API_DECKS_URL, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, name: deckName, cardIds })
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.id && data.id !== deckId) {
            const reEntry = { id: data.id, name: deckName, cardIds };
            const reUpdated = [...savedDecks.filter(d => d.id !== deckId), reEntry];
            setSavedDecks(reUpdated);
            await persistSavedDecks(reUpdated);
            setDeckId(data.id);
          }
        }
      } catch (e) {}
    }
    Alert.alert('Salvo!', `Deck "${deckName}" salvo (${deck.length} cartas)`);
    setLoading(false);
  };

  const clearDeck = () => {
    setDeck([]);
    setDeckId(Date.now().toString());
  };

  const equipDeck = async () => {
    if (deck.length === 0) { Alert.alert('Vazio', 'Adicione cartas ao deck primeiro'); return; }
    const deckData = { id: deckId, name: deckName, cards: deck };
    try {
      if (equipTarget === 'p1') {
        await AsyncStorage.setItem(EQUIPPED_DECK_KEY, JSON.stringify(deckData));
        setEquippedDeckId(deckId);
      } else {
        await AsyncStorage.setItem(EQUIPPED_DECK_KEY_P2, JSON.stringify(deckData));
        setEquippedDeckIdP2(deckId);
      }
      Alert.alert('Equipado!', `Deck "${deckName}" equipado para ${equipTarget === 'p1' ? 'Jogador 1' : 'Jogador 2'}`);
    } catch (e) { Alert.alert('Erro', 'Falha ao equipar deck'); }
  };

  const loadDeck = (saved) => {
    const cards = saved.cardIds.map(id => allCards.find(c => c.id === id)).filter(Boolean);
    if (cards.length === 0) { Alert.alert('Vazio', 'Nenhuma carta encontrada'); return; }
    setDeck(cards);
    setDeckName(saved.name);
    setDeckId(saved.id);
    setShowSavedDecks(false);
    setSelectedSavedDeckId(null);
  };

  const renameSavedDeck = async (sd) => {
    const newName = renameInput.trim();
    if (!newName) return;
    const raw = await AsyncStorage.getItem(SAVED_DECKS_KEY);
    let list = [];
    try { list = raw ? JSON.parse(raw) : []; } catch (e) { list = savedDecks; }
    const updated = list.map(d => d.id === sd.id ? { ...d, name: newName } : d);
    setSavedDecks(updated);
    await persistSavedDecks(updated);
    setRenamingDeckId(null);
    setRenameInput('');
  };

  const deleteSavedDeck = (sd) => {
    console.log('deleteSavedDeck called:', sd.id, sd.name);
    setSavedDecks(prev => {
      const updated = prev.filter(d => d.id !== sd.id);
      console.log('Deck count before:', prev.length, 'after:', updated.length);
      persistSavedDecks(updated);
      return updated;
    });
    if (selectedSavedDeckId === sd.id) setSelectedSavedDeckId(null);
  };

  const navigateToGame = () => {
    if (deck.length === 0) { Alert.alert('Deck vazio', 'Monte um deck antes de jogar'); return; }
    const heroCount = deck.filter(c => (c._type || c.type) === 'Hero').length;
    if (heroCount < 1) { Alert.alert('Sem heróis', 'Adicione pelo menos 1 herói ao deck'); return; }
    navigation.navigate('PreGame', {
      mode: 'AI', matchId: `match-${Date.now()}`, opponent: 'A Máquina',
      playerName: 'Artista', deckCards: deck, userId
    });
  };

  const typeIcon = (c) => {
    const t = c._type || c.type;
    if (t === 'Hero' || t === 0) return '🤡';
    if (t === 'Public' || t === 1 || t === 'Audience') return '🎟️';
    return '🎭';
  };

  const allCards = [...collection.Heroes, ...collection.Publics, ...collection.Events];
  const filteredCards = activeTab === 'all' ? allCards
    : activeTab === 'hero' ? collection.Heroes
    : activeTab === 'audience' ? collection.Publics
    : collection.Events;

  const typeCounts = { hero: collection.Heroes.length, audience: collection.Publics.length, event: collection.Events.length };

  if (loading) {
    return <View style={styles.container}><ActivityIndicator size="large" color={COLORS.secondary} /></View>;
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Text style={styles.backBtn}>⬅</Text></TouchableOpacity>
        <Text style={styles.headerTitle}>🎪 Deck Espetáculo</Text>
        <TouchableOpacity style={styles.playBtn} onPress={navigateToGame}><Text style={styles.playBtnText}>▶ Jogar</Text></TouchableOpacity>
      </View>

      <View style={[styles.body, stacked && styles.bodyStacked]}>{/* LEFT: Deck settings + deck list */}
        <View style={[styles.leftPanel, stacked && styles.leftPanelStacked]}>
          <View style={styles.deckNameRow}>
            <TextInput style={styles.deckNameInput} value={deckName} onChangeText={setDeckName} placeholderTextColor="#666" />
            {equippedDeckId === deckId && <Text style={styles.equippedBadge}>✅ Equipado P1</Text>}
            {equippedDeckIdP2 === deckId && <Text style={styles.equippedBadge}>✅ Equipado P2</Text>}
          </View>

          {/* Selecionar qual jogador equipar */}
          <View style={styles.equipTargetSelector}>
            <Text style={styles.selectorLabel}>Equipar para:</Text>
            <View style={styles.selectorButtons}>
              <TouchableOpacity style={[styles.selectorBtn, equipTarget === 'p1' && styles.selectorBtnActive]} onPress={() => setEquipTarget('p1')}>
                <Text style={[styles.selectorBtnText, equipTarget === 'p1' && styles.selectorBtnTextActive]}>👤 Jogador 1</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.selectorBtn, equipTarget === 'p2' && styles.selectorBtnActive]} onPress={() => setEquipTarget('p2')}>
                <Text style={[styles.selectorBtnText, equipTarget === 'p2' && styles.selectorBtnTextActive]}>🤖 Jogador 2</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.deckActions}>
            <TouchableOpacity style={styles.saveBtn} onPress={saveDeck}><Text style={styles.saveBtnText}>💾 Salvar</Text></TouchableOpacity>
            <TouchableOpacity style={styles.equipBtn} onPress={equipDeck}><Text style={styles.equipBtnText}>⚔ Equipar</Text></TouchableOpacity>
          </View>
          <View style={styles.deckActions}>
            <TouchableOpacity style={styles.delBtn} onPress={clearDeck}><Text style={styles.delBtnText}>🗑 Limpar</Text></TouchableOpacity>
            <TouchableOpacity style={styles.deckListBtn} onPress={() => { loadSavedDecks(); setShowSavedDecks(!showSavedDecks); }}>
              <Text style={styles.deckListBtnText}>📂 Decks</Text>
            </TouchableOpacity>
          </View>

          {showSavedDecks && savedDecks.length > 0 && (
            <View style={styles.savedDecksBox}>
              <Text style={styles.sectionLabel}>Toque nos ícones para ações</Text>
              <ScrollView style={styles.savedDecksList} scrollEnabled={true}>
                {savedDecks.map(sd => (
                  <View key={sd.id} style={styles.savedDeckRowFlat}>
                    <Text style={styles.savedDeckName} numberOfLines={1}>
                      {sd.id === equippedDeckId ? '✅ ' : ''}{sd.name}
                    </Text>
                    <Text style={styles.savedDeckCount}>{sd.cardIds.length}</Text>
                    <View style={styles.sdActionRow}>
                      <TouchableOpacity style={styles.sdActionBtn} onPress={() => loadDeck(sd)}>
                        <Text style={styles.sdActionText}>▶</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.sdActionBtn} onPress={() => { setRenameInput(sd.name); setRenamingDeckId(sd.id); }}>
                        <Text style={styles.sdActionText}>✏</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.sdActionBtn, styles.sdActionDanger]} onPress={() => deleteSavedDeck(sd)}>
                        <Text style={styles.sdActionDangerText}>🗑</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </ScrollView>
              {renamingDeckId && (
                <View style={styles.renameRow}>
                  <TextInput style={styles.renameInput} value={renameInput} onChangeText={setRenameInput} placeholderTextColor="#666" />
                  <TouchableOpacity style={styles.renameConfirmBtn} onPress={() => {
                    const sd = savedDecks.find(d => d.id === renamingDeckId);
                    if (sd) renameSavedDeck(sd);
                  }}>
                    <Text style={styles.renameConfirmText}>OK</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.renameConfirmBtn} onPress={() => setRenamingDeckId(null)}>
                    <Text style={styles.renameConfirmText}>✕</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          <View style={styles.prebuiltRow}>
            <TouchableOpacity style={styles.prebuiltBtn} onPress={() => createAutoDeck()}>
              <Text style={styles.prebuiltText}>🎲 Auto Deck</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionLabel}>Cartas no Deck ({deck.length}/30)</Text>
          <ScrollView style={[styles.deckList, stacked && styles.deckListStacked]} showsVerticalScrollIndicator>
            {deck.length === 0 ? (
              <Text style={styles.emptyDeck}>Nenhuma carta ainda</Text>
            ) : (
              deck.map((c, i) => (
                <TouchableOpacity key={i} style={styles.miniCard} onPress={() => removeCard(i)}>
                  <Text style={styles.miniIcon}>{typeIcon(c)}</Text>
                  <Text style={styles.miniName} numberOfLines={1}>{c.name || c.cardName}</Text>
                  <Text style={styles.miniRemove}>✕</Text>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </View>

        {/* RIGHT: Card browser */}
        <View style={styles.rightPanel}>
          <View style={styles.tabsRow}>
            <TouchableOpacity style={[styles.tabBtn, activeTab === 'all' && styles.tabActive]} onPress={() => setActiveTab('all')}>
              <Text style={[styles.tabText, activeTab === 'all' && styles.tabTextActive]}>Todas ({allCards.length})</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.tabBtn, activeTab === 'hero' && styles.tabActive]} onPress={() => setActiveTab('hero')}>
              <Text style={[styles.tabText, activeTab === 'hero' && styles.tabTextActive]}>Heróis ({typeCounts.hero})</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.tabBtn, activeTab === 'audience' && styles.tabActive]} onPress={() => setActiveTab('audience')}>
              <Text style={[styles.tabText, activeTab === 'audience' && styles.tabTextActive]}>Público ({typeCounts.audience})</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.tabBtn, activeTab === 'event' && styles.tabActive]} onPress={() => setActiveTab('event')}>
              <Text style={[styles.tabText, activeTab === 'event' && styles.tabTextActive]}>Eventos ({typeCounts.event})</Text>
            </TouchableOpacity>
          </View>

          <TextInput style={styles.searchInput} value={searchQuery} onChangeText={setSearchQuery} placeholder="🔍 Buscar carta pelo nome..." placeholderTextColor="#555" />

          <ScrollView style={styles.cardGrid} contentContainerStyle={styles.cardGridInner}>
            {filteredCards.filter(c => !searchQuery || (c.name || '').toLowerCase().includes(searchQuery.toLowerCase())).map(card => (
              <TouchableOpacity key={card.id} style={styles.cardWrap} onPress={() => addCard(card)} onLongPress={() => setPreviewCard(card)} delayLongPress={400}>
                <Card
                  title={card.name}
                  type={card._type}
                  description={card.description || card.fx}
                  attributes={card._type === 'Hero' ? { fame: card.fame, charisma: card.charisma, improv: card.improv, technique: card.technique }
                    : card._type === 'Public' ? { bonusF: card.bonusF, bonusC: card.bonusC, bonusI: card.bonusI, bonusT: card.bonusT }
                    : card._type === 'Event' ? getStatDelta(card.id) : null}
                  heroClass={card.class}
                  image={card.image || (card._type === 'Hero' ? CARD_IMAGES.herois?.[card.id] : card._type === 'Public' ? CARD_IMAGES.public?.[card.id] : CARD_IMAGES.events?.[card.id])}
                />
                <Text style={styles.addHint}>+</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>

      {/* Card preview modal (long press) */}
      <Modal
        visible={!!previewCard}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewCard(null)}
      >
        <TouchableOpacity style={styles.previewOverlay} activeOpacity={1} onPress={() => setPreviewCard(null)}>
          <TouchableOpacity activeOpacity={1}>
            {previewCard && (
              <View style={styles.previewBox}>
                <View style={styles.previewScale}>
                  <Card
                    title={previewCard.name}
                    type={previewCard._type}
                    description={previewCard.description || previewCard.fx}
                    attributes={previewCard._type === 'Hero' ? { fame: previewCard.fame, charisma: previewCard.charisma, improv: previewCard.improv, technique: previewCard.technique }
                      : previewCard._type === 'Public' ? { bonusF: previewCard.bonusF, bonusC: previewCard.bonusC, bonusI: previewCard.bonusI, bonusT: previewCard.bonusT }
                      : previewCard._type === 'Event' ? getStatDelta(previewCard.id) : null}
                    heroClass={previewCard.class}
                    image={previewCard.image || (previewCard._type === 'Hero' ? CARD_IMAGES.herois?.[previewCard.id] : previewCard._type === 'Public' ? CARD_IMAGES.public?.[previewCard.id] : CARD_IMAGES.events?.[previewCard.id])}
                  />
                </View>
                <Text style={styles.previewHint}>Toque para fechar</Text>
              </View>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );

  function createAutoDeck() {
    const shuffled = [...allCards].sort(() => Math.random() - 0.5);
    const heroes = shuffled.filter(c => (c._type || c.type) === 'Hero').slice(0, 5);
    const events = shuffled.filter(c => (c._type || c.type) === 'Event').slice(0, 10);
    const remaining = 30 - heroes.length - events.length;
    const auds = shuffled.filter(c => (c._type || c.type) === 'Public').slice(0, remaining);
    setDeck([...heroes, ...events, ...auds].slice(0, 30));
  }
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: V(8), paddingHorizontal: S(10),
    backgroundColor: '#1a0e14', borderBottomWidth: 1, borderBottomColor: '#3a2a3a',
  },
  backBtn: { color: '#d8b4fe', fontSize: S(18), paddingHorizontal: S(4) },
  headerTitle: { color: '#d8b4fe', fontSize: S(15), fontWeight: 'bold', letterSpacing: 1 },
  playBtn: { backgroundColor: '#5a2a5a', paddingHorizontal: S(12), paddingVertical: V(6), borderRadius: 6, borderWidth: 1, borderColor: '#d8b4fe' },
  playBtnText: { color: '#d8b4fe', fontWeight: 'bold', fontSize: S(13) },

  body: { flex: 1, flexDirection: 'row', padding: S(6), gap: S(6), ...(IS_DESKTOP ? { width: '100%', maxWidth: 1200, alignSelf: 'center' } : null) },
  bodyStacked: { flexDirection: 'column', overflow: 'hidden' },

  leftPanel: {
    width: '42%', minWidth: S(150), maxWidth: 240,
    gap: S(6),
  },
  leftPanelStacked: { width: '100%', minWidth: 0, maxWidth: 9999 },
  deckListStacked: { maxHeight: 150, flex: 0 },
  deckNameRow: { flexDirection: 'row', alignItems: 'center', gap: S(4) },
  deckNameInput: {
    flex: 1,
    backgroundColor: '#1a0e14', borderWidth: 1, borderColor: '#3a2a3a', borderRadius: 6,
    padding: V(8), color: '#ddd', fontSize: S(13), fontWeight: 'bold',
  },
  equippedBadge: { color: '#4ade80', fontSize: S(10), fontWeight: 'bold' },
  deckActions: { flexDirection: 'row', gap: S(4) },
  saveBtn: { flex: 1, backgroundColor: '#2a1a2a', borderWidth: 1, borderColor: '#d8b4fe', borderRadius: 6, paddingVertical: V(8), alignItems: 'center' },
  saveBtnText: { color: '#d8b4fe', fontWeight: 'bold', fontSize: S(12) },
  equipBtn: { flex: 1, backgroundColor: '#1a2a1a', borderWidth: 1, borderColor: '#4ade80', borderRadius: 6, paddingVertical: V(8), alignItems: 'center' },
  equipBtnText: { color: '#4ade80', fontWeight: 'bold', fontSize: S(12) },
  delBtn: { flex: 1, backgroundColor: '#2a1a1a', borderWidth: 1, borderColor: '#a44', borderRadius: 6, paddingVertical: V(8), alignItems: 'center' },
  delBtnText: { color: '#f66', fontWeight: 'bold', fontSize: S(12) },
  deckListBtn: { flex: 1, backgroundColor: '#1a1a2a', borderWidth: 1, borderColor: '#60a5fa', borderRadius: 6, paddingVertical: V(8), alignItems: 'center' },
  deckListBtnText: { color: '#60a5fa', fontWeight: 'bold', fontSize: S(12) },

  equipTargetSelector: { flexDirection: 'row', alignItems: 'center', gap: S(8), marginVertical: 4, paddingVertical: 4 },
  selectorLabel: { color: '#b8a', fontSize: S(11), fontWeight: 'bold', flexShrink: 1 },
  selectorButtons: { flexDirection: 'row', gap: S(6), flex: 1 },
  selectorBtn: { flex: 1, paddingVertical: V(6), paddingHorizontal: S(8), borderRadius: 6, borderWidth: 1, borderColor: '#3a2a3a', backgroundColor: 'rgba(255,255,255,0.03)', alignItems: 'center' },
  selectorBtnActive: { backgroundColor: '#1a2a1a', borderColor: '#4ade80' },
  selectorBtnText: { color: '#888', fontSize: S(10), fontWeight: 'bold', textAlign: 'center' },
  selectorBtnTextActive: { color: '#4ade80' },

  savedDecksBox: { backgroundColor: 'rgba(0,0,0,0.4)', borderRadius: 6, borderWidth: 1, borderColor: '#3a2a3a', padding: 4, maxHeight: V(220) },
  savedDecksList: { maxHeight: V(200) },
  savedDeckRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 5, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: '#2a1a2a', borderRadius: 4 },
  savedDeckRowSelected: { backgroundColor: 'rgba(216,180,254,0.1)', borderColor: '#d8b4fe' },
  savedDeckRowFlat: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 5, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: '#2a1a2a' },
  savedDeckName: { flex: 1, color: '#ccc', fontSize: S(11) },
  savedDeckCount: { color: '#888', fontSize: S(10), width: 20, textAlign: 'right' },
  savedDeckActions: { flexDirection: 'row', gap: 4, paddingVertical: 4, paddingLeft: 4 },
  sdActionRow: { flexDirection: 'row', gap: 2 },
  sdActionBtn: { backgroundColor: '#2a1a2a', borderWidth: 1, borderColor: '#5a3a5a', borderRadius: 4, paddingHorizontal: S(7), paddingVertical: 4, minWidth: S(30), alignItems: 'center' },
  sdActionText: { color: '#d8b4fe', fontSize: S(11), fontWeight: 'bold' },
  sdActionDanger: { borderColor: '#a44' },
  sdActionDangerText: { color: '#f66', fontSize: S(11), fontWeight: 'bold' },
  renameRow: { flexDirection: 'row', gap: 4, paddingVertical: 4, paddingLeft: 4, alignItems: 'center' },
  renameInput: { flex: 1, backgroundColor: '#1a0e14', borderWidth: 1, borderColor: '#3a2a3a', borderRadius: 4, padding: 4, color: '#ddd', fontSize: S(11) },
  renameConfirmBtn: { backgroundColor: '#1a2a1a', borderWidth: 1, borderColor: '#4ade80', borderRadius: 4, paddingHorizontal: S(11), justifyContent: 'center' },
  renameConfirmText: { color: '#4ade80', fontWeight: 'bold', fontSize: S(12) },

  sectionLabel: { color: '#b8a', fontSize: S(11), fontWeight: 'bold', marginTop: 4 },
  prebuiltRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  prebuiltBtn: { backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: '#3a2a3a', borderRadius: 4, paddingVertical: 4, paddingHorizontal: S(8) },
  prebuiltText: { color: '#b8a', fontSize: S(10) },

  deckList: { flex: 1, minHeight: 100, backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 6, borderWidth: 1, borderColor: '#3a2a3a', padding: 4 },
  emptyDeck: { color: '#555', fontStyle: 'italic', fontSize: S(11), textAlign: 'center', marginTop: 20 },
  miniCard: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 4, padding: 4, marginBottom: 2,
  },
  miniIcon: { fontSize: S(14) },
  miniName: { flex: 1, color: '#ccc', fontSize: S(11), flexShrink: 1 },
  miniRemove: { color: '#f66', fontWeight: 'bold', fontSize: S(13), paddingHorizontal: S(6) },

  rightPanel: { flex: 1, gap: S(6), minWidth: 0 },
  tabsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  tabBtn: {
    paddingVertical: V(6), paddingHorizontal: S(10), borderRadius: 16,
    borderWidth: 1, borderColor: '#3a2a3a', backgroundColor: 'rgba(255,255,255,0.03)',
  },
  tabActive: { backgroundColor: '#3a2a3a', borderColor: '#d8b4fe' },
  tabText: { color: '#888', fontSize: S(11), fontWeight: 'bold' },
  tabTextActive: { color: '#d8b4fe' },

  searchInput: {
    backgroundColor: '#1a0e14', borderWidth: 1, borderColor: '#3a2a3a', borderRadius: 6,
    padding: V(8), color: '#ccc', fontSize: S(12), marginBottom: 4,
  },
  equipToggleRow: { flexDirection: 'row', gap: 8, marginBottom: 8, marginTop: 4 },
  equipToggleBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: V(8), paddingHorizontal: S(10), borderRadius: 8,
    borderWidth: 1, borderColor: '#3a2a3a', backgroundColor: 'rgba(255,255,255,0.03)',
  },
  equipToggleBtnActive: { backgroundColor: '#3a2a3a', borderColor: '#d8b4fe' },
  equipToggleText: { color: '#888', fontSize: S(11), fontWeight: 'bold' },
  equipToggleTextActive: { color: '#d8b4fe' },
  cardGrid: { flex: 1 },
  cardGridInner: { flexDirection: 'row', flexWrap: 'wrap', gap: S(6), paddingBottom: 20 },
  cardWrap: { position: 'relative' },
  addHint: {
    position: 'absolute', top: S(4), right: S(4),
    backgroundColor: 'rgba(0,0,0,0.7)', borderRadius: 10,
    width: S(20), height: S(20), textAlign: 'center', lineHeight: S(20),
    color: '#d8b4fe', fontWeight: 'bold', fontSize: S(14), overflow: 'hidden',
  },
  previewOverlay: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.85)',
  },
  previewBox: { alignItems: 'center', padding: 8 },
  previewScale: { transform: [{ scale: 2.2 }], marginBottom: 130 },
  previewHint: { color: '#888', fontSize: S(12), marginTop: 12, textAlign: 'center' },
});

export default DeckBuilderScreen;
