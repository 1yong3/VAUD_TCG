// ======================================================
// VAUDEVILLA TCG
// DECK - GROGG
// Facção: Mímicos
// ======================================================

const heroisDisponiveis = [

{
    id:"grogg",
    nome:"Grogg",
    classe:"mimico",

    fama:3,
    carisma:4,
    improviso:5,
    tecnica:3,

    efeito:"Quando vencer por Improviso descarte um Público do herói adversário."
},

{
    id:"charco",
    nome:"Charco",
    classe:"mimico",

    fama:2,
    carisma:4,
    improviso:5,
    tecnica:3,

    //efeito:"Sempre que perder um Público ganha +1 Improviso."
},

{
    id:"tagarela",
    nome:"Tagarela",
    classe:"mimico",

    fama:3,
    carisma:5,
    improviso:4,
    tecnica:2,

    //efeito:"Quando usar um Sabotagem ganha +1 Carisma neste confronto."
},

{
    id:"escorregadio",
    nome:"Escorregadio",
    classe:"mimico",

    fama:2,
    carisma:3,
    improviso:6,
    tecnica:2,

    //efeito:"Ignora o primeiro efeito negativo recebido."
},

{
    id:"charlatrao",
    nome:"Charlatrão",
    classe:"mimico",

    fama:3,
    carisma:5,
    improviso:4,
    tecnica:2,

    //efeito:"Pode trocar Improviso por Carisma durante o confronto."
},

{
    id:"wwe_mimico",
    nome:"Mascara,
    classe:"mimico",

    fama:3,
    carisma:3,
    improviso:4,
    tecnica:4,

    //efeito:"Quando vencer ganhe +1 Fama permanente."
}

];
//======================================================
// PÚBLICOS
//======================================================

const publicosDisponiveis = [

{
id:"arruaceiros",
tipo:"Arruaceiros",

bonus:{
improviso:2,
tecnica:-1
},
},

{
id:"apostadores",
tipo:"Apostadores",

bonus:{
fama:2,
carisma:-1
},
},

{
id:"camelôs",
tipo:"Camelôs",

bonus:{
carisma:2,
tecnica:-2
},
},

{
id:"marinheiros",
tipo:"Marinheiros",

bonus:{
fama:1,
improviso:1
},
},

{
id:"boemios",
tipo:"Boêmios",

bonus:{
carisma:1,
improviso:2
},
},

{
id:"malandros",
tipo:"Malandros",

bonus:{
improviso:3,
fama:-1
},
},

{
id:"feirantes",
tipo:"Feirantes",

bonus:{
carisma:2,
improviso:-1
},
},

{
id:"viajantes",
tipo:"Viajantes",

bonus:{
fama:1,
improviso:2
},
},

{
id:"vendedores",
tipo:"Vendedores Ambulantes",

bonus:{
carisma:2,
tecnica:-1
},
},

{
id:"jogadores",
tipo:"Jogadores",

bonus:{
fama:2,
improviso:1
},
}   
];
//======================================================
// SABOTAGENS
//======================================================

const sabotagensDisponiveis = [

{
id:"croac",
nome:"CROAC!",

efeito:"O herói adversário perde -2 Carisma neste confronto."
},

{
id:"piada_sem_graca",
nome:"Piada Sem Graça",

efeito:"O herói adversário perde -2 Fama."
},

{
    id:"trocadilho",
    nome:"Trocadilho",

    efeito:"+3 Improviso para seu herói."
},

{
id:"pegadinha",
nome:"Pegadinha",

efeito:"O adversário descarta um Público proprio."
},

{
id:"banana_no_palco",
nome:"Casca de Banana",

efeito:"O herói adversário perde -2 Técnica."
},

{
id:"fala_demais",
nome:"Fala Demais",

efeito:"+2 Carisma e +1 Improviso."
},

{
id:"bagunca_total",
nome:"Bagunça Total",

efeito:"Troque Carisma e Improviso dos dois heróis até o fim do confronto."
},

{
//id:"confusao",
//nome:"Confusão Generalizada",

//efeito:"Escolha novamente o atributo do confronto."
},

{
id:"golpe_baixo",
nome:"Golpe Baixo",

efeito:"O herói adversário perde -3 Improviso."
},

{
id:"grande_trapaca",
nome:"Grande Trapaça",

efeito:"Se vencer este confronto receba +1 Aplauso."
}

];
