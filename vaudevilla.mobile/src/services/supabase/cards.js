import { supabase } from '../../lib/supabase';

// Catálogo oficial no Supabase: tabela "Cards"
// (Id, Name, Type 0=Herói · 1=Público · 2=Sabotagem, atributos e bônus).
export const loadCards = async () => {
  const { data, error } = await supabase
    .from('Cards')
    .select('Id, Name, Type, Description, Fx, Image, Class, ClassDisplay, Fame, Charisma, Improv, Technique, BonusF, BonusC, BonusI, BonusT');
  if (error) throw error;

  const rows = data || [];
  const typeMap = { 0: 'Hero', 1: 'Public', 2: 'Sabotage' };

  const heroes = rows
    .filter((c) => c.Type === 0)
    .map((c) => ({
      id: c.Id,
      name: c.Name,
      class: c.Class,
      classDisplay: c.ClassDisplay,
      fame: c.Fame ?? 0,
      charisma: c.Charisma ?? 0,
      improv: c.Improv ?? 0,
      technique: c.Technique ?? 0,
      _type: 'Hero',
      image: c.Image,
    }));

  const publics = rows
    .filter((c) => c.Type === 1)
    .map((c) => ({
      id: c.Id,
      name: c.Name,
      bonusF: c.BonusF ?? 0,
      bonusC: c.BonusC ?? 0,
      bonusI: c.BonusI ?? 0,
      bonusT: c.BonusT ?? 0,
      _type: 'Public',
      image: c.Image,
    }));

  const sabotages = rows
    .filter((c) => c.Type === 2)
    .map((c) => ({
      id: c.Id,
      name: c.Name,
      description: c.Description,
      fx: c.Fx,
      _type: 'Sabotage',
      image: c.Image,
    }));

  return { heroes, publics, sabotages, typeMap };
};
