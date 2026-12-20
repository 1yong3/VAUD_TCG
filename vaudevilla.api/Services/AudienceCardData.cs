using System;

namespace Vaudevilla.Api.Services
{
    /// <summary>
    /// Públicos agora vêm do CardCatalog (Data/cards.json).
    /// </summary>
    public static class AudienceCardData
    {
        public static string[] AllAudienceIds => CardCatalog.PublicIds;

        public static (string id, string name, int f, int c, int i, int t) GetAudience(string id)
            => CardCatalog.GetPublic(id);
    }
}
