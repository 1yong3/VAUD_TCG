using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Vaudevilla.Api.Models
{
    public enum CardType
    {
        Hero,
        Public,
        Sabotage
    }

    public class User
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();
        public string Username { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;

        public int Wins { get; set; } = 0;
        public int Losses { get; set; } = 0;

        public ICollection<Deck> Decks { get; set; } = new List<Deck>();
    }

    public class Deck
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();
        public string Name { get; set; } = string.Empty;
        public Guid UserId { get; set; }
        public User? User { get; set; }
        public bool Equipped { get; set; } = false;

        public ICollection<DeckCard> DeckCards { get; set; } = new List<DeckCard>();
    }

    public abstract class Card
    {
        [Key]
        public string Id { get; set; } = "";  // e.g. "h1", "em5", "a3"
        public string Name { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public CardType Type { get; set; }
    }

    public class HeroCard : Card
    {
        public string Class { get; set; } = "";         // "palhaco", "magico", "mimo", "mimico"
        public string ClassDisplay { get; set; } = "";   // "Palhaço", "Mágico", "Mimo", "Mimico"

        public int Fame { get; set; }       // Fama (F)
        public int Charisma { get; set; }   // Carisma (C)
        public int Improv { get; set; }     // Improviso (I)
        public int Technique { get; set; }  // Técnica (T)

        public string? Image { get; set; }
    }

    public class PublicCard : Card
    {
        public int BonusF { get; set; }
        public int BonusC { get; set; }
        public int BonusI { get; set; }
        public int BonusT { get; set; }
    }

    public class SabotageCard : Card
    {
        public string Fx { get; set; } = "";  // e.g. "nerfF", "buffAll", "reroll"
        public string? Image { get; set; }
    }

    public class DeckCard
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid DeckId { get; set; }
        public Deck? Deck { get; set; }

        public string CardId { get; set; } = "";  // references Card.Id (string)
        public Card? Card { get; set; }

        public int Quantity { get; set; } = 1;
    }
}
