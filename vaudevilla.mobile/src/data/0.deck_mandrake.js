// ======================================================
// VAUDEVILLA TCG
// DECK - MANDRAKE
// Facção: Mágicos
// ======================================================

const heroisDisponiveis = [

{
    id:"mandrake",
    nome:"Mandrake",
    classe:"mágico",

    fama:5,
    carisma:4,
    improviso:2,
    tecnica:4,

    efeito:"Quando vencer por Técnica descarte um Público do herói adversário."
},

{
    id:"dama_de_diamantes",
    nome:"Dama de Diamantes",
    classe:"mágico",

    fama:5,
    carisma:3,
    improviso:2,
    tecnica:4,

    //efeito:"Sempre que um atributo for sorteado pode rolar novamente uma vez."
},

{
    id:"magico_do_confete",
    nome:"Mágico dos Confetes",
    classe:"palhaço",

    fama:3,
    carisma:4,
    improviso:3,
    tecnica:4,

    //efeito:"No início do confronto veja o atributo sorteado antes do adversário."
},

{
    id:"hipnotizador_amador",
    nome:"Hipnotizador Amador",
    classe:"mágico",

    fama:3,
    carisma:4,
    improviso:2,
    tecnica:5,

    //efeito:"O herói adversário perde 1 Carisma durante este confronto."
},

{
    id:"rubi",
    nome:"Ilusionista Rubi",
    classe:"mágico",

    fama:3,
    carisma:5,
    improviso:2,
    tecnica:4,

    //efeito:"Quando vencer ganha +1 de Fama permanente."
},

{
    id:"sombras",
    nome:"Mestre das Sombras",
    classe:"mágico",

    fama:3,
    carisma:2,
    improviso:4,
    tecnica:5,

    //efeito:"Ignora o primeiro efeito de Sabotagem usado pelo adversário."
}

];
//==================================================
// SABOTAGENS
//==================================================

const sabotagensDisponiveis=[

{
id:"hipnose",
nome:"Hipnose",

efeito:"O herói adversário perde -2 Carisma neste confronto."
},

{
id:"espelhos",
nome:"Espelhos Místicos",

efeito:"Copie os bônus de um Público adversário e substitua em um dos seu público."
},

{
id:"cortina_fumaca",
nome:"Cortina de Fumaça",

efeito:"O adversário perde 2 Improviso."
},

{
id:"caixa_misteriosa",
nome:"Caixa Misteriosa",

efeito:"Compre uma carta a mais na sua proxima fase de preparação."
},

{
id:"desaparecimento",
nome:"Desaparecimento",

efeito:"Descarte um Público do herói adversário."
},

{
id:"maos_invisiveis",
nome:"Mãos Invisíveis",

efeito:"Troque um Público entre dois heróis."
},

{
id:"manipular_destino",
nome:"Manipular Destino",

efeito:"Escolha novamente o atributo do confronto."
},

{
id:"publico_comprado",
nome:"Público Comprado",

efeito:"+2 Fama para seu herói."
},

{
id:"contrato_exclusivo",
nome:"Contrato Exclusivo",

efeito:"O herói adversário perde -2 Fama e -1 Carisma."
},

{
id:"grande_ilusao",
nome:"Grande Ilusão",

efeito:"Anule o efeito do Sabotagem adversário."
}

];


//==================================================
// PÚBLICOS
//==================================================

const publicosDisponiveis=[

{
id:"aristocratas",
tipo:"Aristocratas",

bonus:{
fama:2,
improviso:-2
},
},

{
id:"banqueiros",
tipo:"Banqueiros",

bonus:{
carisma:2,
improviso:-2
},
},

{
id:"cientistas",
tipo:"Cientistas",

bonus:{
carisma:-2,
tecnica:2
},
},

{
id:"professores",
tipo:"Professores",

bonus:{
improviso:-1,
tecnica:2
},
},

{
id:"criticos_teatrais",
tipo:"Críticos Teatrais",

bonus:{
fama:-2,
carisma:2
},

{
id:"empresarios",
tipo:"Empresários",

bonus:{
fama:2,
carisma:-2
},
},

{
id:"nobres",
tipo:"Nobres",

bonus:{
fama:2,
tecnica:-2
},
},

{
id:"diplomatas",
tipo:"Diplomatas",

bonus:{
fama:2,
carisma:-2
},
},

{
id:"inventores",
tipo:"Inventores",

bonus:{
improviso:-2,
tecnica:2
},
},

{
id:"alta_sociedade",
tipo:"Alta Sociedade",

bonus:{
fama:2,
tecnica:-1
},
}
];
