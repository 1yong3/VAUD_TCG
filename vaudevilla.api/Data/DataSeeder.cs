using System.Linq;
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
            // Fonte única: Data/cards.json (via CardCatalog).
            var heroes = CardCatalog.HeroIds
                .Select(id => CardCatalog.GetHero(id))
                .Where(h => h != null)
                .Select(h => new HeroCard
                {
                    Id = h!.Value.id,
                    Name = h.Value.name,
                    Class = h.Value.cls,
                    ClassDisplay = h.Value.clss,
                    Fame = h.Value.f,
                    Charisma = h.Value.c,
                    Improv = h.Value.i,
                    Technique = h.Value.t,
                    Type = CardType.Hero
                })
                .ToList();

            var publics = CardCatalog.PublicIds
                .Select(id => CardCatalog.GetPublic(id))
                .Select(a => new PublicCard
                {
                    Id = a.id,
                    Name = a.name,
                    BonusF = a.f,
                    BonusC = a.c,
                    BonusI = a.i,
                    BonusT = a.t,
                    Type = CardType.Public
                })
                .ToList();

            var sabotages = CardCatalog.SabotageIds
                .Select(id => CardCatalog.GetSabotage(id))
                .Where(e => e != null)
                .Select(e => new SabotageCard
                {
                    Id = e!.Value.id,
                    Name = e.Value.name,
                    Description = e.Value.desc,
                    Fx = e.Value.fx,
                    Type = CardType.Sabotage
                })
                .ToList();

            context.HeroCards.AddRange(heroes);
            context.PublicCards.AddRange(publics);
            context.SabotageCards.AddRange(sabotages);
            context.SaveChanges();
        }
    }
}
