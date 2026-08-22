using Vaudevilla.Api.Models;
using Vaudevilla.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace Vaudevilla.Api.Data
{
    public static class DataSeeder
    {
        public static void Initialize(ApplicationDbContext context)
        {
            try
            {
                context.Database.Migrate();
            }
            catch
            {
                context.Database.EnsureCreated();
            }

            if (!context.Cards.Any())
            {
                SeedCards(context);
            }
        }

        private static void SeedCards(ApplicationDbContext context)
        {
            var heroes = new List<HeroCard>();

            foreach (var h in PalhacoCardData.Cards)
            {
                heroes.Add(new HeroCard { Id = h.id, Name = h.name, Class = h.cls, ClassDisplay = h.clss, Fame = h.f, Charisma = h.c, Improv = h.i, Technique = h.t, Type = CardType.Hero });
            }
            foreach (var h in MagicoCardData.Cards)
            {
                heroes.Add(new HeroCard { Id = h.id, Name = h.name, Class = h.cls, ClassDisplay = h.clss, Fame = h.f, Charisma = h.c, Improv = h.i, Technique = h.t, Type = CardType.Hero });
            }
            foreach (var h in MimicoCardData.Cards)
            {
                heroes.Add(new HeroCard { Id = h.id, Name = h.name, Class = h.cls, ClassDisplay = h.clss, Fame = h.f, Charisma = h.c, Improv = h.i, Technique = h.t, Type = CardType.Hero });
            }

            // Base set (ids descritivos, sem foto) — adicionados com ids novos para não colidir com os existentes
            var baseSetHeroes = new List<HeroCard>
            {
                new() { Id = "palhaco_triste", Name = "Palhaço Triste", Class = "palhaco", ClassDisplay = "Palhaço", Fame = 3, Charisma = 4, Improv = 2, Technique = 1, Type = CardType.Hero },
                new() { Id = "palhaco_alegre", Name = "Palhaço Alegre", Class = "palhaco", ClassDisplay = "Palhaço", Fame = 4, Charisma = 3, Improv = 1, Technique = 2, Type = CardType.Hero },
                new() { Id = "palhaco_trapalhao", Name = "Palhaço Trapalhão", Class = "palhaco", ClassDisplay = "Palhaço", Fame = 3, Charisma = 1, Improv = 4, Technique = 2, Type = CardType.Hero },
                new() { Id = "palhaco_jovial", Name = "Palhaço Jovial", Class = "palhaco", ClassDisplay = "Palhaço", Fame = 2, Charisma = 4, Improv = 3, Technique = 1, Type = CardType.Hero },
                new() { Id = "magico_ilusionista", Name = "Mágico Ilusionista", Class = "magico", ClassDisplay = "Mágico", Fame = 2, Charisma = 3, Improv = 4, Technique = 1, Type = CardType.Hero },
                new() { Id = "magico_misterio", Name = "Mágico Mistério", Class = "magico", ClassDisplay = "Mágico", Fame = 2, Charisma = 2, Improv = 4, Technique = 4, Type = CardType.Hero },
                new() { Id = "magico_grandioso", Name = "Mágico Grandioso", Class = "magico", ClassDisplay = "Mágico", Fame = 4, Charisma = 2, Improv = 1, Technique = 3, Type = CardType.Hero },
                new() { Id = "mimico_silencio", Name = "Mimíco Silêncio", Class = "mimico", ClassDisplay = "Mimico", Fame = 2, Charisma = 4, Improv = 3, Technique = 3, Type = CardType.Hero },
                new() { Id = "mimo_expressao", Name = "Mimo Expressão", Class = "mimo", ClassDisplay = "Mimo", Fame = 2, Charisma = 1, Improv = 4, Technique = 3, Type = CardType.Hero },
                new() { Id = "mimo_estatua", Name = "Mimo Estátua", Class = "mimo", ClassDisplay = "Mimo", Fame = 1, Charisma = 3, Improv = 2, Technique = 4, Type = CardType.Hero },
            };
            foreach (var bh in baseSetHeroes)
            {
                if (!heroes.Any(x => x.Id == bh.Id)) heroes.Add(bh);
            }

            // Also include legacy h1-h10, hb1-hb6, hm1-hm6, hg1-hg6, hp1-hp6 mapping for backward compatibility in DB seeds
            var legacyHeroes = new List<HeroCard>
            {
                new() { Id = "h1", Name = "Palhaço Triste", Class = "palhaco", ClassDisplay = "Palhaço", Fame = 3, Charisma = 4, Improv = 2, Technique = 1, Type = CardType.Hero },
                new() { Id = "h2", Name = "Palhaço Alegre", Class = "palhaco", ClassDisplay = "Palhaço", Fame = 4, Charisma = 3, Improv = 1, Technique = 2, Type = CardType.Hero },
                new() { Id = "h7", Name = "Palhaço Trapalhão", Class = "palhaco", ClassDisplay = "Palhaço", Fame = 3, Charisma = 1, Improv = 4, Technique = 2, Type = CardType.Hero },
                new() { Id = "h10", Name = "Palhaço Jovial", Class = "palhaco", ClassDisplay = "Palhaço", Fame = 2, Charisma = 4, Improv = 3, Technique = 1, Type = CardType.Hero },
                new() { Id = "h3", Name = "Mágico Ilusionista", Class = "magico", ClassDisplay = "Mágico", Fame = 2, Charisma = 3, Improv = 4, Technique = 1, Type = CardType.Hero },
                new() { Id = "h4", Name = "Mágico Mistério", Class = "magico", ClassDisplay = "Mágico", Fame = 2, Charisma = 2, Improv = 4, Technique = 4, Type = CardType.Hero },
                new() { Id = "h8", Name = "Mágico Grandioso", Class = "magico", ClassDisplay = "Mágico", Fame = 4, Charisma = 2, Improv = 1, Technique = 3, Type = CardType.Hero },
                new() { Id = "h5", Name = "Mímico Silêncio", Class = "mimico", ClassDisplay = "Mimico", Fame = 2, Charisma = 4, Improv = 3, Technique = 3, Type = CardType.Hero },
                new() { Id = "h6", Name = "Mimo Expressão", Class = "mimo", ClassDisplay = "Mimo", Fame = 2, Charisma = 1, Improv = 4, Technique = 3, Type = CardType.Hero },
                new() { Id = "h9", Name = "Mimo Estátua", Class = "mimo", ClassDisplay = "Mimo", Fame = 1, Charisma = 3, Improv = 2, Technique = 4, Type = CardType.Hero },
            };
            foreach (var lh in legacyHeroes)
            {
                if (!heroes.Any(x => x.Id == lh.Id)) heroes.Add(lh);
            }

            var publics = new List<PublicCard>();
            foreach (var aId in AudienceCardData.AllAudienceIds)
            {
                var a = AudienceCardData.GetAudience(aId);
                publics.Add(new PublicCard { Id = a.id, Name = a.name, BonusF = a.f, BonusC = a.c, BonusI = a.i, BonusT = a.t, Type = CardType.Public });
            }

            var events = new List<EventCard>();
            foreach (var eId in EventCardData.AllEventIds)
            {
                var ev = EventCardData.GetEvent(eId);
                if (ev != null)
                {
                    events.Add(new EventCard { Id = ev.Value.id, Name = ev.Value.name, Description = ev.Value.desc, Fx = ev.Value.fx, Type = CardType.Event });
                }
            }

            context.HeroCards.AddRange(heroes);
            context.PublicCards.AddRange(publics);
            context.EventCards.AddRange(events);
            context.SaveChanges();
        }
    }
}
