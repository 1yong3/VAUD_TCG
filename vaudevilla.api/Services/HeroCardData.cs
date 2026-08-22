using System;
using System.Collections.Generic;

namespace Vaudevilla.Api.Services
{
    public static class HeroCardData
    {
        public static readonly string[] AllHeroIds = new[]
        {
            "h1","h2","h3","h4","h5","h6","h7","h8","h9","h10",
            "hb1","hb2","hb3","hb4","hb5","hb6",
            "hm1","hm2","hm3","hm4","hm5","hm6",
            "hg1","hg2","hg3","hg4","hg5","hg6",
            "hp1","hp2","hp3","hp4","hp5","hp6",
            "palhaco_triste","palhaco_alegre","palhaco_trapalhao","palhaco_jovial",
            "magico_ilusionista","magico_misterio","magico_grandioso",
            "mimico_silencio","mimo_expressao","mimo_estatua"
        };

        public static (string id, string name, string cls, string clss, int f, int c, int i, int t, int contrato)? GetHero(string id)
        {
            var data = new Dictionary<string, (string name, string cls, string clss, int f, int c, int i, int t)>
            {
                ["h1"] = ("Palhaço Triste","palhaco","Palhaço",3,4,2,1),
                ["h2"] = ("Palhaço Alegre","palhaco","Palhaço",4,3,1,2),
                ["h3"] = ("Mágico Ilusionista","magico","Mágico",2,3,4,1),
                ["h4"] = ("Mágico Mistério","magico","Mágico",2,2,4,4),
                ["h5"] = ("Mímico Silêncio","mimico","Mimico",2,4,3,3),
                ["h6"] = ("Mimo Expressão","mimo","Mimo",2,1,4,3),
                ["h7"] = ("Palhaço Trapalhão","palhaco","Palhaço",3,1,4,2),
                ["h8"] = ("Mágico Grandioso","magico","Mágico",4,2,1,3),
                ["h9"] = ("Mimo Estátua","mimo","Mimo",1,3,2,4),
                ["h10"] = ("Palhaço Jovial","palhaco","Palhaço",2,4,3,1),
                // Bingo set
                ["hb1"] = ("Bingo","palhaco","Palhaço",2,5,5,3),
                ["hb2"] = ("Palhaço Balão","palhaco","Palhaço",2,4,4,3),
                ["hb3"] = ("Palhaça Pipoca","palhaco","Palhaço",4,5,3,2),
                ["hb4"] = ("Malabares Encantador","palhaco","Palhaço",3,2,5,4),
                ["hb5"] = ("Mímico Ferrugem","mimico","Mimico",6,2,4,1),
                ["hb6"] = ("Acrobata Girassol","palhaco","Palhaço",3,4,4,3),
                // Mandrake set
                ["hm1"] = ("Mandrake","magico","Mágico",5,4,2,4),
                ["hm2"] = ("Dama de Diamantes","magico","Mágico",5,3,2,4),
                ["hm3"] = ("Mágico dos Confetes","magico","Mágico",3,4,3,4),
                ["hm4"] = ("Hipnotizador Amador","magico","Mágico",3,4,2,5),
                ["hm5"] = ("Ilusionista Rubi","magico","Mágico",3,5,2,4),
                ["hm6"] = ("Mestre das Sombras","magico","Mágico",3,2,4,5),
                // Grogg set
                ["hg1"] = ("Grogg","mimico","Mimico",3,4,5,3),
                ["hg2"] = ("Mímico Charco","mimico","Mimico",2,4,3,5),
                ["hg3"] = ("Tagarela","mimico","Mimico",3,5,4,2),
                ["hg4"] = ("Escorregadio","mimico","Mimico",2,3,6,2),
                ["hg5"] = ("Maskel","mimico","Mimico",3,5,4,2),
                ["hg6"] = ("Keyfabe","mimico","Mimico",4,3,3,4),
                // Pedro set
                ["hp1"] = ("Pedro","mimo","Mimo",3,4,5,2),
                ["hp2"] = ("Pedrinho","mimo","Mimo",4,3,2,5),
                ["hp3"] = ("Pedrona","mimo","Mimo",5,4,3,2),
                ["hp4"] = ("Pedra","mimo","Mimo",2,5,4,3),
                ["hp5"] = ("Pedroca","mimo","Mimo",4,2,3,5),
                ["hp6"] = ("Pedrolo","mimo","Mimo",3,5,2,4),
                // Base set (sem foto)
                ["palhaco_triste"] = ("Palhaço Triste","palhaco","Palhaço",3,4,2,1),
                ["palhaco_alegre"] = ("Palhaço Alegre","palhaco","Palhaço",4,3,1,2),
                ["palhaco_trapalhao"] = ("Palhaço Trapalhão","palhaco","Palhaço",3,1,4,2),
                ["palhaco_jovial"] = ("Palhaço Jovial","palhaco","Palhaço",2,4,3,1),
                ["magico_ilusionista"] = ("Mágico Ilusionista","magico","Mágico",2,3,4,1),
                ["magico_misterio"] = ("Mágico Mistério","magico","Mágico",2,2,4,4),
                ["magico_grandioso"] = ("Mágico Grandioso","magico","Mágico",4,2,1,3),
                ["mimico_silencio"] = ("Mimíco Silêncio","mimico","Mimico",2,4,3,3),
                ["mimo_expressao"] = ("Mimo Expressão","mimo","Mimo",2,1,4,3),
                ["mimo_estatua"] = ("Mimo Estátua","mimo","Mimo",1,3,2,4),
            };
            if (data.TryGetValue(id, out var d))
                return (id, d.name, d.cls, d.clss, d.f, d.c, d.i, d.t, 2);
            return null;
        }
    }
}