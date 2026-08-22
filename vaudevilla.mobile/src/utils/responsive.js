import { Dimensions } from 'react-native';

const { width: W, height: H } = Dimensions.get('window');

export const SW = W;
export const SH = H;

// Escala horizontal: referência de 390pt (smartphone padrão).
// Encolhe em telas menores (mín 0.72) e limita em telas grandes (máx 1.2).
export const SCALE = Math.min(1.2, Math.max(0.72, W / 390));

// Escala vertical: referência de 844pt de altura.
// Ajuda telas baixas a não estourar na vertical (mín 0.75, máx 1.15).
export const VSCALE = Math.min(1.15, Math.max(0.75, H / 844));

// S(x): tamanho horizontal/fonte escalado.
// V(x): tamanho vertical (padding/margem/altura) escalado.
export const S = (px) => Math.round(px * SCALE);
export const V = (px) => Math.round(px * VSCALE);

export const isVerySmall = W < 340;

// Categorias de dispositivo baseadas na largura (mesma regra do palco de batalha).
export const IS_PHONE = W < 768;
export const IS_TABLET = W >= 768 && W < 1024;
export const IS_DESKTOP = W >= 1024;

// Largura máxima para conteúdos de menu em telas largas (PC/tablet).
// Em celulares o menu preenche a tela inteira como antes.
export const MENU_MAX = IS_PHONE ? null : 780;
export const WIDE_CONTENT = MENU_MAX
  ? { width: '100%', maxWidth: MENU_MAX, alignSelf: 'center' }
  : null;
