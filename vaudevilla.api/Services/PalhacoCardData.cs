using System.Collections.Generic;

namespace Vaudevilla.Api.Services
{
    public static class PalhacoCardData
    {
        public static readonly List<(string id, string name, string cls, string clss, int f, int c, int i, int t)> Cards = new()
        {
            ("bingo", "Bingo", "palhaco", "Palhaço", 2, 5, 5, 3),
            ("balao", "Palhaço Balão", "palhaco", "Palhaço", 2, 4, 4, 3),
            ("pipoca", "Palhaça Pipoca", "palhaco", "Palhaço", 4, 5, 3, 2),
            ("malabares_encantador", "Malabares Encantador", "palhaco", "Palhaço", 3, 2, 5, 4),
            ("ferrugem", "Mímico Ferrugem", "mimico", "Mimico", 6, 2, 4, 1),
            ("girassol", "Acrobata Girassol", "palhaco", "Palhaço", 3, 4, 4, 3)
        };
    }
}
