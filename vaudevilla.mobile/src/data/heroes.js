const HEROES = {
  // Bingo set
  bingo:               { id:'bingo',               name:'Bingo',               class:'palhaco', classDisplay:'Palhaço', fame:2, charisma:5, improv:5, technique:3, _type:'Hero', contrato:2},
  balao:               { id:'balao',               name:'Palhaço Balão',       class:'palhaco', classDisplay:'Palhaço', fame:2, charisma:4, improv:4, technique:3, _type:'Hero', contrato:2},
  pipoca:              { id:'pipoca',              name:'Palhaça Pipoca',      class:'palhaco', classDisplay:'Palhaço', fame:4, charisma:5, improv:3, technique:2, _type:'Hero', contrato:2},
  malabares_encantador:{ id:'malabares_encantador',name:'Malabares Encantador',class:'palhaco', classDisplay:'Palhaço', fame:3, charisma:2, improv:5, technique:4, _type:'Hero', contrato:2},
  ferrugem:            { id:'ferrugem',            name:'Mímico Ferrugem',     class:'mimico',  classDisplay:'Mimico',  fame:6, charisma:2, improv:4, technique:1, _type:'Hero', contrato:2},
  girassol:            { id:'girassol',            name:'Acrobata Girassol',   class:'palhaco', classDisplay:'Palhaço', fame:3, charisma:4, improv:4, technique:3, _type:'Hero', contrato:2},
  // Mandrake set
  mandrake:            { id:'mandrake',            name:'Mandrake',            class:'magico',  classDisplay:'Mágico',  fame:5, charisma:4, improv:2, technique:4, _type:'Hero', contrato:2},
  dama_de_diamantes:   { id:'dama_de_diamantes',   name:'Dama de Diamantes',   class:'magico',  classDisplay:'Mágico',  fame:5, charisma:3, improv:2, technique:4, _type:'Hero', contrato:2},
  magico_do_confete:   { id:'magico_do_confete',   name:'Mágico dos Confetes', class:'magico',  classDisplay:'Mágico',  fame:3, charisma:4, improv:3, technique:4, _type:'Hero', contrato:2},
  hipnotizador_amador: { id:'hipnotizador_amador', name:'Hipnotizador Amador', class:'magico',  classDisplay:'Mágico',  fame:3, charisma:4, improv:2, technique:5, _type:'Hero', contrato:2},
  rubi:                { id:'rubi',                name:'Ilusionista Rubi',    class:'magico',  classDisplay:'Mágico',  fame:3, charisma:5, improv:2, technique:4, _type:'Hero', contrato:2},
  sombras:             { id:'sombras',             name:'Mestre das Sombras',  class:'magico',  classDisplay:'Mágico',  fame:3, charisma:2, improv:4, technique:5, _type:'Hero', contrato:2},
  // Grogg set
  grogg:               { id:'grogg',               name:'Grogg',               class:'mimico',  classDisplay:'Mimico',  fame:3, charisma:4, improv:5, technique:3, _type:'Hero', contrato:2},
  charco:              { id:'charco',              name:'Mímico Charco',       class:'mimico',  classDisplay:'Mimico',  fame:2, charisma:4, improv:3, technique:5, _type:'Hero', contrato:2},
  tagarela:            { id:'tagarela',            name:'Tagarela',            class:'mimico',  classDisplay:'Mimico',  fame:3, charisma:5, improv:4, technique:2, _type:'Hero', contrato:2},
  escorregadio:        { id:'escorregadio',        name:'Escorregadio',        class:'mimico',  classDisplay:'Mimico',  fame:2, charisma:3, improv:6, technique:2, _type:'Hero', contrato:2},
  maskel:              { id:'maskel',              name:'Maskel',              class:'mimico',  classDisplay:'Mimico',  fame:3, charisma:5, improv:4, technique:2, _type:'Hero', contrato:2},
  wwe_mimico:          { id:'wwe_mimico',          name:'Keyfabe',             class:'mimico',  classDisplay:'Mimico',  fame:4, charisma:3, improv:3, technique:4, _type:'Hero', contrato:2},
};

export const getHero = (id) => HEROES[id] || null;
export const getAllHeroes = () => Object.values(HEROES).filter((v,i,a) => a.findIndex(x => x.id === v.id) === i);
export default HEROES;
