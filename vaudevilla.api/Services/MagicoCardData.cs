using System.Collections.Generic;

namespace Vaudevilla.Api.Services
{
    public static class MagicoCardData
    {
        public static readonly List<(string id, string name, string cls, string clss, int f, int c, int i, int t)> Cards = new()
        {
            ("mandrake", "Mandrake", "magico", "Mágico", 5, 4, 2, 4),
            ("dama_de_diamantes", "Dama de Diamantes", "magico", "Mágico", 5, 3, 2, 4),
            ("magico_do_confete", "Mágico dos Confetes", "magico", "Mágico", 3, 4, 3, 4),
            ("hipnotizador_amador", "Hipnotizador Amador", "magico", "Mágico", 3, 4, 2, 5),
            ("rubi", "Ilusionista Rubi", "magico", "Mágico", 3, 5, 2, 4),
            ("sombras", "Mestre das Sombras", "magico", "Mágico", 3, 2, 4, 5)
        };
    }
}
