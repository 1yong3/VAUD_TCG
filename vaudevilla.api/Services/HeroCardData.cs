using System;

namespace Vaudevilla.Api.Services
{
    /// <summary>
    /// Heróis agora vêm do CardCatalog (Data/cards.json).
    /// </summary>
    public static class HeroCardData
    {
        public static string[] AllHeroIds => CardCatalog.HeroIds;

        public static (string id, string name, string cls, string clss, int f, int c, int i, int t, int contrato)? GetHero(string id)
            => CardCatalog.GetHero(id);
    }
}
