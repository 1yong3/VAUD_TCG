
import { supabase } from '../../lib/supabase';
import { getCurrentUser } from './auth';

const makeId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });

export const listMyDecks = async () => {
  const user = await getCurrentUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('Decks')
    .select('Id, Name, Equipped, DeckCards(CardId, Quantity)')
    .eq('UserId', user.id);

  if (error) throw error;

  return (data || []).map(deck => ({
    id: deck.Id,
    name: deck.Name,
    equipped: deck.Equipped,
    cardIds: (deck.DeckCards || []).flatMap(item =>
      Array(item.Quantity).fill(item.CardId)
    ),
  }));
};

export const saveDeck = async (
  name,
  cards,
  equipped = false,
  existingDeckId = null
) => {
  const user = await getCurrentUser();
  if (!user) throw new Error('Faça login primeiro');

  const grouped = {};

  cards.forEach(card => {
    const id = card.id || card.Id || card.cardId;
    if (id) grouped[id] = (grouped[id] || 0) + 1;
  });

  const rows = Object.entries(grouped).map(([CardId, Quantity]) => ({
    Id: makeId(),
    DeckId: existingDeckId || makeId(),
    CardId,
    Quantity,
  }));

  let deckId = existingDeckId;
  let deck;

  if (deckId) {
    const { data, error } = await supabase
      .from('Decks')
      .update({ Name: name, Equipped: equipped })
      .eq('Id', deckId)
      .eq('UserId', user.id)
      .select()
      .single();

    if (error) throw error;
    deck = data;

    const { error: deleteError } = await supabase
      .from('DeckCards')
      .delete()
      .eq('DeckId', deckId);

    if (deleteError) throw deleteError;
  } else {
    deckId = makeId();

    const { data, error } = await supabase
      .from('Decks')
      .insert({
        Id: deckId,
        Name: name,
        UserId: user.id,
        Equipped: equipped,
      })
      .select()
      .single();

    if (error) throw error;
    deck = data;
  }

  if (rows.length) {
    const deckRows = rows.map(row => ({ ...row, DeckId: deckId }));

    const { error } = await supabase
      .from('DeckCards')
      .insert(deckRows);

    if (error) throw error;
  }

  return deck;
};

export const renameDeck = async (deckId, name) => {
  const user = await getCurrentUser();
  if (!user) throw new Error('Faça login primeiro');

  const { data, error } = await supabase
    .from('Decks')
    .update({ Name: name })
    .eq('Id', deckId)
    .eq('UserId', user.id)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const equipDeck = async deckId => {
  const user = await getCurrentUser();
  if (!user) throw new Error('Faça login primeiro');

  const { error: offError } = await supabase
    .from('Decks')
    .update({ Equipped: false })
    .eq('UserId', user.id);

  if (offError) throw offError;

  const { data, error } = await supabase
    .from('Decks')
    .update({ Equipped: true })
    .eq('Id', deckId)
    .eq('UserId', user.id)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const getEquippedDeck = async () => {
  const user = await getCurrentUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('Decks')
    .select('Id, Name, DeckCards(CardId, Quantity)')
    .eq('UserId', user.id)
    .eq('Equipped', true)
    .maybeSingle();

  if (error) throw error;
  return data;
};

export const deleteDeck = async deckId => {
  const user = await getCurrentUser();
  if (!user) throw new Error('Faça login primeiro');

  const { error } = await supabase
    .from('Decks')
    .delete()
    .eq('Id', deckId)
    .eq('UserId', user.id);

  if (error) throw error;
};

