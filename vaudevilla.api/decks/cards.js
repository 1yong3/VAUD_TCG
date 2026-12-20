// ---- CARDS DATA ----

const HEROES = [
  { id:'h1', name:'Palhaço Triste',  cls:'palhaco', clss:'Palhaço', f:3, c:4, i:2, t:1 },
  { id:'h2', name:'Palhaço Alegre',  cls:'palhaco', clss:'Palhaço', f:4, c:3, i:1, t:2 },
  { id:'h7', name:'Palhaço Trapalhão',cls:'palhaco',clss:'Palhaço', f:3, c:1, i:4, t:2 },
  { id:'h10',name:'Palhaço Jovial',  cls:'palhaco', clss:'Palhaço', f:2, c:4, i:3, t:1 },
  { id:'h3', name:'Mágico Ilusionista', cls:'magico',clss:'Mágico', f:2, c:3, i:4, t:1 },
  { id:'h4', name:'Mágico Mistério',cls:'magico', clss:'Mágico', f:2, c:2, i:4, t:4 },
  { id:'h8', name:'Mágico Grandioso',cls:'magico',clss:'Mágico', f:4, c:2, i:1, t:3 },
  { id:'h5', name:'Mimíco Silêncio',  cls:'mimico',   clss:'Mimico',   f:2, c:4, i:3, t:3 },
  { id:'h6', name:'Mimo Expressão', cls:'mimo',   clss:'Mimo',   f:2, c:1, i:4, t:3 },
  { id:'h9', name:'Mimo Estátua',   cls:'mimo',   clss:'Mimo',   f:1, c:3, i:2, t:4 },
]

const AUDIENCES = [
  { id:'a1', name:'Fã Entusiasta',    b:{f:2,c:0,i:0,t:0} },
  { id:'a2', name:'Crítico de Arte',  b:{f:0,c:0,i:0,t:2} },
  { id:'a3', name:'Plateia Animada',  b:{f:0,c:2,i:0,t:0} },
  { id:'a4', name:'Improvisador',     b:{f:0,c:0,i:2,t:-1} },
  { id:'a5', name:'Fã Leal',          b:{f:1,c:1,i:0,t:0} },
  { id:'a6', name:'Conhecedor',       b:{f:0,c:0,i:1,t:1} },
  { id:'a7', name:'Aplaudidor',       b:{f:2,c:1,i:-2,t:-1} },
  { id:'a8', name:'Técnico de Palco', b:{f:0,c:0,i:0,t:1} },
  { id:'a9', name:'Repórter',         b:{f:2,c:0,i:-2,t:0} },
  { id:'a10',name:'Fã Clube',         b:{f:1,c:2,i:-2,t:-1} },
  { id:'a11',name:'Fotógrafo',        b:{f:1,c:0,i:0,t:0} },
  { id:'a12',name:'Admirador Secreto',b:{f:0,c:1,i:0,t:1} },
  { id:'a13',name:'Coringa da Plateia',b:{f:1,c:1,i:1,t:0} },
  { id:'a14',name:'Veterano',         b:{f:2,c:0,i:0,t:1} },
  { id:'a15',name:'Celebridade',      b:{f:1,c:2,i:0,t:0} },
]

const SABOTAGES = [
  { id:'e1', name:'Vaia!',            desc:'Oponente +1 Vaia',              fx:'boo' },
  { id:'e2', name:'Bis!',             desc:'Seu heroi +2 em tudo',         fx:'buffAll' },
  { id:'e3', name:'Medo de Palco',    desc:'Heroi oponente -1 em tudo',    fx:'nerfAll' },
  { id:'e4', name:'Holofote',         desc:'Seu heroi +3 de Fama',         fx:'buffF' },
  { id:'e5', name:'Aplausos',         desc:'Ganhe +1 Aplauso',             fx:'applause' },
  { id:'e6', name:'Tomate!',          desc:'Oponente +1 Vaia',             fx:'boo' },
  { id:'e7', name:'Improviso',        desc:'Seu heroi +3 de Improviso',    fx:'buffI' },
  { id:'e8', name:'Truque Sujo',      desc:'Oponente perde 1 publico',     fx:'rmAud' },
  { id:'e9', name:'Gran Finale',      desc:'Seu heroi +2 de Tecnica',      fx:'buffT' },
  { id:'e10',name:'Silencio',         desc:'Heroi oponente -2 Carisma',    fx:'nerfC' },
]
