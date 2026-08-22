using System.Collections.Generic;

namespace Vaudevilla.Api.Services
{
    public static class MimicoCardData
    {
        public static readonly List<(string id, string name, string cls, string clss, int f, int c, int i, int t)> Cards = new()
        {
            ("grogg", "Grogg", "mimico", "Mimico", 3, 4, 5, 3),
            ("charco", "Mímico Charco", "mimico", "Mimico", 2, 4, 3, 5),
            ("tagarela", "Tagarela", "mimico", "Mimico", 3, 5, 4, 2),
            ("escorregadio", "Escorregadio", "mimico", "Mimico", 2, 3, 6, 2),
            ("maskel", "Maskel", "mimico", "Mimico", 3, 5, 4, 2),
            ("wwe_mimico", "Keyfabe", "mimico", "Mimico", 4, 3, 3, 4)
        };
    }
}
