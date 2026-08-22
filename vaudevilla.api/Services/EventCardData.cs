using System;
using System.Collections.Generic;

namespace Vaudevilla.Api.Services
{
    public static class EventCardData
    {
        public static readonly string[] AllEventIds = new[]
        {
            "e1","e2","e3","e4","e5","e6","e7","e8","e9","e10",
            "eb1","eb2","eb3","eb4","eb5","eb6","eb7","eb8","eb9","eb10","eb11",
            "em1","em2","em3","em4","em5","em6","em7","em8","em9","em10",
            "eg1","eg2","eg3","eg4","eg5","eg6","eg7","eg8","eg9","eg10",
            "eg11","eg12","eg13",
            "ep1","ep2","ep3","ep4","ep5","ep6","ep7","ep8","ep9","ep10"
        };

        public static (string id, string name, string desc, string fx)? GetEvent(string id)
        {
            var data = new Dictionary<string, (string name, string desc, string fx)>
            {
                // Global events
                ["e1"] = ("Vaias","Oponente +1 Vaia","boo"),
                ["e2"] = ("Aplausos","+1 Aplauso","applause"),
                ["e3"] = ("Torta na Cara","Herói adversário -2 Carisma","nerfC"),
                ["e4"] = ("Sapato Solado","Herói adversário -3 Técnica","nerfT"),
                ["e5"] = ("Escorregão","Herói adversário -3 Improviso","nerfI"),
                ["e6"] = ("Nevoeiro","Herói adversário -3 Fama","nerfF"),
                ["e7"] = ("Caco de Vidro","Herói adversário -2 Tecnica e -1 Carisma","nerfFC"),
                ["e8"] = ("Gás Tonteante","Todos atributos -1","nerfAll"),
                ["e9"] = ("Gran Finale","Se vencer +1 Aplauso","winApp"),
                ["e10"] = ("Grande Ilusão","Se o herói for Mágico, desative um Público adversário escolhido","deactivateAud"),
                // Bingo
                ["eb1"] = ("Palhaçada","Adversário perde 2 Carisma","nerfC"),
                ["eb2"] = ("Confete Infinito","Compre uma carta a mais na sua próxima vez","extraDraw"),
                ["eb3"] = ("Nariz Vermelho","Herói adversário -3 de Fama","nerfF"),
                ["eb4"] = ("Mímica","Anule o evento adversário","negate"),
                ["eb5"] = ("Roda Gigante","+2 em todos os atributos","buffAll"),
                ["eb6"] = ("Malabares","+3 Improviso","buffI"),
                ["eb7"] = ("Show Improvisado","Se o herói do confronto for Palhaço, role novamente o atributo do confronto","reroll"),
                ["eb8"] = ("União","Adversário +1 Vaia","boo"),
                ["eb9"] = ("Bola Murcha","Adversário perde 1 Técnica","nerfT"),
                ["eb10"] = ("Trapézio","+2 Carisma","buffC"),
                ["eb11"] = ("Puxada Estratégica","Compre 1 carta extra na próxima preparação","extraDraw"),
                // Mandrake
                ["em1"] = ("Hipnose","Herói adversário -2 Carisma neste confronto","nerfC"),
                ["em2"] = ("Espelhos Místicos","Troque atributos entre dois públicos neste confronto","copyAud"),
                ["em3"] = ("Cortina de Fumaça","Adversário perde 2 Improviso","nerfI2"),
                ["em4"] = ("Caixa Misteriosa","Compre uma carta a mais na sua próxima fase de preparação","extraDraw"),
                ["em5"] = ("Desaparecimento","Inative um Público do herói adversário neste confronto","pickAud"),
                ["em6"] = ("Mãos Invisíveis","Troque um Público entre dois heróis (temporário)","swapAud"),
                ["em7"] = ("Manipular Destino","Escolha novamente o atributo do confronto","reroll"),
                ["em8"] = ("Ilusionismo","+2 Técnica","buffT"),
                ["em9"] = ("Contrato Exclusivo","Herói adversário -2 Fama e -1 Carisma","nerfFC"),
                ["em10"] = ("Mágica","+2 em todos os atributos","buffAll"),
                // Grogg
                ["eg1"] = ("Gargalhada","Adversário +1 Vaia","boo"),
                ["eg2"] = ("Piada Sem Graça","O herói adversário perde 2 Fama","nerfF2"),
                ["eg3"] = ("Sapatos Barulhentos","Herói adversário -2 Carisma","nerfC"),
                ["eg4"] = ("Cara de Tacho","+3 Improviso","buffI"),
                ["eg5"] = ("Trapalhada","Adversário perde 1 de todos os atributos","nerfAll"),
                ["eg6"] = ("Piada Interna","Anule o evento adversário","negate"),
                ["eg7"] = ("Careta","+3 Fama","buffF"),
                ["eg8"] = ("Confusão Generalizada","Escolha novamente o atributo do confronto","reroll"),
                ["eg9"] = ("Golpe Baixo","O herói adversário perde 3 Improviso","nerfI"),
                ["eg10"] = ("Técnica Secreta","Herói adversário -3 Técnica","nerfT"),
                ["eg11"] = ("Pegadinha","O adversário descarta um Público próprio","pickAud"),
                ["eg12"] = ("Fala Demais","+2 Carisma e +1 Improviso","buffIC"),
                ["eg13"] = ("Bagunça Total","Troque Carisma e Improviso dos dois heróis","swapCI"),
                // Pedro
                ["ep1"] = ("Abraço","+1 Aplauso","applause"),
                ["ep2"] = ("Amizade Verdadeira","Recupere um Público descartado","drawAud"),
                ["ep3"] = ("Fofoca","Se o seu heroi em confronto for um Mímico Adversário +1 Vaia","boo"),
                ["ep4"] = ("Risada Contagiante","+2 Carisma","buffC"),
                ["ep5"] = ("Dança","Heroi Adversário -2 Improviso","nerfI2"),
                ["ep6"] = ("Drama","Adversário perde 1 de todos os atributos","nerfAll"),
                ["ep7"] = ("História Triste","Heroi Adversário -3 Fama","nerfF"),
                ["ep8"] = ("Abraço de Urso","+2 em todos os atributos","buffAll"),
                ["ep9"] = ("História Comovente","+2 Carisma","buffC"),
                ["ep10"] = ("Amigo Imaginário","Troque um Público entre dois heróis (temporário)","swapAud"),
            };
            if (data.TryGetValue(id, out var d))
                return (id, d.name, d.desc, d.fx);
            return null;
        }
    }
}