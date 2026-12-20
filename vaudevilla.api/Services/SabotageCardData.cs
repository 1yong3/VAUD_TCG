using System;

namespace Vaudevilla.Api.Services
{
    /// <summary>
    /// Sabotagens agora vêm do CardCatalog (Data/cards.json).
    /// </summary>
    public static class SabotageCardData
    {
        public static string[] AllSabotageIds => CardCatalog.SabotageIds;

        public static (string id, string name, string desc, string fx)? GetSabotage(string id)
            => CardCatalog.GetSabotage(id);
    }
}
