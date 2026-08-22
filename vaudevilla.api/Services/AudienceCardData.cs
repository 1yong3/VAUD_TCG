using System;
using System.Collections.Generic;

namespace Vaudevilla.Api.Services
{
    public static class AudienceCardData
    {
        public static readonly string[] AllAudienceIds = new[]
        {
            "a1","a2","a3","a4","a5","a6","a7","a8","a9","a10","a11","a12","a13","a14","a15",
            "ab1","ab2","ab3","ab4","ab5","ab6","ab7","ab8","ab9","ab10",
            "am1","am2","am3","am4","am5","am6","am7","am8","am9","am10",
            "ag1","ag2","ag3","ag4","ag5","ag6","ag7","ag8","ag9","ag10",
            "ap1","ap2","ap3","ap4","ap5","ap6","ap7","ap8","ap9","ap10"
        };

        public static (string id, string name, int f, int c, int i, int t) GetAudience(string id)
        {
            var data = new Dictionary<string, (string name, int f, int c, int i, int t)>
            {
                ["a1"] = ("Fã Entusiasta",2,0,0,0),
                ["a2"] = ("Crítico de Arte",0,0,0,2),
                ["a3"] = ("Plateia Animada",0,2,0,0),
                ["a4"] = ("Improvisador",0,0,2,-1),
                ["a5"] = ("Fã Leal",1,1,0,0),
                ["a6"] = ("Conhecedor",0,0,1,1),
                ["a7"] = ("Aplaudidor",2,1,-2,-1),
                ["a8"] = ("Técnico de Palco",0,0,0,1),
                ["a9"] = ("Repórter",2,0,-2,0),
                ["a10"] = ("Fã Clube",1,2,-2,-1),
                ["a11"] = ("Fotógrafo",1,0,0,0),
                ["a12"] = ("Admirador Secreto",0,1,0,1),
                ["a13"] = ("Coringa da Plateia",1,1,1,0),
                ["a14"] = ("Veterano",2,0,0,1),
                ["a15"] = ("Celebridade",1,2,0,0),
                ["ab1"] = ("Crianças Hiperativas",0,1,0,-1),
                ["ab2"] = ("Críticos Ranzinzas",0,-2,0,3),
                ["ab3"] = ("Artistas de Rua",-1,0,2,0),
                ["ab4"] = ("Operários",0,-1,0,2),
                ["ab5"] = ("Casal Apaixonado",0,2,-2,0),
                ["ab6"] = ("Crianças do Orfanato",0,0,2,-2),
                ["ab7"] = ("Idosos",0,0,-2,2),
                ["ab8"] = ("Estudantes",-1,0,2,0),
                ["ab9"] = ("Burgueses",3,0,0,-2),
                ["ab10"] = ("Músicos",0,2,-1,0),
                ["am1"] = ("Aristocratas",2,0,-2,0),
                ["am2"] = ("Banqueiros",0,2,-2,0),
                ["am3"] = ("Cientistas",0,-2,0,2),
                ["am4"] = ("Professores",0,0,-1,2),
                ["am5"] = ("Críticos Teatrais",-2,-2,0,0),
                ["am6"] = ("Empresários",2,-2,0,0),
                ["am7"] = ("Nobres",2,0,0,-2),
                ["am8"] = ("Diplomatas",2,-2,0,0),
                ["am9"] = ("Inventores",0,0,-2,2),
                ["am10"] = ("Alta Sociedade",2,0,0,0),
                ["ag1"] = ("Arruaceiros",0,0,2,-1),
                ["ag2"] = ("Apostadores",2,-1,0,0),
                ["ag3"] = ("Camelôs",0,2,0,-2),
                ["ag4"] = ("Marinheiros",1,0,1,0),
                ["ag5"] = ("Boêmios",0,1,2,0),
                ["ag6"] = ("Malandros",-1,0,3,0),
                ["ag7"] = ("Feirantes",0,2,-1,0),
                ["ag8"] = ("Viajantes",1,0,2,0),
                ["ag9"] = ("Vendedores Ambulantes",0,2,0,-1),
                ["ag10"] = ("Jogadores",2,0,1,0),
                ["ap1"] = ("Crianças",0,2,0,-1),
                ["ap2"] = ("Famílias",1,2,0,0),
                ["ap3"] = ("Professores",0,-1,0,2),
                ["ap4"] = ("Artistas",0,1,2,0),
                ["ap5"] = ("Músicos",0,2,-1,0),
                ["ap6"] = ("Voluntários",-1,2,0,0),
                ["ap7"] = ("Atores",0,1,0,1),
                ["ap8"] = ("Crianças do Orfanato",0,3,0,-2),
                ["ap9"] = ("Casais",0,2,-1,0),
                ["ap10"] = ("Sonhadores",0,1,1,0),
            };
            if (data.TryGetValue(id, out var d))
                return (id, d.name, d.f, d.c, d.i, d.t);
            // Fallback universal: qualquer público não cadastrado equipa com sucesso
            return (id, "Público Geral", 1, 0, 0, 0);
        }
    }
}
