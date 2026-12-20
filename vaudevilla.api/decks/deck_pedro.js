// ======================================================
// VAUDEVILLA TCG
// DECK - PEDRO
// Facção: Mímicos
// ======================================================

const heroisDisponiveis = [

{
    id:"pedro",
    nome:"Pedro",
    classe:"mimico",

    fama:2,
    carisma:6,
    improviso:4,
    tecnica:3,

    efeito:"Sempre que ganhar um Aplauso receba +1 Carisma permanente."
},

{
    id:"fantocheiro",
    nome:"Fantocheiro",
    classe:"mimico",

    fama:2,
    carisma:5,
    improviso:4,
    tecnica:3,

    //efeito:"Quando anexar um Público compre outro."
},

{
    id:"menino_sonhador",
    nome:"Menino Sonhador",
    classe:"mimico",

    fama:2,
    carisma:6,
    improviso:4,
    tecnica:2,

    //efeito:"Empates contam como vitória."
},

{
    id:"amigo_imaginario",
    nome:"Amigo Imaginário",
    classe:"mimico",

    fama:3,
    carisma:5,
    improviso:3,
    tecnica:3,

    //efeito:"O primeiro Sabotagem adversário não tem efeito."
},

{
    id:"pequeno_artista",
    nome:"Pequeno Artista",
    classe:"mimico",

    fama:3,
    carisma:5,
    improviso:3,
    tecnica:3,

    //efeito:"Quando vencer por Carisma ganhe +1 Fama."
},

{
    id:"sorriso_silencioso",
    nome:"Sorriso Silencioso",
    classe:"mimico",

    fama:3,
    carisma:5,
    improviso:2,
    tecnica:4,

    //efeito:"Ignora a primeira penalidade de Carisma."
}

];
//======================================================
// PÚBLICOS
//======================================================

const publicosDisponiveis = [

{
id:"criancas",
tipo:"Crianças",

bonus:{
carisma:2,
tecnica:-1
},
},

{
id:"familias",
tipo:"Famílias",

bonus:{
carisma:2,
fama:1
},
},

{
id:"professores",
tipo:"Professores",

bonus:{
tecnica:2,
carisma:-1
},
},

{
id:"artistas",
tipo:"Artistas",

bonus:{
carisma:1,
improviso:2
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

{
id:"voluntarios",
tipo:"Voluntários",

bonus:{
carisma:2,
fama:-1
},
},

{
id:"atores",
tipo:"Atores",

bonus:{
carisma:1,
tecnica:1
},
},

{
id:"orfanato",
tipo:"Crianças do Orfanato",

bonus:{
carisma:3,
tecnica:-2
},
},

{
id:"casais",
tipo:"Casais",

bonus:{
carisma:2,
improviso:-1
},
},

{
id:"sonhadores",
tipo:"Sonhadores",

bonus:{
carisma:1,
improviso:1
},
}

];
//======================================================
// SABOTAGENS
//======================================================

const sabotagensDisponiveis = [

{
id:"fantoche_falante",
nome:"Fantoche Falante",

efeito:"+3 Carisma para seu herói."
},

{
id:"amizade",
nome:"Amizade Verdadeira",

efeito:"Recupere um Público descartado."
},

{
id:"pequeno_show",
nome:"Pequeno Show",

efeito:"+1 em todos os atributos neste confronto."
},

{
//id:"palmas_sinceras",
//nome:"Palmas Sinceras",

//efeito:"Ganhe +1 Aplauso."
},

{
id:"emocionar_plateia",
nome:"Emocionar a Plateia",

efeito:"+2 Carisma e +1 Fama."
},

{
id:"coracao_gigante",
nome:"Coração Gigante",

efeito:"O herói adversário perde -2 Carisma."
},

{
id:"brincadeira_inocente",
nome:"Brincadeira Inocente",

efeito:"+2 Improviso para seu herói."
},

{
id:"ultimo_aplauso",
nome:"Último Aplauso",

efeito:"Se vencer este confronto ganhe +1 Aplauso."
},

{
id:"historia_comovente",
nome:"História Comovente",

efeito:"+2 Carisma e compre um Público."
},

{
id:"sorriso_do_grogg",
nome:"Sorriso do Grogg",

efeito:"Seu herói recebe +2 Carisma e +2 Improviso neste confronto."
}

];
