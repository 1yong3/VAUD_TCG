// ======================================================
// VAUDEVILLA TCG
// DECK - BINGO
// Facção: Palhaços
// ======================================================

const heroisDisponiveis = [

{
    id: "bingo",
    nome: "Bingo",
    classe: "palhaço",

    fama: 2,
    carisma: 5,
    improviso: 5,
    tecnica: 3,

    efeito: "Sempre que anexar duas cartas de Público em Bingo, ganha +1 de Fama."
},
{
    id: "balao",
    nome: "Palhaço Balão",
    classe: "palhaço",

    fama: 2,
    carisma: 4,
    improviso: 4,
    tecnica: 3,

   //efeito: "Quando perder um Público compre outro."
},
{
    id: "pipoca",
    nome: "Palhaça Pipoca",
    classe: "palhaço",

    fama: 4,
    carisma: 5,
    improviso: 3,
    tecnica: 2,

    //efeito: "Quando vencer por Carisma ganha +1 Carisma permanente."
},
{
    id: "malabares_encantador",
    nome: "Malabares Encantador",
    classe: "magico",

    fama: 3,
    carisma: 2,
    improviso: 5,
    tecnica: 4,

   //efeito: "Ignora o primeiro efeito negativo de um Público."
},
{
    id: "ferrugem",
    nome: "Mímico Ferrugem",
    classe: "mimico",

    fama: 6,
    carisma: 2,
    improviso: 4,
    tecnica: 1,

   //efeito: "Entra em jogo com um Público extra."
},
{
    id: "girassol",
    nome: "Acrobata Girassol",
    classe: "palhaço",

    fama: 3,
    carisma: 4,
    improviso: 4,
    tecnica: 3,

    //efeito: "Empates contam como vitória."
}
];
//=======================================================
// SABOTAGENS
//=======================================================

const sabotagensDisponiveis = [

{
    id:"torta_na_cara",
    nome:"Torta na Cara!",
    efeito:"Troque Técnica e Improviso dos dois heróis até o fim do confronto."
},

{
    id:"confete_infinito",
    nome:"Confete Infinito",
    efeito:"Compre uma carta do deck e de sabotagem a mais na sua proxima fase de Preparação1."
},

{
    id:"nariz_vermelho",
    nome:"Nariz Vermelho",
    efeito:"O herói adversário perde -3 de Fama neste confronto."
},

{
    id:"sapato_gigante",
    nome:"Sapato Gigante",
    efeito:"+2 Improviso +1 Carisma para seu herói."
},

{
    id:"piada_improvisada",
    nome:"Piada Improvisada",
    efeito:"+3 Improviso neste confronto."
},

{
    id:"risada_contagiante",
    nome:"Risada Contagiante",
    efeito:"+2 Carisma para o seu heroi.
},

{
    id:"show_improvisado",
    nome:"Show Improvisado",
    efeito:"Se o Heroi do confronto for Palhaço, Role novamente o atributo do confronto."
},

{
    id:"vaudeville_hook",
    nome:"Puxada Estratégica",
    efeito:"Se o Heroi do Confronto for Palhaço, Descarte um Público do herói adversário."
},

{
    id:"banheira_explosiva",
    nome:"Banheira Explosiva",
    efeito:"O herói inimigo perde -3 Técnica."
},

{
    id:"grande_final",
    nome:"Grande Final",
    efeito:"Se vencer este confronto por Improviso receba +1 Aplauso."
}
];
//=======================================================
// PÚBLICOS
//=======================================================

const publicosDisponiveis = [

{
id:"criancas_hiperativas",
tipo:"Crianças Hiperativas",

bonus:{
carisma:2,
tecnica:-2
},
},

{
id:"criticos_ranzinzas",
tipo:"Críticos Ranzinzas",

bonus:{
fama:-2,
tecnica:1
},
},

{
id:"artistas_rua",
tipo:"Artistas de Rua",

bonus:{
fama:-1,
improviso:2
},
},

{
id:"operarios",
tipo:"Operários",

bonus:{
carisma:-1,
tecnica:2
},
},

{
id:"casal_apaixonado",
tipo:"Casal Apaixonado",

bonus:{
carisma:2,
improviso:-2
},
},

{
id:"criancas_orfanato",
tipo:"Crianças do Orfanato",

bonus:{
carisma:2,
tecnica:-1
},
},

{
id:"idosos",
tipo:"Idosos",

bonus:{
fama:2,
tecnica:-2
},
},

{
id:"estudantes",
tipo:"Estudantes",

bonus:{
fama:-1,
improviso:2
},
},

{
id:"aplaudidor",
tipo:"Aplaudidor",

bonus:{
fama:2,
tecnica:-2
},
},

{
id:"musicos",
tipo:"Músicos",

bonus:{
carisma:2,
improviso:-1
},
},
];
