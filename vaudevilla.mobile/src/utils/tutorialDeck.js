import AsyncStorage from '@react-native-async-storage/async-storage';
import HEROES from '../data/heroes';
import PUBLICS from '../data/audiences';
import { SABOTAGE_CARDS } from '../data/sabotages';
import { CARD_IMAGES } from '../constants/cardImages';

const EQUIPPED_DECK_KEY = '@vaudevilla:equipped_deck';

// Deck padrão usado quando o jogador não tem deck equipado/salvo.
export const buildDefaultDeck = () => {
  const heroes = Object.keys(HEROES).slice(0, 8).map(k => ({ ...HEROES[k], image: CARD_IMAGES.herois?.[k] }));
  const publics = ['a1', 'a2', 'a3', 'a5', 'a6', 'a8', 'a9', 'a10', 'a12', 'a15'].map(k => ({ ...PUBLICS[k], image: CARD_IMAGES.public?.[k] }));
  const sabotages = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7'].map(k => ({ ...SABOTAGE_CARDS[k], image: CARD_IMAGES.sabotages?.[k] }));
  return [...heroes, ...publics, ...sabotages];
};

export const loadTutorialDeck = async () => {
  let cards = [];
  try {
    const saved = await AsyncStorage.getItem(EQUIPPED_DECK_KEY);
    if (saved) {
      const eq = JSON.parse(saved);
      cards = eq.cards || [];
    }
  } catch (e) {}
  return cards && cards.length > 0 ? cards : buildDefaultDeck();
};

// Inicia o tutorial direto: carrega o deck e entra na partida em modo
// 'Tutorial' (sem tela intermediária de "iniciar partida").
export const startTutorial = async (navigation) => {
  const deckCards = await loadTutorialDeck();
  navigation.navigate('Stage', {
    matchId: `tutorial-${Date.now()}`,
    playerIdx: 0,
    mode: 'Tutorial',
    deckCards,
    oppDeckCards: deckCards,
  });
};
