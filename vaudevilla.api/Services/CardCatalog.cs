using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;

namespace Vaudevilla.Api.Services
{
    /// <summary>
    /// Fonte única das cartas: lê Data/cards.json.
    /// Para atualizar o jogo inteiro, basta editar esse arquivo.
    /// </summary>
    public static class CardCatalog
    {
        public sealed class HeroEntry
        {
            public string Id { get; set; } = "";
            public string Name { get; set; } = "";
            public string Class { get; set; } = "";
            public string ClassDisplay { get; set; } = "";
            public int Fame { get; set; }
            public int Charisma { get; set; }
            public int Improv { get; set; }
            public int Technique { get; set; }
            public int Contract { get; set; } = 2;
        }

        public sealed class PublicEntry
        {
            public string Id { get; set; } = "";
            public string Name { get; set; } = "";
            public int F { get; set; }
            public int C { get; set; }
            public int I { get; set; }
            public int T { get; set; }
        }

        public sealed class SabotageEntry
        {
            public string Id { get; set; } = "";
            public string Name { get; set; } = "";
            public string Description { get; set; } = "";
            public string Fx { get; set; } = "";
        }

        private sealed class CatalogData
        {
            public List<HeroEntry> Heroes { get; set; } = new();
            public List<PublicEntry> Publics { get; set; } = new();
            public List<SabotageEntry> Sabotages { get; set; } = new();
        }

        private static readonly CatalogData Data = Load();

        private static CatalogData Load()
        {
            var candidates = new[]
            {
                Path.Combine(AppContext.BaseDirectory, "Data", "cards.json"),
                Path.Combine(Directory.GetCurrentDirectory(), "Data", "cards.json"),
            };
            var path = candidates.FirstOrDefault(File.Exists) ?? candidates[0];
            var json = File.ReadAllText(path);
            var opts = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
            return JsonSerializer.Deserialize<CatalogData>(json, opts) ?? new CatalogData();
        }

        // ── Heróis ──────────────────────────────────────────────
        public static string[] HeroIds => Data.Heroes.Select(h => h.Id).ToArray();

        public static (string id, string name, string cls, string clss, int f, int c, int i, int t, int contrato)? GetHero(string id)
        {
            var h = Data.Heroes.FirstOrDefault(x => x.Id == id);
            return h == null ? null : (h.Id, h.Name, h.Class, h.ClassDisplay, h.Fame, h.Charisma, h.Improv, h.Technique, h.Contract);
        }

        // ── Públicos ────────────────────────────────────────────
        public static string[] PublicIds => Data.Publics.Select(a => a.Id).ToArray();

        public static (string id, string name, int f, int c, int i, int t) GetPublic(string id)
        {
            var a = Data.Publics.FirstOrDefault(x => x.Id == id);
            return a == null ? (id, id, 0, 0, 0, 0) : (a.Id, a.Name, a.F, a.C, a.I, a.T);
        }

        // ── Sabotagens ──────────────────────────────────────────
        public static string[] SabotageIds => Data.Sabotages.Select(e => e.Id).ToArray();

        public static (string id, string name, string desc, string fx)? GetSabotage(string id)
        {
            var e = Data.Sabotages.FirstOrDefault(x => x.Id == id);
            return e == null ? null : (e.Id, e.Name, e.Description, e.Fx);
        }
    }
}
