using Microsoft.EntityFrameworkCore;
using Vaudevilla.Api.Models;

namespace Vaudevilla.Api.Data
{
    public class ApplicationDbContext : DbContext
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
            : base(options)
        {
        }

        public DbSet<User> Users { get; set; }
        public DbSet<Deck> Decks { get; set; }
        public DbSet<Card> Cards { get; set; }
        public DbSet<HeroCard> HeroCards { get; set; }
        public DbSet<PublicCard> PublicCards { get; set; }
        public DbSet<SabotageCard> SabotageCards { get; set; }
        public DbSet<DeckCard> DeckCards { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // Table Per Hierarchy (TPH) para Herança de Cartas
            modelBuilder.Entity<Card>()
                .HasDiscriminator<CardType>("Type")
                .HasValue<HeroCard>(CardType.Hero)
                .HasValue<PublicCard>(CardType.Public)
                .HasValue<SabotageCard>(CardType.Sabotage);
        }
    }
}
