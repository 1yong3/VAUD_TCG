import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Modal, Image, Dimensions, Animated, PanResponder, Alert, Easing } from 'react-native';
import { COLORS } from '../theme/theme';
import Card from '../components/Card';
import { API_CARDS_URL } from '../config';
import { loadCards } from '../services/supabase/cards';
import { supabase } from '../lib/supabase';
import { CARD_IMAGES } from '../constants/cardImages';
import { getSabotageEffect, getStatDelta } from '../constants/sabotageEffects';
import HEROES from '../data/heroes';
import PUBLICS from '../data/audiences';
import { SABOTAGE_CARDS } from '../data/sabotages';
import MuteButton from '../components/MuteButton';
import CombatArena from '../animations/combat/CombatArena';
import { S, V } from '../utils/responsive';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { height: SH, width: SW } = Dimensions.get('window');
const CARD_H = Math.round(SH * 0.15);
const STAGE_H = Math.round(SH * 0.22);
const TINY_H = Math.round(SH * 0.10);
const CARD_W = Math.round(CARD_H / 1.55);
const STAGE_W = Math.round(STAGE_H / 1.55);
// Responsive scaling: detect device size category for medium phones, tablets, and desktop/web
const isTablet = SW >= 768;
const isDesktop = SW >= 1024;
// Mobile layout applies to ANY sub-tablet screen (covers wide phones, landscape, split-view)
const isSmallScreen = SW < 768;
const CARD_SCALE = 1.0; // hand card scale
// Desktop/tablet: the whole layout scales down proportionally as the screen gets shorter, so cards
// never clip. At 1000px height the scale is 1.0 (reference); below that it shrinks.
const FIT_SCALE = !isSmallScreen ? Math.min(1, Math.max(0.6, SH / 1000)) : 1;
// Desktop/tablet: stage follows the fit; the user's hand grows to fill the remaining space (min 60px opp).
const HAND_HEADROOM = !isSmallScreen ? 165 : 0;
const OPP_HAND_MIN_PX = !isSmallScreen ? 40 : 0;
const USER_HAND_TARGET_PX = !isSmallScreen ? 220 * FIT_SCALE : 0;
// Stage slots are rendered 1.3x taller than STAGE_H; reserve that real height + a bottom cushion.
const STAGE_RESERVE = !isSmallScreen ? 2 * STAGE_H * FIT_SCALE * 1.1 : 0;
const FIT_CUSHION = !isSmallScreen ? 112 : 0;
let userHandPx = !isSmallScreen ? USER_HAND_TARGET_PX : 0;
let oppHandPx = !isSmallScreen ? SH - FIT_CUSHION - STAGE_RESERVE - userHandPx - HAND_HEADROOM : 0;
if (oppHandPx < OPP_HAND_MIN_PX) {
  oppHandPx = OPP_HAND_MIN_PX;
  userHandPx = SH - FIT_CUSHION - STAGE_RESERVE - oppHandPx - HAND_HEADROOM;
}
const USER_HAND_SCALE_DESKTOP = !isSmallScreen ? Math.max(0.5, userHandPx / STAGE_H) : CARD_SCALE;
const HAND_SCALE_DESKTOP = !isSmallScreen ? Math.max(0.3, oppHandPx / STAGE_H) : CARD_SCALE;
const STAGE_SCALE = isSmallScreen ? 1.0 : isTablet ? 1.15 * FIT_SCALE : 1.0 * FIT_SCALE; // stage card scale
const STAGE_CARD_BOOST = 1.3; // heróis em campo 30% maiores (bem visíveis)
const REG_STAGE_SCALE = isSmallScreen
  ? Math.min(STAGE_SCALE * STAGE_CARD_BOOST, 1.1)   // celular: cabe sem sobrepor a barra central
  : STAGE_SCALE * STAGE_CARD_BOOST;                 // tablet/desktop mantém
const MOBILE_STAGE_SCALE = Math.max(0.6, Math.min(
  1.05 * STAGE_CARD_BOOST,
  ((SW - 86 - 14) - Math.round(SW * 0.08)) / 2 / STAGE_W
));
const LY = {
  turnbar: Math.round(SH * 0.05),
  cardH: CARD_H,
  stageH: STAGE_H,
  tinyH: TINY_H,
  cardGap: isTablet ? SW * 0.03 : SW * 0.04,
  handH: CARD_H + 20,
  tinyHandH: TINY_H + 10,
};

const PHASE_LABELS = {
  Prep1A: 'FASE DE PREPARAÇÃO 1', Prep1B: 'FASE DE PREPARAÇÃO 1',
  Prep2A: 'FASE DE PREPARAÇÃO 2', Prep2B: 'FASE DE PREPARAÇÃO 2',
  Sabotage: 'FASE DE SABOTAGEM', PickA: 'ESCOLHA O HERÓI',
  PickB: 'ESCOLHA O HERÓI', Chain: 'CONFRONTO', GameOver: 'Fim de Jogo',
};
// Shorter labels for small-screen turn bar
const PHASE_LABELS_SMALL = {
  Prep1A: 'Preparo 1', Prep1B: 'Preparo 1',
  Prep2A: 'Preparo 2', Prep2B: 'Preparo 2',
  Sabotage: 'Sabotagem', PickA: 'Escolha',
  PickB: 'Escolha', Chain: 'Confronto', GameOver: 'Fim',
};

const ATTR_ICONS = { f: '🌟', c: '💜', i: '⚡', t: '🔧' };
const ATTR_IMAGES = {
  f: require('../../assets/game/atributo_fama.png'),
  c: require('../../assets/game/atributo_carisma.png'),
  i: require('../../assets/game/atributo_improviso.png'),
  t: require('../../assets/game/atributo_tecnica.png'),
};
const DICE_ATTRS = [
  { key: 'f', label: 'Fama', icon: '🌟', color: '#ffd700' },
  { key: 'c', label: 'Carisma', icon: '💜', color: '#c084fc' },
  { key: 'i', label: 'Improviso', icon: '⚡', color: '#60a5fa' },
  { key: 't', label: 'Técnica', icon: '🔧', color: '#94a3b8' },
];

const FALLBACK_CARDS = {};
Object.keys(HEROES).forEach(k => { FALLBACK_CARDS[k] = { ...HEROES[k], image: CARD_IMAGES.herois?.[k] }; });
Object.keys(PUBLICS).forEach(k => { FALLBACK_CARDS[k] = { ...PUBLICS[k], image: CARD_IMAGES.public?.[k] }; });
Object.keys(SABOTAGE_CARDS).forEach(k => { FALLBACK_CARDS[k] = { ...SABOTAGE_CARDS[k], image: CARD_IMAGES.sabotages?.[k] }; });

const inferCardType = (id) => {
  if (SABOTAGE_CARDS[id]) return 'Sabotage';
  if (PUBLICS[id]) return 'Public';
  if (HEROES[id]) return 'Hero';
  const lower = String(id).toLowerCase();
  if (lower.startsWith('e') || lower.startsWith('eb') || lower.startsWith('em') || lower.startsWith('eg') || lower.startsWith('ep')) return 'Sabotage';
  if (lower.startsWith('a') || lower.startsWith('ab') || lower.startsWith('am') || lower.startsWith('ag') || lower.startsWith('ap')) return 'Public';
  return 'Hero';
};

const normalizeCardType = (c) => {
  const t = c?._type || c?.type;
  return (t === 'Hero' || t === 'Public' || t === 'Sabotage') ? t : inferCardType(c?.id || c?.cardId);
};

const confAttrTotal = (perf, attr) => {
  if (!perf) return 4;
  const computed = perf[`_${attr}a`];
  if (computed != null) return computed;
  const base = perf[attr] ?? perf[attr.toUpperCase()] ?? 4;
  const aud = (perf.aud || []).filter(a => !a._deactivated).reduce((s, a) => s + (a[attr] || 0), 0);
  const fx = perf[`_fx${attr}`] ?? perf[`_fx${attr.toUpperCase()}`] ?? perf[`fx${attr}`] ?? perf[`fx${attr.toUpperCase()}`] ?? 0;
  return base + aud + fx;
};

const ATTRS = ['f', 'c', 'i', 't'];
const getFx = (perf, attr) => perf?.[`_fx${attr}`] ?? perf?.[`_fx${attr.toUpperCase()}`] ?? perf?.[`fx${attr}`] ?? perf?.[`fx${attr.toUpperCase()}`] ?? 0;
const attrsOf = (id) => {
  const d = getStatDelta(id) || {};
  return { bonusF: d.f || 0, bonusC: d.c || 0, bonusI: d.i || 0, bonusT: d.t || 0 };
};
const isPrep = (p) => p === 'Prep1A' || p === 'Prep1B' || p === 'Prep2A' || p === 'Prep2B';

const MOCK_INITIAL_STATE = {
  matchId: 'local-match',
  phase: 'Prep1A',
  turn: 'a',
  currentCycle: 1,
  sharedSabotageDeck: ['e1', 'e2', 'e3', 'e4', 'e5'],
  p: {
    a: {
      name: 'Artista',
      hand: ['bingo', 'balao', 'a1', 'a2', 'a5', 'e1'],
      stage: [null, null],
      deck: ['pipoca', 'malabares_encantador', 'a3', 'a4'],
      discard: [],
      app: 0,
      boo: 0,
      maxDraw: 0,
      maxAud: 0,
      maxEv: 0,
      _bastidoresSent: 0,
    },
     b: {
       name: 'A Máquina',
       hand: ['grogg', 'charco', 'a3', 'a5', 'a7', 'a9', 'e2'],
       stage: [null, null],
       deck: ['maskel', 'a1', 'a10'],
       discard: [],
       app: 0,
       boo: 0,
       maxDraw: 0,
       maxAud: 0,
       maxEv: 0,
       _bastidoresSent: 0,
     }
  },
  confronto: null,
  pendingChoice: null,
  appliedEffects: [],
  logEntries: [{ msg: 'Bem-vindo ao Vaudevilla TCG!' }]
};

const AnimatedHandCard = ({ children, index = 0, cardId }) => {
  const translateX = useRef(new Animated.Value(-70)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    translateX.setValue(-70);
    opacity.setValue(0);
    scale.setValue(0.6);

    Animated.parallel([
      Animated.timing(translateX, {
        toValue: 0,
        duration: 420,
        delay: index * 70,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 350,
        delay: index * 70,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 5,
        tension: 40,
        delay: index * 70,
        useNativeDriver: true,
      }),
    ]).start();
  }, [cardId]);

  return (
    <Animated.View style={{ transform: [{ translateX }, { scale }], opacity }}>
      {children}
    </Animated.View>
  );
};

const AnimatedSlotCard = ({ children, slotId, dir = 1 }) => {
  const translateY = useRef(new Animated.Value(30 * dir)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.5)).current;
  // Flutuação contínua: a carta em campo nunca fica parada.
  const float = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    translateY.setValue(30 * dir);
    opacity.setValue(0);
    scale.setValue(0.5);

    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: 350,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1.1,
        duration: 260,
        useNativeDriver: true,
      }),
    ]).start(() => {
      Animated.spring(scale, {
        toValue: 1,
        friction: 6,
        tension: 40,
        useNativeDriver: true,
      }).start();
    });
  }, [slotId, dir]);

  // Loop de flutuação (sobe/desce + leve balanço), com atraso diferente por carta
  // para os dois lados do palco não se moverem em sincronia.
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    const delay = (slotId ? String(slotId).length % 4 : 0) * 180;
    const t = setTimeout(() => loop.start(), delay);
    return () => { clearTimeout(t); loop.stop(); };
  }, [float, slotId]);

  const floatY = float.interpolate({ inputRange: [0, 1], outputRange: [0, -5] });
  const floatRotate = float.interpolate({ inputRange: [0, 1], outputRange: ['-0.6deg', '0.6deg'] });

  return (
    <Animated.View style={{ flex: 1, transform: [{ translateY }, { scale }], opacity }}>
      <Animated.View style={{ flex: 1, transform: [{ translateY: floatY }, { rotate: floatRotate }] }}>
        {children}
      </Animated.View>
    </Animated.View>
  );
};

const DraggableSabotageCard = ({ card, enabled, onDragStart, onDragMove, onDrop, onTap, onLongPress, scrollRef, scrollXRef, scrollMaxRef, children }) => {
  const state = useRef({ timer: null, dragging: false, scrolling: false, longPressed: false, scrollStart: 0, grantAt: 0 }).current;
  const enabledRef = useRef(enabled); enabledRef.current = enabled;
  const cbRef = useRef({ onTap, onLongPress });
  cbRef.current = { onTap, onLongPress };
  const pan = useRef(PanResponder.create({
    // Uma única camada decide: toque = abrir carta, segurar = zoom, mover = arrastar.
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    // Não deixa o ScrollView da mão roubar o gesto no meio do arrasto.
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      state.dragging = false;
      state.scrolling = false;
      state.longPressed = false;
      state.grantAt = Date.now();
      state.scrollStart = scrollXRef ? (scrollXRef.current || 0) : 0;
      if (cbRef.current.onLongPress) {
        state.timer = setTimeout(() => {
          state.timer = null;
          state.longPressed = true;
          cbRef.current.onLongPress(card);
        }, 450);
      }
    },
    onPanResponderMove: (e, g) => {
      // Qualquer micro-movimento já cancela o timer do zoom (não abre no meio do arrasto).
      if ((Math.abs(g.dy) > 2 || Math.abs(g.dx) > 2) && state.timer) {
        clearTimeout(state.timer);
        state.timer = null;
      }
      if (!state.dragging && !state.scrolling && (Math.abs(g.dy) > 10 || Math.abs(g.dx) > 10)) {
        if (state.timer) { clearTimeout(state.timer); state.timer = null; }
        // Deslize RÁPIDO e horizontal na faixa = rolar; pressionar e depois mover
        // (ou mover na vertical) = arrastar a carta.
        const elapsed = Date.now() - state.grantAt;
        const mostlyVertical = Math.abs(g.dy) > Math.abs(g.dx);
        // Só rola se a faixa realmente tem conteúdo para rolar.
        const canScroll = scrollRef && scrollMaxRef && (scrollMaxRef.current || 0) > 0;
        const wantScroll = canScroll && !mostlyVertical && elapsed < 250;
        if (wantScroll) {
          state.scrolling = true;
        } else if (enabledRef.current) {
          state.dragging = true;
          onDragStart(card, e.nativeEvent.pageX, e.nativeEvent.pageY);
        }
      }
      if (state.scrolling && scrollRef.current && scrollRef.current.scrollTo) {
        const max = scrollMaxRef ? (scrollMaxRef.current || 0) : 1e9;
        const x = Math.min(max, Math.max(0, state.scrollStart - g.dx));
        scrollRef.current.scrollTo({ x, animated: false });
      }
      if (state.dragging) onDragMove(e.nativeEvent.pageX, e.nativeEvent.pageY);
    },
    onPanResponderRelease: (e) => {
      if (state.timer) { clearTimeout(state.timer); state.timer = null; }
      if (state.dragging) onDrop(card, e.nativeEvent.pageX, e.nativeEvent.pageY);
      else if (!state.longPressed && !state.scrolling && cbRef.current.onTap) cbRef.current.onTap(card);
      state.dragging = false;
      state.scrolling = false;
    },
    onPanResponderTerminate: () => {
      if (state.timer) { clearTimeout(state.timer); state.timer = null; }
      if (state.dragging) onDrop(card, -9999, -9999);
      state.dragging = false;
    },
  })).current;

  return (
    <View
      {...pan.panHandlers}
      collapsable={false}
      accessible
      accessibilityRole="button"
      accessibilityLabel={card?.name ? `Carta ${card.name}` : 'Carta'}
    >
      {children}
    </View>
  );
};

const FlyingAudCard = ({ card, from, to, onDone }) => {
  const translateX = useRef(new Animated.Value(from.x - to.x)).current;
  const translateY = useRef(new Animated.Value(from.y - to.y)).current;
  const scale = useRef(new Animated.Value(0.6)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(translateX, { toValue: 0, duration: 550, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 550, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1.15, duration: 420, useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 140, useNativeDriver: true }),
        Animated.delay(320),
        Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      ]),
    ]).start(() => { if (onDone) onDone(); });
  }, []);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: to.x,
        top: to.y,
        width: 84,
        height: 112,
        marginLeft: -42,
        marginTop: -56,
        opacity,
        zIndex: 200,
        transform: [{ translateX }, { translateY }, { scale }],
      }}
    >
      <Card
        title={card.name}
        type="Public"
        description={card.description || 'Público'}
        attributes={{ bonusF: card.bonusF || card.f || 0, bonusC: card.bonusC || card.c || 0, bonusI: card.bonusI || card.i || 0, bonusT: card.bonusT || card.t || 0 }}
        compact
        tiny
        scale={0.8}
        image={card.image || CARD_IMAGES.public?.[card.id]}
      />
    </Animated.View>
  );
};

const DestroyCard = ({ card, dir = 1, onDone, scale: cardScale = 1 }) => {
  const scale = useRef(new Animated.Value(1)).current;
  const rotate = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const shardA = useRef(new Animated.Value(0)).current;
  const shardB = useRef(new Animated.Value(0)).current;
  const shardC = useRef(new Animated.Value(0)).current;
  const shardD = useRef(new Animated.Value(0)).current;

  const spin = rotate.interpolate({ inputRange: [0, 1], outputRange: ['0deg', dir * 720 + 'deg'] });

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(scale, { toValue: 1.15, duration: 160, useNativeDriver: true }),
        Animated.timing(flash, { toValue: 1, duration: 120, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(scale, { toValue: 0, duration: 380, useNativeDriver: true }),
        Animated.timing(rotate, { toValue: 1, duration: 380, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 340, useNativeDriver: true }),
        Animated.timing(shardA, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(shardB, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(shardC, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(shardD, { toValue: 1, duration: 400, useNativeDriver: true }),
      ]),
    ]).start(() => { if (onDone) onDone(); });
  }, []);

  const shardStyle = (shard, dx, dy) => ({
    position: 'absolute',
    width: 26,
    height: 34,
    backgroundColor: '#f39c12',
    borderRadius: 4,
    opacity: shard.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
    transform: [
      { translateX: shard.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
      { translateY: shard.interpolate({ inputRange: [0, 1], outputRange: [0, dy] }) },
      { rotate: shard.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${dx}deg`] }) },
    ],
  });

  const flashOpacity = flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.9] });

  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: 140, height: 190, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ opacity: flashOpacity, position: 'absolute', width: 160, height: 210, backgroundColor: '#fff3d6', borderRadius: 20 }} />
      <Animated.View style={{ opacity, transform: [{ scale }, { rotate: spin }] }}>
        {card ? (
          <Card
            title={card.name}
            type="Hero"
            description={card.description || ''}
            attributes={{ fame: card.f, charisma: card.c, improv: card.i, technique: card.t }}
            heroClass={card.clss}
            compact
            scale={cardScale}
            image={card.image || CARD_IMAGES.herois?.[card.id]}
          />
        ) : (
          <View style={{ width: 110, height: 160, backgroundColor: '#8a3a3a', borderRadius: 8 }} />
        )}
      </Animated.View>
      <Animated.View style={shardStyle(shardA, -70, -80)} />
      <Animated.View style={shardStyle(shardB, 70, -70)} />
      <Animated.View style={shardStyle(shardC, -60, 80)} />
      <Animated.View style={shardStyle(shardD, 65, 75)} />
    </View>
  );
};

const SpinningDice = ({ active, children }) => {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) { pulse.stopAnimation(); return; }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 90, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 90, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [active, pulse]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] });
  const rotate = pulse.interpolate({ inputRange: [0, 1], outputRange: ['-8deg', '8deg'] });

  return (
    <Animated.View style={{ transform: [{ scale }, { rotate }] }}>
      {children}
    </Animated.View>
  );
};

// Moeda que mostra a fase/turno atual (FP1, FP2, SBT, PICK, VS, FIM).
const PHASE_COIN_CODES = {
  Prep1A: 'FP1', Prep1B: 'FP1',
  Prep2A: 'FP2', Prep2B: 'FP2',
  Sabotage: 'SBT',
  PickA: 'PICK', PickB: 'PICK',
  Chain: 'VS',
  GameOver: 'FIM',
};

const PhaseCoin = ({ phase }) => {
  const flip = useRef(new Animated.Value(0)).current;
  const code = PHASE_COIN_CODES[phase] || 'FP1';
  useEffect(() => {
    flip.setValue(0);
    Animated.sequence([
      Animated.timing(flip, { toValue: 1, duration: 280, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(flip, { toValue: 0, friction: 4, tension: 70, useNativeDriver: true }),
    ]).start();
  }, [code, flip]);
  const rotateY = flip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const translateY = flip.interpolate({ inputRange: [0, 1], outputRange: [0, -10] });
  const scale = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.25, 1] });
  return (
    <Animated.View style={[coinStyle.coin, { transform: [{ perspective: 600 }, { rotateY }, { translateY }, { scale }] }]}>
      <View style={coinStyle.coinInner}>
        <Text style={coinStyle.coinText}>{code}</Text>
      </View>
    </Animated.View>
  );
};

const coinStyle = StyleSheet.create({
  coin: {
    width: isTablet ? 46 : 38,
    height: isTablet ? 46 : 38,
    borderRadius: 999,
    backgroundColor: '#e3b341',
    borderWidth: 2,
    borderColor: '#fff3b0',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#ffd700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 8,
  },
  coinInner: {
    width: '76%',
    height: '76%',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(90,45,10,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinText: { color: '#3a1e05', fontWeight: '900', fontSize: isTablet ? 12 : 10, letterSpacing: 0.5 },
});

// Faixa de sabotagens: rola lateralmente arrastando (mouse ou dedo).
// Toque abre a carta; segurar dá zoom.
const SabotageStrip = ({ cards, pid, onTap, onLongPress, canDrag, onDragStart, onDragMove, onDrop }) => {
  const scrollRef = useRef(null);
  const scrollX = useRef(0);
  const scrollMax = useRef(0);
  const layoutW = useRef(0);
  return (
    <View style={stripStyle.strip}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={stripStyle.wrap}
        onScroll={(e) => { scrollX.current = e.nativeEvent.contentOffset.x; }}
        onContentSizeChange={(w) => { scrollMax.current = Math.max(0, w - layoutW.current); }}
        onLayout={(e) => { layoutW.current = e.nativeEvent.layout.width; }}
        scrollEventThrottle={16}
      >
        {cards.map((card, i) => (
          <DraggableSabotageCard
            key={`st-${pid}-${card.id || i}`}
            card={card}
            enabled={canDrag}
            onDragStart={onDragStart}
            onDragMove={onDragMove}
            onDrop={onDrop}
            onTap={onTap}
            onLongPress={onLongPress}
            scrollRef={scrollRef}
            scrollXRef={scrollX}
            scrollMaxRef={scrollMax}
          >
            <Card title={card.name} type="Sabotage" description={card.description || card.fx} compact tiny scale={0.5} image={card.image || CARD_IMAGES.sabotages?.[card.id]} attributes={attrsOf(card.id)} />
          </DraggableSabotageCard>
        ))}
      </ScrollView>
    </View>
  );
};

const stripStyle = StyleSheet.create({
  strip: {
    width: '100%',
    backgroundColor: 'rgba(130,88,22,0.35)',
    borderWidth: 1,
    borderColor: '#d4b040',
    borderRadius: 8,
    paddingVertical: 4,
    marginTop: 'auto',
    marginBottom: 6,
  },
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 3 },
});

// Moldura pulsante do tutorial: pisca ao redor de uma parte real do tabuleiro.
const BlinkBorder = ({ color = '#ff8c00', radius = 12 }) => {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 650, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.25] });
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: -3,
        left: -3,
        right: -3,
        bottom: -3,
        borderWidth: 2.5,
        borderColor: color,
        borderRadius: radius,
        opacity,
        shadowColor: color,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.9,
        shadowRadius: 10,
        elevation: 8,
      }}
    />
  );
};

// ─── Tutorial interativo: dica flutuante com seta + botão "Continuar" ───────
const tutStyle = StyleSheet.create({
  tip: {
    position: 'absolute',
    alignSelf: 'center',
    width: '86%',
    maxWidth: 480,
    maxHeight: '78%',
    backgroundColor: 'rgba(12,6,18,0.97)',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#e3b341',
    paddingVertical: 14,
    paddingHorizontal: 16,
    shadowColor: '#ffd700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 18,
    elevation: 24,
  },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  body: { flexGrow: 0, flexShrink: 1 },
  stepLabel: { color: '#c9a9ff', fontSize: S(10), fontWeight: '800', letterSpacing: 2 },
  dotRow: { flexDirection: 'row', gap: 3 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)' },
  dotOn: { backgroundColor: '#e3b341' },
  title: { color: '#ffd166', fontSize: S(17), fontWeight: '900', letterSpacing: 1.5, marginBottom: V(6) },
  text: { color: '#e7dcff', fontSize: S(15), lineHeight: Math.round(S(15) * 1.55) },
  arrow: { color: '#e3b341', fontSize: S(20), textAlign: 'center', marginTop: V(6) },
  continue: {
    marginTop: 8,
    alignSelf: 'center',
    paddingVertical: 11,
    paddingHorizontal: 30,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#e3b341',
    backgroundColor: 'rgba(227,179,65,0.22)',
  },
  continueText: { color: '#ffd166', fontWeight: '900', fontSize: S(13), letterSpacing: 1 },
  inlineRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 5, rowGap: 2, marginTop: 2 },
  inlineIcon: { width: S(20), height: S(20), resizeMode: 'contain' },
  gapLine: { height: 10 },
  sampleRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 24, marginTop: 14 },
  sampleItem: { alignItems: 'center' },
  sampleItemHero: { marginRight: 12 },
  sampleCaption: { fontSize: 11, fontWeight: '900', letterSpacing: 1.5, marginTop: 6 },
  exitDemoBox: { height: Math.min(190, Math.round(SH * 0.22)), alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  dragDemoBox: { height: 128, alignItems: 'center', justifyContent: 'center', marginVertical: 2 },
  dragHintText: { color: '#ffd166', fontSize: 10, fontWeight: '900', letterSpacing: 1, marginBottom: 2 },
  dragDemoCard: { position: 'absolute', top: 40 },
  exitDemoScale: { transform: [{ scale: 0.72 }], alignItems: 'center', justifyContent: 'center' },
  exit: { position: 'absolute', bottom: 18, left: 0, right: 0, alignItems: 'center' },
  exitText: { color: 'rgba(255,120,120,0.85)', fontSize: S(10), fontWeight: '700', letterSpacing: 1.5 },
});

// Passo 2 do tutorial: 3 cartas REAIS do jogo piscando (herói, público e sabotagem).
const TutSampleCards = () => {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] });

  const demoHero = HEROES.ferrugem;
  const demoPublic = PUBLICS.a1;
  const demoSabotage = SABOTAGE_CARDS.e1;
  // Mesmo tamanho para as 3 cartas: tamanho do herói +15%.
  const demoW = Math.round(STAGE_W * 0.55 * 1.15);
  const demoH = Math.round(STAGE_H * 0.55 * 1.15);

  return (
    <Animated.View style={[tutStyle.sampleRow, { opacity }]}>
      <View style={[tutStyle.sampleItem, tutStyle.sampleItemHero]}>
        <Card
          title={demoHero.name}
          type="Hero"
          attributes={demoHero}
          heroClass={demoHero.class}
          compact
          width={demoW}
          height={demoH}
          image={CARD_IMAGES.herois?.[demoHero.id]}
        />
        <Text style={[tutStyle.sampleCaption, { color: '#ffd700' }]}>HERÓI</Text>
      </View>
      <View style={tutStyle.sampleItem}>
        <Card
          title={demoPublic.name}
          type="Public"
          attributes={{ bonusF: demoPublic.bonusF, bonusC: demoPublic.bonusC, bonusI: demoPublic.bonusI, bonusT: demoPublic.bonusT }}
          compact
          width={demoW}
          height={demoH}
          image={CARD_IMAGES.public?.[demoPublic.id]}
        />
        <Text style={[tutStyle.sampleCaption, { color: '#ff6b9d' }]}>PÚBLICO</Text>
      </View>
      <View style={tutStyle.sampleItem}>
        <Card
          title={demoSabotage.name}
          type="Sabotage"
          description={demoSabotage.description}
          compact
          width={demoW}
          height={demoH}
          image={CARD_IMAGES.sabotages?.[demoSabotage.id]}
        />
        <Text style={[tutStyle.sampleCaption, { color: '#e74c3c' }]}>SABOTAGEM</Text>
      </View>
    </Animated.View>
  );
};

// Passo 6 do tutorial: animação em loop de um público sendo arrastado até o herói.
const TutDragDemo = () => {
  const move = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(move, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.delay(400),
        Animated.timing(move, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [move]);

  // Sobe da mão (embaixo) até o herói (acima), surgindo e sumindo nas pontas.
  const translateY = move.interpolate({ inputRange: [0, 1], outputRange: [52, -52] });
  const opacity = move.interpolate({ inputRange: [0, 0.12, 0.85, 1], outputRange: [0, 1, 1, 0] });
  const scale = move.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.7, 0.9, 0.62] });

  const pub = PUBLICS.a1;
  return (
    <View pointerEvents="none" style={tutStyle.dragDemoBox}>
      <Text style={tutStyle.dragHintText}>PÚBLICO → HERÓI</Text>
      <Animated.View style={[tutStyle.dragDemoCard, { opacity, transform: [{ translateY }, { scale }] }]}>
        <Card
          title={pub.name}
          type="Public"
          attributes={{ bonusF: pub.bonusF, bonusC: pub.bonusC, bonusI: pub.bonusI, bonusT: pub.bonusT }}
          compact
          width={44}
          height={62}
          image={CARD_IMAGES.public?.[pub.id]}
        />
      </Animated.View>
    </View>
  );
};

// Passo 5 do tutorial: carta estática por alguns segundos, depois a animação
// de saída de campo, em looping. Tudo no MESMO tamanho (um só elemento).
// A animação é desmontada assim que termina (senão o flash branco fica fixo).
const TutHeroExitDemo = () => {
  const [phase, setPhase] = useState('hold'); // 'hold' (carta parada) | 'exit' (saindo) | 'pause'
  useEffect(() => {
    if (phase === 'hold') {
      const t = setTimeout(() => setPhase('exit'), 1800);
      return () => clearTimeout(t);
    }
    if (phase === 'pause') {
      const t = setTimeout(() => setPhase('hold'), 700);
      return () => clearTimeout(t);
    }
  }, [phase]);
  const hero = HEROES.ferrugem;
  const demoCard = { ...hero, f: hero.fame, c: hero.charisma, i: hero.improv, t: hero.technique, clss: hero.class, image: CARD_IMAGES.herois?.[hero.id] };
  return (
    <View style={tutStyle.exitDemoBox}>
      <View style={tutStyle.exitDemoScale}>
        {phase === 'hold' && (
          <Card
            title={hero.name}
            type="Hero"
            attributes={hero}
            heroClass={hero.class}
            compact
            image={CARD_IMAGES.herois?.[hero.id]}
          />
        )}
        {phase === 'exit' && (
          <DestroyCard key="exit" card={demoCard} onDone={() => setPhase('pause')} />
        )}
      </View>
    </View>
  );
};

const TutorialTip = ({ step, index, total, onContinue, onExit }) => {
  const insets = useSafeAreaInsets();
  const bounceRef = useRef(null);
  if (!bounceRef.current) bounceRef.current = new Animated.Value(0);
  const bounce = bounceRef.current;
  // Animação de entrada da mensagem (fade + slide).
  const tipOpacity = useRef(new Animated.Value(0)).current;
  const tipTranslateY = useRef(new Animated.Value(24)).current;
  // Pulse contínuo (glow pulsante) para chamar atenção na dica.
  const pulseScale = useRef(new Animated.Value(1)).current;
  // Focus zoom sutil.
  const tipScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounce, { toValue: 1, duration: 520, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(bounce, { toValue: 0, duration: 520, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [bounce]);

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseScale, { toValue: 1.025, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulseScale, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    pulseLoop.start();
    return () => pulseLoop.stop();
  }, [pulseScale]);

  useEffect(() => {
    tipOpacity.setValue(0);
    tipTranslateY.setValue(24);
    Animated.parallel([
      Animated.timing(tipOpacity, { toValue: 1, duration: 320, useNativeDriver: true }),
      Animated.timing(tipTranslateY, { toValue: 0, duration: 320, useNativeDriver: true }),
    ]).start();
  }, [tipOpacity, tipTranslateY]);

  const pointingDown = step.target === 'hand' || step.target === 'buttons';
  const arrowY = bounce.interpolate({ inputRange: [0, 1], outputRange: [0, pointingDown ? 12 : -12] });
  // Passo 1 (layout): logo abaixo da barra central. Passos 4 e 5: no topo.
  const rawPos = index === 1
    ? { top: '53%' }
    : (index === 4 || index === 5 || index === 6 || pointingDown) ? { top: 54 } : { bottom: 120 };
  // Soma a área segura do aparelho (status bar no topo, barra de navegação embaixo).
  const tipPos = rawPos.top !== undefined
    ? { top: typeof rawPos.top === 'number' ? rawPos.top + insets.top : rawPos.top }
    : { bottom: rawPos.bottom + insets.bottom };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => {}}>
      <View style={{ flex: 1 }} pointerEvents="box-none">
        {/* Dimação do tabuleiro: os demais elementos ficam levemente escurecidos */}
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.25)' }} pointerEvents="box-none" />
        <Animated.View
          style={[
            tutStyle.tip,
            tipPos,
            { opacity: tipOpacity, transform: [{ translateY: tipTranslateY }, { scale: tipScale }] },
          ]}
        >
          <View style={tutStyle.headRow}>
            <Text style={tutStyle.stepLabel}>PASSO {index} DE {total}</Text>
            <View style={tutStyle.dotRow}>
              {Array.from({ length: total }).map((_, i) => (
                <View key={i} style={[tutStyle.dot, i < index ? tutStyle.dotOn : null]} />
              ))}
            </View>
          </View>
          <ScrollView style={tutStyle.body} showsVerticalScrollIndicator={false}>
            <Text style={tutStyle.title}>{step.title}</Text>
            {index === 1 ? (
              <>
                <Text style={tutStyle.text}>O tabuleiro mostra dois espetáculos, o seu lado e o do seu oponente.</Text>
                <View style={tutStyle.gapLine} />
                <View style={tutStyle.inlineRow}>
                  <Text style={tutStyle.text}>Nas laterais esquerdas os Símbolos de APLAUSOS</Text>
                  <Image source={require('../../assets/game/token_aplauso.png')} style={tutStyle.inlineIcon} />
                  <Text style={tutStyle.text}>& VAIA</Text>
                  <Image source={require('../../assets/game/token_vaia.png')} style={tutStyle.inlineIcon} />
                  <Text style={tutStyle.text}>e ao centro uma barra de informações.</Text>
                </View>
              </>
            ) : (
              <Text style={tutStyle.text}>{step.text}</Text>
            )}
            {index === 2 && <TutSampleCards />}
            {index === 5 && <TutHeroExitDemo />}
          </ScrollView>
          <Animated.Text style={[tutStyle.arrow, { transform: [{ translateY: arrowY }] }]}>
            {pointingDown ? '▼' : '▲'}
          </Animated.Text>
          <TouchableOpacity style={tutStyle.continue} onPress={onContinue} activeOpacity={0.85}>
            <Text style={tutStyle.continueText}>CONTINUAR →</Text>
          </TouchableOpacity>
        </Animated.View>
        <TouchableOpacity style={[tutStyle.exit, { bottom: 18 + insets.bottom }]} onPress={onExit} activeOpacity={0.8}>
          <Text style={tutStyle.exitText}>SAIR DO TUTORIAL</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
};

const StageScreen = ({ route, navigation }) => {
  const insets = useSafeAreaInsets();
  const { matchId, deckCards, oppDeckCards, mode, playerIdx } = route.params || {};
  const playerPid = playerIdx === 1 ? 'b' : 'a';
  const [gameState, setGameState] = useState(null);
  const [myPid, setMyPid] = useState(playerPid);
  const isMultiplayer = mode === 'Multiplayer';
  const tutorialMode = mode === 'Tutorial';
  const isLocal = mode === 'Local' || mode === 'Teste' || mode === 'Tutorial';
  const testeMode = mode === 'Teste';
  const phase = gameState?.phase;
  const me = gameState?.p?.[myPid];
  const opponent = gameState?.p?.[myPid === 'a' ? 'b' : 'a'];
  const bottomP = me;
  const topP = opponent;

  // Force myPid to match server assignment whenever server confirms it
  useEffect(() => {
    if (!isLocal && gameState?.yourPid && gameState.yourPid !== myPid) {
      setMyPid(gameState.yourPid);
    }
  }, [gameState?.yourPid, isLocal, myPid]);

  const [cardMap, setCardMap] = useState(FALLBACK_CARDS);
   const [discardModal, setDiscardModal] = useState(false);
  const [previewCard, setPreviewCard] = useState(null);
  const [audTarget, setAudTarget] = useState(null);
  const [audReplaceTarget, setAudReplaceTarget] = useState(null);
  const [replaceTarget, setReplaceTarget] = useState(null);
  const [sabotageWaiting, setSabotageWaiting] = useState(false);
  const [showOppHand, setShowOppHand] = useState(false);
  const [phaseBanner, setPhaseBanner] = useState(null);
  const [swapAudModal, setSwapAudModal] = useState(null);
  const [deactivateAudModal, setDeactivateAudModal] = useState(null);
  const [aiAuto, setAiAuto] = useState(testeMode || mode === 'Tutorial');
  const [diceSpinVal, setDiceSpinVal] = useState(0);
  const [diceResolving, setDiceResolving] = useState(false);
  const [diceFinished, setDiceFinished] = useState(false);
  const diceTimerRef = useRef(null);
  const [flyAud, setFlyAud] = useState(null);
  const heroPosRef = useRef({});
  const slotPosRef = useRef({});
  const [dragCard, setDragCard] = useState(null);
  const [dropHot, setDropHot] = useState(null); // 'bastidores' | 'sabotagens' | null
  const [resyncTick, setResyncTick] = useState(0); // força recarregar do servidor
  const dropRectsRef = useRef({});
  const dragPidRef = useRef(null);
  const lastDragPosRef = useRef({ x: 0, y: 0 });
  const lastHotRef = useRef(null);
  const [dragXY, setDragXY] = useState({ x: 0, y: 0 });
  // Tutorial interativo: etapa atual e flag para esconder a dica durante a
  // animação de resultado do confronto.
  const [tutStep, setTutStep] = useState(0);
  const [tutHidden, setTutHidden] = useState(false);
  // ─── Tutorial interativo: passos e ações ────────────────────────────────
  // Cada passo mostra uma dica sobre uma parte real do tabuleiro e, ao tocar
  // em "Continuar", executa a ação da partida correspondente. A partida NÃO
  // avança sozinha enquanto a dica está aberta.
  const TUTORIAL_STEPS = [
    {
      title: 'LAYOUT DE BATALHA',
      target: 'center',
      text: 'O tabuleiro mostra dois espetáculos, o seu lado e o do seu oponente.\n\nNas laterais esquerdas os Símbolos de APLAUSOS e VAIA e ao centro uma barra de informações.',
    },
    {
      title: 'MÃO DE CARTAS',
      target: 'hand',
      text: 'Esta é a sua mão. Você recebeu cartas iniciais do seu deck (máximo 45 cartas). As cartas de Sabotagem são compradas de uma pilha compartilhada com o oponente.',
    },
    {
      title: 'IDENTIFICANDO OS TIPOS DE CARTAS',
      target: 'hand',
      text: 'As cartas são classificadas em três tipos: Heróis (🦸) vão para o palco, Públicos (🎟️) somam atributos aos heróis e Sabotagens (🎭) ativam efeitos na hora do Confronto.',
    },
    {
      title: 'CAMPO DE BATALHA',
      target: 'stage',
      text: 'O campo de batalha tem 2 espaços (slots) para heróis. Enquanto vazio, nenhum herói está em confronto.',
    },
    {
      title: 'POSICIONAMENTO DOS HERÓIS',
      target: 'stage',
      text: 'Cada herói ocupa um slot do palco. Um herói luta até cumprir o contrato (2 confrontos) e então sai de cena.',
    },
    {
      title: 'PÚBLICOS',
      target: 'stage',
      text: 'Públicos podem ser equipados em um herói; cada público soma bônus aos atributos do herói.',
    },
    {
      title: 'ATRIBUTOS (F/C/I/T)',
      target: 'center',
      text: 'Cada herói tem 4 atributos: Fama (F), Carisma (C), Improviso (I) e Técnica (T). No confronto, um atributo é sorteado (d4) e o maior vence.',
    },
    {
      title: 'SELEÇÃO DE CARTA',
      target: 'stage',
      text: 'Demonstração: vamos colocar um herói da sua mão no primeiro slot do palco. Toque em "Continuar" para executar essa jogada.',
    },
    {
      title: 'DEMONSTRAÇÃO DE UMA JOGODA',
      target: 'stage',
      text: 'Demonstração: vamos equipar um público da sua mão ao primeiro herói do palco. Toque em "Continuar" para executar.',
    },
    {
      title: 'REAÇÃO DO OPOSTO',
      target: 'center',
      text: 'A máquina (oponente) faz sua preparação automaticamente: coloca heróis no seu palco e equipa públicos.',
    },
    {
      title: 'BOTÕES E AÇÕES',
      target: 'buttons',
      text: 'Na barra central ficam a moeda da fase, o número de cartas de Sabotagens, os Bastidores e o botão Passar.',
    },
    {
      title: 'UTILIZAÇÃO DOS BASTIDORES',
      target: 'stage',
      text: 'Demonstração: vamos mover uma carta da sua mão para o monte de bastidores (descarte). Toque em "Continuar" para executar.',
    },
    {
      title: 'BOTÃO PASSAR',
      target: 'buttons',
      text: 'O botão "Passar" encerra a fase atual e avança para a próxima. Toque em "Continuar" para executar.',
    },
    {
      title: 'EVOLUÇÃO DE UMA RODA',
      target: 'center',
      text: 'A cada confronto finalizado, os heróis cumprem o contrato (2 confrontos) e saem de cena; um novo ciclo começa.',
    },
    {
      title: 'CONCLUSÃO',
      target: 'center',
      text: 'Você completou o tutorial da partida demonstrativa! Agora conhece cartas, palco, botões, bastidores, atributos e o fluxo da rodada. Toque em "Continuar" para voltar ao menu.',
    },
  ];

  // Passo 6 (PÚBLICOS): coloca um herói aleatório em campo e garante uma
  // carta de público na mão, para a demonstração de arrastar.
  useEffect(() => {
    if (!tutorialMode || tutStep !== 5) return;
    setGameState(prev => {
      if (!prev?.p?.a) return prev;
      const next = JSON.parse(JSON.stringify(prev));
      const me = next.p.a;

      // Herói aleatório em campo (slot 0)
      if (!(me.stage || []).some(Boolean)) {
        let heroId = (me.hand || []).find(id => resolveCard(id)?._type === 'Hero');
        if (!heroId) {
          heroId = (me.deck || []).find(id => resolveCard(id)?._type === 'Hero');
          if (heroId) {
            me.deck = me.deck.filter(id => id !== heroId);
            me.hand = me.hand || [];
            me.hand.push(heroId);
          }
        }
        if (heroId) {
          const card = cardMap[heroId] || {};
          me.hand = me.hand.filter(id => id !== heroId);
          me.stage = me.stage || [null, null];
          me.stage[0] = {
            id: card.id || heroId,
            name: card.name || 'Herói',
            clss: card.class || card.clss || 'Palhaço',
            f: card.fame !== undefined ? card.fame : (card.f !== undefined ? card.f : 4),
            c: card.charisma !== undefined ? card.charisma : (card.c !== undefined ? card.c : 4),
            i: card.improv !== undefined ? card.improv : (card.i !== undefined ? card.i : 4),
            t: card.technique !== undefined ? card.technique : (card.t !== undefined ? card.t : 4),
            aud: [],
            image: card.image || CARD_IMAGES.herois?.[heroId],
            contrato: card.contrato ?? 2,
            _confrontos: 0,
          };
        }
      }

      // Garante um público na mão
      const hasPublic = (me.hand || []).some(id => resolveCard(id)?._type === 'Public');
      if (!hasPublic) {
        const pubId = (me.deck || []).find(id => resolveCard(id)?._type === 'Public');
        if (pubId) {
          me.deck = me.deck.filter(id => id !== pubId);
          me.hand = me.hand || [];
          me.hand.push(pubId);
        }
      }
      return next;
    });
  }, [tutorialMode, tutStep]);

  const tutorialAdvance = () => {
    const i = tutStep;
    const handA = gameState?.p?.a?.hand || [];
    const stageA = gameState?.p?.a?.stage || [];

    if (i === 7) {
      // SELEÇÃO DE CARTA: baixa 1 herói no slot 0 do palco.
      const heroId = handA.find(id => resolveCard(id)?._type === 'Hero');
      if (heroId) dispatchLocal('PLAY_HERO', { slotIdx: 0, cardId: heroId });
    } else if (i === 8) {
      // DEMONSTRAÇÃO DE UMA JOGODA: equipa 1 público no herói do slot 0.
      const pubId = handA.find(id => resolveCard(id)?._type === 'Public');
      if (pubId) dispatchLocal('ATTACH_AUDIENCE', { heroIdx: 0, cardId: pubId });
    } else if (i === 9) {
      // REAÇÃO DO OPOSTO: a máquina prepara.
      dispatchAI('AI_PREP', {});
    } else if (i === 11) {
      // UTILIZAÇÃO DOS BASTIDORES: mover a primeira carta da mão para os bastidores.
      if (handA.length > 0) {
        const cardId = handA[0];
        dispatchLocal('SEND_TO_BASTIDORES', { cardId, pid: 'a' });
      }
    } else if (i === 12 || i === 13) {
      // BOTÃO PASSAR / EVOLUÇÃO DE UMA RODA: passa a fase atual.
      dispatchLocal('PASS_PHASE');
    } else if (i === 14) {
      navigation.goBack();
      return;
    }
    setTutStep(i + 1);
  };
  const sabotagensDropRef = useRef(null);
  const bastidoresDropRef = useRef(null);
  const [destroyAnim, setDestroyAnim] = useState(null);
  const [destroyPos, setDestroyPos] = useState(null);
  const prevPhaseRef = useRef(null);
  const prevConfrontoRef = useRef(null);
  const timersRef = useRef([]);

  const applySabotageEffect = (pid) => {
    // In multiplayer the server is the single source of truth: it already
    // applied the sabotage/sabotage effects in ProcessNextSabotage and broadcast the
    // resulting stats. Re-applying locally here would double the buffs/nerfs.
    if (isMultiplayer) return;
    setGameState(prev => {
      if (!prev?.confronto) return prev;
      const next = JSON.parse(JSON.stringify(prev));
      const perfA = next.confronto.a;
      const perfB = next.confronto.b;
      if (!perfA || !perfB) return prev;
      const me = next.p.a;
      const opp = next.p.b;
      const cardId = pid === 'a' ? perfA.sab : perfB.sab;
      if (!cardId) return prev;
      const oppCardId = pid === 'a' ? perfB.sab : perfA.sab;
      const oppCard = oppCardId ? resolveCard(oppCardId) : null;
      if (oppCard?.fx === 'negate') return prev;
      if (oppCard?.fx === 'negateForClass' && oppCard?.classReq && perfB?.clss === oppCard.classReq) return prev;
      if (pid === 'a') {
        applySabotageFxToPerf(perfA, perfB, cardId, 'a', me, opp);
      } else {
        applySabotageFxToPerf(perfB, perfA, cardId, 'b', me, opp);
      }
      next.confronto.rerollPending = perfA._rerollPending || perfB._rerollPending || false;
      next.confronto.rerollFrom = perfA._rerollPending ? perfA._rerollFrom : (perfB._rerollPending ? perfB._rerollFrom : undefined);
      return next;
    });
  };

  useEffect(() => {
    const c = gameState?.confronto;
    const hasSab = (c?.a?.sab || c?.b?.sab) && c?.a && c?.b;
    if (hasSab && !prevConfrontoRef.current) {
      prevConfrontoRef.current = c;
      // Sem mensagens de texto: os efeitos entram junto com a animação
      // das cartas de sabotagem mostradas no confronto.
      timersRef.current = [
        setTimeout(() => applySabotageEffect('a'), 2500),
        setTimeout(() => applySabotageEffect('b'), 3000),
      ];
    } else if (!c?.a && !c?.b) {
      prevConfrontoRef.current = null;
      timersRef.current.forEach(t => clearTimeout(t));
      timersRef.current = [];
    }
  }, [gameState?.confronto]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach(t => clearTimeout(t));
      timersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (phase && phase !== prevPhaseRef.current) {
      prevPhaseRef.current = phase;
      const label = PHASE_LABELS[phase];
      if (label) {
        setPhaseBanner([label]);
        const t = setTimeout(() => {
          setPhaseBanner(null);
        }, 1600);
        return () => clearTimeout(t);
      }
      if (phase === 'Sabotage' && opponent && !isLocal) {
        if (!opponent.sab) {
          const sabotageCards = (opponent.hand || []).filter(id => { const c = resolveCard(id); return c?._type === 'Sabotage'; });
          if (sabotageCards.length > 0) {
            const chosen = sabotageCards[Math.floor(Math.random() * sabotageCards.length)];
            dispatchLocal('SELECT_SABOTAGE', { cardId: chosen, pid: 'b' });
          }
        }
      }
    }
  }, [phase]);

  const shuffleArray = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

const buildInitialState = () => {
    if (!deckCards || deckCards.length === 0) {
      console.log('No deckCards, using MOCK_INITIAL_STATE');
      const mock = JSON.parse(JSON.stringify(MOCK_INITIAL_STATE));
      if (mode === 'Local') mock.p.b.name = 'Jogador B';
      mock.p.a.deck = shuffleArray(mock.p.a.deck);
      mock.p.b.deck = shuffleArray(mock.p.b.deck);
      mock.sharedSabotageDeck = shuffleArray(mock.sharedSabotageDeck);
      return mock;
    }
    console.log('Building initial state from deckCards:', deckCards.length, 'cards');
    
    const heroes = deckCards.filter(c => (c._type || c.type) === 'Hero');
    const publics = deckCards.filter(c => (c._type || c.type) === 'Public' || c._type === 'audience');
    const sabotagesA = deckCards.filter(c => (c._type || c.type) === 'Sabotage').map(c => c.id || c.cardId);

    const nonSabotages = [...heroes, ...publics];

    // Build opponent's deck
    let nonSabotagesB = [...nonSabotages];
    let sabotagesB = [...sabotagesA];
    if (oppDeckCards && oppDeckCards.length > 0) {
      const heroesB = oppDeckCards.filter(c => (c._type || c.type) === 'Hero');
      const publicsB = oppDeckCards.filter(c => (c._type || c.type) === 'Public' || c._type === 'audience');
      const sabotagesBCards = oppDeckCards.filter(c => (c._type || c.type) === 'Sabotage').map(c => c.id || c.cardId);
      nonSabotagesB = [...heroesB, ...publicsB];
      sabotagesB = sabotagesBCards;
    }

    // Mix the sabotages from BOTH decks and shuffle the shared pool, so players
    // draw randomly from the shared sabotage area (no player-specific ordering).
    // Fallback to the default global sabotages if neither deck submitted any.
    const mixedSabotages = [...sabotagesA, ...sabotagesB];
    const sharedSabotages = shuffleArray(
      mixedSabotages.length > 0
        ? mixedSabotages
        : ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7', 'e8', 'e9', 'e10']
    );
    const shuffledNonSabotagesA = shuffleArray(nonSabotages);
    const handA = shuffledNonSabotagesA.slice(0, 5).map(c => c.id || c.cardId);
    const deckA = shuffledNonSabotagesA.slice(5).map(c => c.id || c.cardId);
    if (sharedSabotages.length > 0) handA.push(sharedSabotages.pop());
    
    const shuffledNonSabotagesB = shuffleArray(nonSabotagesB);
    const handB = shuffledNonSabotagesB.slice(0, 5).map(c => c.id || c.cardId);
    const deckB = shuffledNonSabotagesB.slice(5).map(c => c.id || c.cardId);
    if (sharedSabotages.length > 0) handB.push(sharedSabotages.pop());

    return {
      matchId: matchId || 'local-match',
      phase: 'Prep1A',
      turn: 'a',
      currentCycle: 1,
      sharedSabotageDeck: sharedSabotages,
      p: {
        a: {
          name: 'Artista',
          hand: handA,
          stage: [null, null],
          deck: deckA,
          discard: [],
          app: 0,
          boo: 0,
          maxDraw: 0,
          maxAud: 0,
          maxEv: 0,
          _bastidoresSent: 0,
        },
         b: {
           name: mode === 'Local' ? 'Jogador B' : 'A Máquina',
           hand: handB,
           stage: [null, null],
           deck: deckB,
           discard: [],
           app: 0,
           boo: 0,
           maxDraw: 0,
           maxAud: 0,
           maxEv: 0,
           _bastidoresSent: 0,
         }
      },
      confronto: null,
      pendingChoice: null,
      appliedEffects: [],
      logEntries: [{ msg: 'Bem-vindo ao Vaudevilla TCG!' }]
    };
  };

  // In online mode, rely exclusively on the server StateUpdate — do not build a local initial state
  // (which would wrongly map the local deck to player A). For Local/AI we keep the local build.
  useEffect(() => {
    if (!isMultiplayer && deckCards && deckCards.length > 0 && !gameState) {
      setGameState(buildInitialState());
    }
  }, [deckCards]);

  useEffect(() => {
    const map = { ...FALLBACK_CARDS };
    if (deckCards && deckCards.length > 0) {
      deckCards.forEach(c => {
        const id = c.id || c.cardId;
        if (id) {
          map[id] = { ...c, _type: normalizeCardType(c) };
        }
      });
    }
    setCardMap(map);

    (async () => {
      try {
        const data = await loadCards();
        const updatedMap = { ...map };
        (data.heroes || []).forEach(c => { 
          updatedMap[c.id] = { ...c, _type: 'Hero', image: CARD_IMAGES.herois?.[c.id] }; 
        });
        (data.publics || []).forEach(c => { 
          updatedMap[c.id] = { ...c, _type: 'Public', image: CARD_IMAGES.public?.[c.id] }; 
        });
        (data.sabotages || []).forEach(c => { 
          updatedMap[c.id] = { ...c, _type: 'Sabotage', image: CARD_IMAGES.sabotages?.[c.id] }; 
        });
        setCardMap(updatedMap);
      } catch (e) {
        console.log('Using fallback cards:', e);
      }
    })();
  }, [deckCards]);

  // Estado inicial dos modos offline (Local/IA/Tutorial): motor local.
  useEffect(() => {
    if (isMultiplayer) return;
    const timer = setTimeout(() => {
      setGameState(prev => prev || buildInitialState());
    }, 2500);
    return () => clearTimeout(timer);
  }, [matchId]);

  // ── Multiplayer via Supabase ──────────────────────────────
  // Estado público em salas.estado + dados privados em partida_jogadores.
  // O cliente NUNCA cria a partida online: só lê e reage ao servidor.
  // Carrega o estado oficial uma única vez por gatilho (sem consultas duplicadas).
  const supabaseLoadingRef = useRef(false);
  const loadFromServer = async () => {
    if (!isMultiplayer || supabaseLoadingRef.current) return;
    supabaseLoadingRef.current = true;
    try {
      // Sessão local (sem ida à rede): o RLS valida o JWT no banco.
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) return;
      const { data: sala, error } = await supabase
        .from('salas')
        .select('id, codigo, status, estado, host_id')
        .eq('id', matchId)
        .single();
      if (error || !sala) return;
      const { data: mine } = await supabase
        .from('partida_jogadores')
        .select('jogador_id, mao, baralho, descarte')
        .eq('sala_id', matchId)
        .eq('jogador_id', user.id)
        .maybeSingle();

      const seat = sala.host_id === user.id ? 'a' : 'b';
      setMyPid(seat);

      const pub = sala.estado || {};
      if (!pub.phase) return; // ainda não inicializada
      const merged = mergeServerState(pub, { hand: mine?.mao || [], discard: mine?.descarte || [] }, seat);
      merged.matchId = matchId;
      merged.p[seat] = { ...merged.p[seat], deck: mine?.baralho || [] };
      setGameState(merged);
    } catch (e) {
      console.warn('Supabase state load:', e.message);
    } finally {
      supabaseLoadingRef.current = false;
    }
  };

  // Assinatura do Realtime (criada UMA vez; não é recriada a cada recarga).
  useEffect(() => {
    if (!isMultiplayer) return;
    let channel = null;
    let lastReload = 0;
    loadFromServer();
    channel = supabase
      .channel(`sala:${matchId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'salas', filter: `id=eq.${matchId}` }, () => {
        // Coalesce: no máximo 1 recarga a cada 600ms...
        const now = Date.now();
        if (now - lastReload < 600) return;
        lastReload = now;
        // ...e ignora o eco da própria ação (a resposta da função já aplicou).
        if (now - (lastServerApplyRef.current || 0) < 900) return;
        loadFromServer();
      })
      .subscribe();
    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [matchId, isMultiplayer]);

  // Ressincronização pedida por falha de ação (fora da assinatura).
  useEffect(() => {
    if (isMultiplayer && resyncTick > 0) loadFromServer();
  }, [resyncTick]);

  useEffect(() => {
    if (gameState?.gameOver) {
      const won = gameState.winner === myPid;
      setTimeout(() => navigation.replace('Report', {
        won, p1Score: gameState.p?.a?.app || 0, p2Score: gameState.p?.b?.app || 0,
        p1Name: gameState.p?.a?.name, p2Name: gameState.p?.b?.name,
      }), 2000);
    }
  }, [gameState?.gameOver, myPid]);

  // In Local hotseat, the current human player is determined by the phase
  // (A acts on Prep1A/Prep2A/PickA, B acts on Prep1B/Prep2B/PickB). The board
  // layout stays fixed: A is always at the bottom, B mirrored at the top.
  const currentPid = isLocal
    ? (phase === 'Sabotage'
        ? (gameState?.p?.a?.sab && !gameState?.p?.b?.sab ? 'b' : 'a')
        : (phase?.includes('B') ? 'b' : 'a'))
    : myPid;
  const currentPlayer = gameState?.p?.[currentPid];
  const currentOpp = gameState?.p?.[currentPid === 'a' ? 'b' : 'a'];
  const isMyTurn = isLocal
    ? (phase === 'Sabotage' || phase === 'PickA' || phase === 'PickB' || phase?.includes('Prep'))
    // Multiplayer: o estado oficial diz de quem é o turno.
    : (gameState?.turn ? gameState.turn === myPid : false);
  const isTurnB = isLocal ? currentPid === 'b' : (!isMyTurn && (phase?.includes('A') || phase?.includes('B')));
  const topTurnLabel = isTurnB;
  const bottomTurnLabel = isLocal ? !isTurnB : isMyTurn;
  const topPid = myPid === 'a' ? 'b' : 'a';
  const bottomPid = myPid;
  const isSabotagePick = phase === 'Sabotage';
  const isPickPhase = phase === 'PickA' || phase === 'PickB';
  const isChain = phase === 'Chain';

  const aiPhaseRef = useRef(null);
  const aiPreparedRef = useRef(false);
  const aiSabotageRef = useRef(false);
  const aiPickRef = useRef(false);
  const aiCloseRef = useRef(false);
  const aiPassRef = useRef(false);
  const holdRef = useRef(false);

  const dispatchAI = (action, payload) => {
    if (isMultiplayer) return;
    setGameState(prev => {
      try {
        if (!prev || !prev.p || !prev.p.a || !prev.p.b) return prev;
        let next = JSON.parse(JSON.stringify(prev));
        const me = next.p.a;
        const opp = next.p.b;

      switch (action) {
        case 'AI_PLAY_HERO': {
          const { slotIdx, cardId } = payload;
          const card = cardMap[cardId] || { id: cardId, name: 'Herói', f: 4, c: 4, i: 4, t: 4, clss: 'Palhaço', aud: [] };
          opp.hand = opp.hand.filter(id => id !== cardId);
          opp.stage = opp.stage || [null, null];
          if (opp.stage[slotIdx]) {
            const oldHero = opp.stage[slotIdx];
            opp.discard = opp.discard || [];
            if (oldHero.id) opp.discard.push(oldHero.id);
            if (oldHero.aud) oldHero.aud.forEach(a => opp.discard.push(a.id || a));
          }
          opp.stage[slotIdx] = {
            id: card.id, name: card.name,
            clss: card.class || card.clss || 'Palhaço',
            f: card.fame !== undefined ? card.fame : (card.f !== undefined ? card.f : 4),
            c: card.charisma !== undefined ? card.charisma : (card.c !== undefined ? card.c : 4),
            i: card.improv !== undefined ? card.improv : (card.i !== undefined ? card.i : 4),
            t: card.technique !== undefined ? card.technique : (card.t !== undefined ? card.t : 4),
            aud: [], image: card.image || CARD_IMAGES.herois?.[card.id],
            contrato: card.contrato ?? 2, _confrontos: 0
          };
          break;
        }
        case 'AI_ATTACH_AUDIENCE': {
          const { heroIdx, cardId } = payload;
          const card = cardMap[cardId] || { id: cardId, name: 'Público', bonusF: 1, bonusC: 0, bonusI: 0, bonusT: 0 };
          opp.hand = opp.hand.filter(id => id !== cardId);
          opp.maxAud = (opp.maxAud || 0) + 1;
          if (opp.stage && opp.stage[heroIdx]) {
            opp.stage[heroIdx].aud = opp.stage[heroIdx].aud || [];
            if (opp.stage[heroIdx].aud.length >= 5) {
              const replaced = opp.stage[heroIdx].aud.shift();
              opp.discard = opp.discard || [];
              if (replaced?.id) opp.discard.push(replaced.id);
            }
            opp.stage[heroIdx].aud.push({
              id: card.id, name: card.name,
              f: card.bonusF || card.f || 0,
              c: card.bonusC || card.c || 0,
              i: card.bonusI || card.i || 0,
              t: card.bonusT || card.t || 0,
            });
          }
          break;
        }
        case 'AI_PREP': {
          // Mirrors server AiPlayerService.AiPrep: play at most one hero per empty
          // stage slot, then attach at most ONE audience to the hero with the
          // fewest audience (MaxAud < 2). Done atomically on a fresh clone so the
          // slot/audiência targeting is never based on a stale snapshot.
          opp.stage = opp.stage || [null, null];
          const heroCards = opp.hand.filter(id => resolveCard(id)._type === 'Hero');
          let hi = 0;
          for (let i = 0; i < 2 && hi < heroCards.length; i++) {
            if (opp.stage[i] === null) {
              const cardId = heroCards[hi];
              const card = cardMap[cardId] || { id: cardId, name: 'Herói', f: 4, c: 4, i: 4, t: 4, clss: 'Palhaço', aud: [] };
              opp.hand = opp.hand.filter(id => id !== cardId);
              opp.stage[i] = {
                id: card.id, name: card.name,
                clss: card.class || card.clss || 'Palhaço',
                f: card.fame !== undefined ? card.fame : (card.f !== undefined ? card.f : 4),
                c: card.charisma !== undefined ? card.charisma : (card.c !== undefined ? card.c : 4),
                i: card.improv !== undefined ? card.improv : (card.i !== undefined ? card.i : 4),
                t: card.technique !== undefined ? card.technique : (card.t !== undefined ? card.t : 4),
                aud: [], image: card.image || CARD_IMAGES.herois?.[card.id]
              };
              hi++;
            }
          }
          if ((opp.maxAud || 0) < 2) {
            const publicCards = opp.hand.filter(id => resolveCard(id)._type === 'Public');
            if (publicCards.length > 0) {
              let bestIdx = -1;
              let minAud = 99;
              for (let i = 0; i < 2; i++) {
                const h = opp.stage[i];
                if (h && h.aud && h.aud.length < minAud) { minAud = h.aud.length; bestIdx = i; }
              }
              if (bestIdx >= 0 && (opp.stage[bestIdx].aud || []).length < 5) {
                const cardId = publicCards[0];
                const card = cardMap[cardId] || { id: cardId, name: 'Público', bonusF: 1, bonusC: 0, bonusI: 0, bonusT: 0 };
                opp.hand = opp.hand.filter(id => id !== cardId);
                opp.maxAud = (opp.maxAud || 0) + 1;
                opp.stage[bestIdx].aud = opp.stage[bestIdx].aud || [];
                if (opp.stage[bestIdx].aud.length >= 5) {
                  const replaced = opp.stage[bestIdx].aud.shift();
                  opp.discard = opp.discard || [];
                  if (replaced?.id) opp.discard.push(replaced.id);
                }
                opp.stage[bestIdx].aud.push({
                  id: card.id, name: card.name,
                  f: card.bonusF || card.f || 0,
                  c: card.bonusC || card.c || 0,
                  i: card.bonusI || card.i || 0,
                  t: card.bonusT || card.t || 0,
                });
              }
            }
          }
          break;
        }
        case 'AI_PASS_PHASE': {
          opp.maxAud = 0;
          if (next.phase === 'Prep1B') {
            next.phase = 'Prep2A';
            if (opp.deck && opp.deck.length > 0) opp.hand.push(opp.deck.pop());
            if (next.sharedSabotageDeck && next.sharedSabotageDeck.length > 0) opp.hand.push(next.sharedSabotageDeck.pop());
            if (me.deck && me.deck.length > 0) me.hand.push(me.deck.pop());
            if (next.sharedSabotageDeck && next.sharedSabotageDeck.length > 0) me.hand.push(next.sharedSabotageDeck.pop());
          } else if (next.phase === 'Prep2B') {
            next.phase = 'Sabotage';
            // Cada confronto exige nova escolha: limpa restos do anterior.
            next.p.a.sab = null;
            next.p.b.sab = null;
          } else if (next.phase === 'Sabotage') {
            next.phase = 'PickA';
          }
          break;
        }
 case 'AI_SELECT_SABOTAGE': {
            const { cardId } = payload;
            if (cardId) {
              opp.hand = opp.hand.filter(id => id !== cardId);
              opp.discard = opp.discard || [];
              opp.discard.push(cardId);
            }
            opp.sab = cardId || 'skip';
            if (me.sab) {
              next.phase = 'PickA';
            }
            break;
          }
        case 'AI_PICK_PERFORMER': {
          const { slotIdx } = payload;
          const hero = opp.stage[slotIdx];
        if (hero) {
            const myA = next.selectedPerfA || prepConfrontoPerformer(me.stage.find(s => s !== null) || { name: 'Artista', f: 0, c: 0, i: 0, t: 0, aud: [] });
            const perfB = prepConfrontoPerformer(hero);
            if (me.sab) { myA.sab = me.sab; me.sab = null; }
            if (opp.sab) { perfB.sab = opp.sab; opp.sab = null; }
            next.selectedPerfA = null;
            next.confronto = { a: myA, b: perfB, d4Value: 0, diceResolved: false, tie: false };
            next.phase = 'Chain';
          }
          break;
        }
        case 'AI_CLOSE_CONFRONTO': {
           if (!next.confronto) break;
           next.confronto = null;
           next.winner = null;
            next.currentCycle = (next.currentCycle || 1) + 1;
            next.phase = 'Prep1A';
            // Mirror server EndCycle: it does NOT discard audience at cycle end
            // (only resets counters). Audience persists on heroes up to the 5 cap.
            if (me.deck && me.deck.length > 0) me.hand.push(me.deck.pop());
            if (opp.deck && opp.deck.length > 0) opp.hand.push(opp.deck.pop());
            next.sharedSabotageDeck = next.sharedSabotageDeck || ['e1', 'e2', 'e3', 'e4', 'e5'];
            if (next.sharedSabotageDeck.length > 0) {
              me.hand.push(next.sharedSabotageDeck.pop());
              if (next.sharedSabotageDeck.length > 0) opp.hand.push(next.sharedSabotageDeck.pop());
            }
            me.maxAud = 0; me.maxDraw = 0; me.maxEv = 0;
            opp.maxAud = 0; opp.maxDraw = 0; opp.maxEv = 0;
            break;
        }
      }
      return next;
      } catch (e) { console.error('dispatchAI error:', e); return prev; }
    });
  };

  useEffect(() => {
    try {
      if (!gameState || gameState.gameOver) return;
      // Local mode is hotseat (2 humans, same device): B is a human, NOT auto-played.
      // Teste mode: B is auto-played only when the "auto" toggle is ON.
      if (isMultiplayer) return;
      if (isLocal && !(testeMode && aiAuto)) return;

      const p = gameState.phase;
      const opp = gameState.p?.b;
      if (!opp) return;

      if (aiPhaseRef.current !== p) {
        aiPhaseRef.current = p;
        aiPreparedRef.current = false;
        aiSabotageRef.current = false;
        aiPickRef.current = false;
        aiCloseRef.current = false;
      }

      if ((p === 'Prep1B' || p === 'Prep2B') && !aiPreparedRef.current) {
        aiPreparedRef.current = true;
        // Atomic prep for B (mirrors server AiPlayerService.AiPrep): plays heroes
        // on the correct empty slots and attaches 1 audience to the right hero,
        // then advances the phase. Avoids the stale-snapshot overwrite bug.
        setTimeout(() => { try { dispatchAI('AI_PREP', {}); } catch(e) { console.error('AI_PREP error:', e); } }, 300);
        setTimeout(() => { try { dispatchAI('AI_PASS_PHASE', {}); } catch(e) { console.error('AI_PASS_PHASE error:', e); } }, 1800);
        return;
      }

      if (p === 'Sabotage' && !aiSabotageRef.current) {
        if (opp.sab) { aiSabotageRef.current = true; return; }
        aiSabotageRef.current = true;
        const sabotageCards = opp.hand.filter(id => {
          const c = resolveCard(id);
          return c._type === 'Sabotage';
        });
        const cardId = sabotageCards.length > 0 ? sabotageCards[0] : null;
        const delay = me.sab ? 300 : 1500;
        setTimeout(() => { try { dispatchAI('AI_SELECT_SABOTAGE', { cardId }); } catch(e) { console.error('AI_SELECT_SABOTAGE error:', e); } }, delay);
        return;
      }

      if (p === 'PickB' && !aiPickRef.current) {
        aiPickRef.current = true;
        const heroIdx = (opp.stage || [null, null]).findIndex(s => s !== null);
        if (heroIdx >= 0) {
          setTimeout(() => { try { dispatchAI('AI_PICK_PERFORMER', { slotIdx: heroIdx }); } catch(e) { console.error('AI_PICK_PERFORMER error:', e); } }, 800);
        }
        return;
      }

    } catch (e) {
      console.error('AI effect error:', e);
    }
  }, [gameState?.phase, gameState?.confronto?.diceResolved, aiAuto]);

  useEffect(() => {
    if (aiAuto) {
      aiPreparedRef.current = false;
      aiSabotageRef.current = false;
      aiPickRef.current = false;
      aiCloseRef.current = false;
    }
  }, [aiAuto]);


  useEffect(() => {
    const c = gameState?.confronto;
    const final = c?.d4Value || 0;
    if (!c || final === 0 || !c.diceResolved) {
      setDiceSpinVal(0);
      setDiceResolving(false);
      setDiceFinished(false);
      return;
    }
    if (diceTimerRef.current) clearInterval(diceTimerRef.current);
    setDiceResolving(true);
    setDiceFinished(false);
    let tick = 0;
    const spins = 12;
    diceTimerRef.current = setInterval(() => {
      tick += 1;
      if (tick >= spins) {
        clearInterval(diceTimerRef.current);
        diceTimerRef.current = null;
        setDiceSpinVal(final);
        setDiceResolving(false);
        setDiceFinished(true);
      } else {
        setDiceSpinVal(Math.floor(Math.random() * 4) + 1);
      }
    }, 90);
  }, [gameState?.confronto?.d4Value, gameState?.confronto?.diceResolved]);

  useEffect(() => {
    if (!gameState || gameState.gameOver || gameState.confronto) return;
    if (isMultiplayer) return;
    const me = gameState.p?.a;
    const opp = gameState.p?.b;
    if (!me || !opp) return;

    const phase = gameState.phase;
    if (phase !== 'Chain') return;

    const myHeroesAlive = (me.stage || []).filter(s => s !== null).length;
    const oppHeroesAlive = (opp.stage || []).filter(s => s !== null).length;
    const myDeckEmpty = (me.deck || []).length === 0;
    const oppDeckEmpty = (opp.deck || []).length === 0;

    if (oppHeroesAlive === 0 || oppDeckEmpty) {
      setGameState(prev => ({ ...prev, gameOver: true, winner: 'a' }));
    } else if (myHeroesAlive === 0 || myDeckEmpty) {
      setGameState(prev => ({ ...prev, gameOver: true, winner: 'b' }));
    }
  }, [gameState?.phase, gameState?.confronto, gameState?.p?.a?.stage?.length, gameState?.p?.b?.stage?.length, gameState?.p?.a?.deck?.length, gameState?.p?.b?.deck?.length]);

  const prevStageRef = useRef(null);
  useEffect(() => {
    if (!gameState) return;
    const cur = {
      a: (gameState.p?.a?.stage || []).map(s => s ? s.id : null),
      b: (gameState.p?.b?.stage || []).map(s => s ? s.id : null),
    };
    const prev = prevStageRef.current;
    if (prev) {
      ['a', 'b'].forEach(pid => {
        (cur[pid] || []).forEach((id, idx) => {
          const prevId = prev[pid] && prev[pid][idx];
          if (prevId && id !== prevId) {
            const hero = (gameState.p?.[pid]?.stage || [])[idx] || { id: prevId, name: prevId };
            setDestroyAnim({
              key: `${pid}-${idx}-${Date.now()}`,
              pid,
              idx,
              card: hero,
              dir: pid === 'a' ? 1 : -1,
            });
          }
        });
      });
    }
    prevStageRef.current = cur;
  }, [gameState]);

  useEffect(() => {
    if (!destroyAnim) return;
    const cached = slotPosRef.current[`${destroyAnim.pid}-${destroyAnim.idx}`];
    const node = heroPosRef.current[`${destroyAnim.pid}-${destroyAnim.idx}`];
    const setPos = (x, y, w, h) => setDestroyPos({ x: x + w / 2, y: y + h / 2 });
    if (node && node.measureInWindow) {
      node.measureInWindow((x, y, w, h) => {
        if (w > 0 || h > 0) setPos(x, y, w, h);
        else if (cached) setPos(cached.x, cached.y, cached.w, cached.h);
      });
    } else if (cached) {
      setPos(cached.x, cached.y, cached.w, cached.h);
    }
  }, [destroyAnim]);

  const resolveCard = (input) => {
    const id = typeof input === 'string' ? input : (input?.id || String(input));
    const known = cardMap[id] || SABOTAGE_CARDS[id] || PUBLICS[id] || HEROES[id];
    const type = known && (known._type === 'Hero' || known._type === 'Public' || known._type === 'Sabotage')
      ? known._type
      : inferCardType(id);
    const image = known?.image || (type === 'Hero' ? CARD_IMAGES.herois?.[id]
      : type === 'Public' ? CARD_IMAGES.public?.[id]
      : CARD_IMAGES.sabotages?.[id]);
    return known ? { ...known, _type: type, image } : { id, name: id, _type: type, class: 'palhaco', image };
  };

  const getHand = (hand) => (hand || []).map(id => resolveCard(id));
  const myHand = getHand(bottomP?.hand);
  const oppHand = getHand(topP?.hand);
  const mySabotages = myHand.filter(c => c._type === 'Sabotage');
  const myHeroesPublic = myHand.filter(c => c._type !== 'Sabotage');
  const oppSabotages = oppHand.filter(c => c._type === 'Sabotage');
  const oppHeroesPublic = oppHand.filter(c => c._type !== 'Sabotage');

  const canAct = () => {
    if (!gameState || gameState.pendingChoice || gameState.confronto || phase === 'GameOver') return false;
    return isMyTurn || isSabotagePick;
  };

  const recalcAudStats = (perf) => {
    if (!perf) return;
    const activeAuds = (perf.aud || []).filter(a => !a._deactivated);
    perf._audF = activeAuds.reduce((s, a) => s + (a.f || 0), 0);
    perf._audC = activeAuds.reduce((s, a) => s + (a.c || 0), 0);
    perf._audI = activeAuds.reduce((s, a) => s + (a.i || 0), 0);
    perf._audT = activeAuds.reduce((s, a) => s + (a.t || 0), 0);
    perf._fa = (perf.f || 4) + perf._audF + (perf._fxf || 0);
    perf._ca = (perf.c || 4) + perf._audC + (perf._fxc || 0);
    perf._ia = (perf.i || 4) + perf._audI + (perf._fxi || 0);
    perf._ta = (perf.t || 4) + perf._audT + (perf._fxt || 0);
  };

const applySabotageFxToPerf = (myPerf, oppPerf, cardId, pid, meData, oppData) => {
      const card = cardMap[cardId] || resolveCard(cardId);
      if (!card || !card.fx) return;
      if (card.classReq && myPerf?.clss !== card.classReq) return;
      const fx = card.fx;
    const effConfig = getSabotageEffect(cardId);
    const saboteur = pid === 'a' ? meData : oppData;
    const victim = pid === 'a' ? oppData : meData;
    if (fx.startsWith('buff') || fx.startsWith('nerf')) {
      const target = fx.startsWith('buff') ? myPerf : oppPerf;
      if (!target) return;
      let f = 0, c = 0, i = 0, t = 0;
      if (effConfig?.stats) {
        f = effConfig.stats.f || 0;
        c = effConfig.stats.c || 0;
        i = effConfig.stats.i || 0;
        t = effConfig.stats.t || 0;
      } else {
        switch (fx) {
          case 'buffAll': f = 2; c = 2; i = 2; t = 2; break;
          case 'nerfAll': f = -1; c = -1; i = -1; t = -1; break;
          case 'buffF': f = 3; break;
          case 'buffC': c = 2; break;
          case 'buffI': i = 3; break;
          case 'buffT': t = 2; break;
          case 'nerfF': f = -3; break;
          case 'nerfF2': f = -2; break;
          case 'nerfC': c = -2; break;
          case 'nerfI': i = -3; break;
          case 'nerfI2': i = -2; break;
          case 'nerfT': t = -3; break;
          case 'nerfFC': f = -2; c = -1; break;
        }
      }
      target._fxf = (target._fxf || 0) + f;
      target._fxc = (target._fxc || 0) + c;
      target._fxi = (target._fxi || 0) + i;
      target._fxt = (target._fxt || 0) + t;
      target._fa = (target.f || 4) + (target._audF || 0) + target._fxf;
      target._ca = (target.c || 4) + (target._audC || 0) + target._fxc;
      target._ia = (target.i || 4) + (target._audI || 0) + target._fxi;
      target._ta = (target.t || 4) + (target._audT || 0) + target._fxt;
    } else if (fx === 'boo') {
      if (victim) victim.boo = (victim.boo || 0) + 1;
    } else if (fx === 'applause') {
      if (saboteur) saboteur.app = (saboteur.app || 0) + 1;
    } else if (fx === 'extraDraw') {
      if (saboteur) saboteur.maxDraw = (saboteur.maxDraw || 0) - 1;
    } else if (fx === 'drawAud') {
      if (saboteur && saboteur.hand) {
        const available = Object.values(cardMap).filter(c => c._type === 'Public' && !saboteur.hand.includes(c.id));
        if (available.length > 0) {
          const drawn = available[Math.floor(Math.random() * available.length)];
          saboteur.hand.push(drawn.id);
        }
      }
} else if (fx === 'winApp') {
        if (myPerf) { myPerf._winApp = true; myPerf._winAppStat = effConfig?.stat || card?.statReq || null; }
      } else if (fx === 'deactivateAud') {
        const card = resolveCard(cardId);
        if (card.classReq && myPerf?.clss !== card.classReq) return;

        // Set flag on the performer who used the sabotage, so they can choose opponent's audience
        if (myPerf) {
          myPerf._deactivateAudRequested = true;
          myPerf._deactivateAudFrom = pid;
        }
      } else if (fx === 'swapTI') {
      const tA = myPerf._ia; myPerf._ia = myPerf._ta; myPerf._ta = tA;
      if (oppPerf) { const tB = oppPerf._ia; oppPerf._ia = oppPerf._ta; oppPerf._ta = tB; }
    } else if (fx === 'swapCI') {
      const cA = myPerf._ia; myPerf._ia = myPerf._ca; myPerf._ca = cA;
      if (oppPerf) { const cB = oppPerf._ia; oppPerf._ia = oppPerf._ca; oppPerf._ca = cB; }
    } else if (fx === 'reroll') {
      myPerf._rerollPending = true;
      myPerf._rerollFrom = pid;
    } else if (fx === 'rmAud') {
      if (oppPerf?.aud?.length > 0) {
        const removed = oppPerf.aud.pop();
        if (removed && victim) {
          victim.discard = victim.discard || [];
          victim.discard.push(removed.id || removed);
        }
        recalcAudStats(oppPerf);
      }
    } else if (fx === 'pickAud') {
      if (oppPerf?.aud?.length > 0) {
        const removed = oppPerf.aud.pop();
        if (removed && victim) {
          victim.discard = victim.discard || [];
          victim.discard.push(removed.id || removed);
        }
        recalcAudStats(oppPerf);
      }
         } else if (fx === 'swapAud') {
           if (pid === 'a') {
             myPerf._swapAudRequested = true;
             myPerf._swapAudFrom = pid;
           } else {
             if (myPerf?.aud?.length > 0 && oppPerf?.aud?.length > 0) {
               const myAud = myPerf.aud.pop();
               const oppAud = oppPerf.aud.pop();
               if (myAud) oppPerf.aud.push(myAud);
               if (oppAud) myPerf.aud.push(oppAud);
               recalcAudStats(myPerf);
               recalcAudStats(oppPerf);
             }
           }
    } else if (fx === 'copyAud') {
      if (myPerf?.aud?.length > 0 && oppPerf?.aud?.length > 0) {
        const src = oppPerf.aud[oppPerf.aud.length - 1];
        const dst = myPerf.aud[myPerf.aud.length - 1];
        if (src && dst) {
          ATTRS.forEach(a => { const tmp = dst[a]; dst[a] = src[a]; src[a] = tmp; });
        }
        recalcAudStats(myPerf);
        recalcAudStats(oppPerf);
      }
    }
  };

  const prepConfrontoPerformer = (hero) => {
    if (!hero) return null;
    const srcAud = (hero.aud || []).filter(a => !a._deactivated);
    const audF = srcAud.reduce((s, a) => s + (a.f || 0), 0);
    const audC = srcAud.reduce((s, a) => s + (a.c || 0), 0);
    const audI = srcAud.reduce((s, a) => s + (a.i || 0), 0);
    const audT = srcAud.reduce((s, a) => s + (a.t || 0), 0);
    return {
      ...hero,
      aud: (hero.aud || []).map(a => ({...a})),
      _audF: audF,
      _audC: audC,
      _audI: audI,
      _audT: audT,
      _fxF: 0,
      _fxC: 0,
      _fxI: 0,
      _fxT: 0,
      _fA: (hero.f ?? 4) + audF,
      _cA: (hero.c ?? 4) + audC,
      _iA: (hero.i ?? 4) + audI,
      _tA: (hero.t ?? 4) + audT,
    };
  };

  // Combina o estado público do servidor com os dados privados do jogador logado.
  const mergeServerState = (pub, you, seat) => {
    const merged = JSON.parse(JSON.stringify(pub || {}));
    merged.yourPid = seat;
    merged.version = pub?.version ?? 0;
    merged.p = merged.p || {};
    const oppKey = seat === 'a' ? 'b' : 'a';
    if (you) {
      merged.p[seat] = { ...(merged.p[seat] || {}), hand: you.hand || [], discard: you.discard || [] };
      // Mantém o tamanho do deck correto para o HUD (o conteúdo real só vem no load).
      if (Array.isArray(you.deck)) merged.p[seat].deck = you.deck;
      else if (typeof you.deckCount === 'number') merged.p[seat].deck = new Array(you.deckCount).fill('?');
    }
    // Adversário: só contagem, nunca as cartas.
    merged.p[oppKey] = { ...(merged.p[oppKey] || {}), hand: [] };
    merged.sharedSabotageDeck = new Array(Number(merged.sharedSabotageCount || 0)).fill('?');
    return merged;
  };

  // Envia a ação para o servidor autoritativo (Supabase Edge Function).
  const actionInFlightRef = useRef(false);
  const lastServerApplyRef = useRef(0);
  const [lastTiming, setLastTiming] = useState(null); // diagnóstico de latência (só multiplayer)
  const sendServerAction = async (action, payload = {}) => {
    if (actionInFlightRef.current) return; // evita envio duplicado
    actionInFlightRef.current = true;
    try {
      const expectedVersion = gameState?.version;
      const { data, error } = await supabase.functions.invoke('vd-engine', {
        body: { matchId, action, payload, expectedVersion },
      });
      if (error) {
        // Extrai a mensagem real do corpo da resposta (não só "non-2xx").
        let msg = error.message;
        let status = null;
        try {
          const res = error.context;
          status = res?.status ?? null;
          const text = await res?.text?.();
          if (text) {
            try {
              const body = JSON.parse(text);
              msg = body?.error || body?.message || text;
              if (body?.stage) msg = `[${body.stage}] ${msg}`;
            } catch (e2) {
              msg = text.slice(0, 200); // corpo não-JSON (erro de infraestrutura)
            }
          }
        } catch (e) {}
        console.error('[vd-engine]', status, msg);
        throw new Error(status ? `[${status}] ${msg}` : msg);
      }
      if (data?.error) throw new Error(data.error);
      // Diagnóstico de latência (ms): auth / load / engine / persist / total
      if (data?.timing) {
        console.log('[vd-engine timing]', data.timing);
        setLastTiming(data.timing);
      }
      // Aplica o estado devolvido pelo servidor (já com a versão nova).
      if (data?.state) {
        const seat = data.seat || data.state?.you?.seat || myPid;
        lastServerApplyRef.current = Date.now();
        setGameState(mergeServerState(data.state, data.state.you, seat));
      }
    } catch (e) {
      // Volta ao estado oficial do servidor (desfaz a atualização otimista).
      setResyncTick((t) => t + 1);
      Alert.alert('Ação não aplicada', e.message || 'Tente novamente.');
    } finally {
      actionInFlightRef.current = false;
    }
  };

  // Multiplayer: manda para o servidor. Offline: aplica no motor local.
  const act = (action, payload) => {
    if (isMultiplayer) {
      // Servidor é a autoridade: a resposta/Realtime atualiza a tela.
      sendServerAction(action, payload);
      return;
    }
    dispatchLocal(action, payload);
  };

  // Ações que só existem no servidor (escolhas pendentes).
  const serverOnly = (action, payload) => {
    if (isMultiplayer) sendServerAction(action, payload);
  };

  const dispatchLocal = (action, payload) => {
    if (isMultiplayer) return;

    // Normaliza os nomes das ações recebidas pela interface.
    // Isso afeta somente o motor local, nunca as ações do Supabase.
    const localActionAliases = {
      playHero: 'PLAY_HERO',
      attachAudience: 'ATTACH_AUDIENCE',
      selectSabotage: 'SELECT_SABOTAGE',
      pickPerformer: 'PICK_PERFORMER',
      rollDice: 'ROLL_DICE',
      rerollDice: 'REROLL_DICE',
      acceptReroll: 'ACCEPT_REROLL',
      closeConfronto: 'CLOSE_CONFRONTO',
      pass: 'PASS_PHASE',
    };

    action = localActionAliases[action] || action;

    setGameState(prev => {
      if (!prev) return prev;
      let next = JSON.parse(JSON.stringify(prev));
      const me = next.p.a;
      const opp = next.p.b;
      // In Local hotseat the acting player follows the phase (A: *A phases,
      // B: *B phases). Non-Local (offline AI fallback) keeps acting as A.
      const curPid = isLocal ? (next.phase?.includes('B') ? 'b' : 'a') : 'a';
      const cur = next.p[curPid];
      const curOpp = next.p[curPid === 'a' ? 'b' : 'a'];

      switch (action) {
        case 'SEND_TO_BASTIDORES': {
          const { cardId, pid } = payload;
          const player = pid === 'b' ? opp : me;
          const isPrepPhase = isPrep(next.phase);
          if (!player || !isPrepPhase) { Alert.alert('Ação indisponível', 'Envie aos bastidores apenas na sua fase de preparação.'); break; }
          if (!cardId || !(player.hand || []).includes(cardId)) { Alert.alert('Ação indisponível', 'Essa carta não está na sua mão.'); break; }
          const sent = player._bastidoresSent || 0;
          if (sent >= 2) { Alert.alert('Limite', 'Você já enviou 2 cartas aos bastidores nesta fase.'); break; }
          player.hand = player.hand.filter(id => id !== cardId);
          // Vai para os bastidores (descarte do jogador)...
          player.discard = player.discard || [];
          player.discard.push(cardId);
          player._bastidoresSent = sent + 1;
          // ...e compra 1 do PRÓPRIO deck (máx. 3 por turno; nunca da pilha de sabotagens).
          if ((player._bastidoresDraws || 0) < 3 && player.deck && player.deck.length > 0) {
            player.hand.push(player.deck.pop());
            player._bastidoresDraws = (player._bastidoresDraws || 0) + 1;
          }
          break;
        }
        case 'PLAY_HERO': {
          const { cardId } = payload;
          const slotIdx = payload.slotIdx ?? payload.stageIdx;
          const target = isLocal ? cur : me;
          const card = cardMap[cardId] || { id: cardId, name: 'Herói', f: 4, c: 4, i: 4, t: 4, clss: 'Palhaço', aud: [] };
          target.hand = target.hand.filter(id => id !== cardId);
          target.stage = target.stage || [null, null];
          if (target.stage[slotIdx]) {
            const oldHero = target.stage[slotIdx];
            target.discard = target.discard || [];
            if (oldHero.id) target.discard.push(oldHero.id);
            if (oldHero.aud) {
              oldHero.aud.forEach(a => target.discard.push(a.id || a));
            }
          }
          target.stage[slotIdx] = {
            id: card.id,
            name: card.name,
            clss: card.class || card.clss || 'Palhaço',
            f: card.fame !== undefined ? card.fame : (card.f !== undefined ? card.f : 4),
            c: card.charisma !== undefined ? card.charisma : (card.c !== undefined ? card.c : 4),
            i: card.improv !== undefined ? card.improv : (card.i !== undefined ? card.i : 4),
            t: card.technique !== undefined ? card.technique : (card.t !== undefined ? card.t : 4),
            aud: [],
            image: card.image || CARD_IMAGES.herois?.[card.id],
            contrato: card.contrato ?? 2, _confrontos: 0
          };
          break;
        }
        case 'ATTACH_AUDIENCE': {
          const { heroIdx, cardId, replaceAudIdx } = payload;
          const card = cardMap[cardId] || { id: cardId, name: 'Público', bonusF: 1, bonusC: 0, bonusI: 0, bonusT: 0 };
          const target = isLocal ? cur : me;
          if (target.hand) target.hand = target.hand.filter(id => id !== cardId);
          target.maxAud = (target.maxAud || 0) + 1;
          if (target.stage && target.stage[heroIdx]) {
            target.stage[heroIdx].aud = target.stage[heroIdx].aud || [];
            if (replaceAudIdx !== undefined && replaceAudIdx >= 0 && replaceAudIdx < target.stage[heroIdx].aud.length) {
              const replaced = target.stage[heroIdx].aud[replaceAudIdx];
              target.discard = target.discard || [];
              if (replaced.id) target.discard.push(replaced.id);
              target.stage[heroIdx].aud[replaceAudIdx] = {
                id: card.id,
                name: card.name,
                f: card.bonusF || card.f || 0,
                c: card.bonusC || card.c || 0,
                i: card.bonusI || card.i || 0,
                t: card.bonusT || card.t || 0,
              };
            } else {
              if (target.stage[heroIdx].aud.length >= 5) {
                const replaced = target.stage[heroIdx].aud.shift();
                target.discard = target.discard || [];
                if (replaced?.id) target.discard.push(replaced.id);
              }
              target.stage[heroIdx].aud.push({
                id: card.id,
                name: card.name,
                f: card.bonusF || card.f || 0,
                c: card.bonusC || card.c || 0,
                i: card.bonusI || card.i || 0,
                t: card.bonusT || card.t || 0,
              });
            }
          }
          break;
        }
        case 'PASS_PHASE': {
          if (cur) cur.maxAud = 0;
          if (me) me.maxAud = 0;
          if (next.phase === 'Prep1A') {
            next.phase = 'Prep1B';
            if (isLocal) {
              if (opp.deck && opp.deck.length > 0) opp.hand.push(opp.deck.pop());
              if (next.sharedSabotageDeck && next.sharedSabotageDeck.length > 0) opp.hand.push(next.sharedSabotageDeck.pop());
            }
          } else if (next.phase === 'Prep1B') {
            next.phase = 'Prep2A';
            if (isLocal) {
              if (me.deck && me.deck.length > 0) me.hand.push(me.deck.pop());
              if (next.sharedSabotageDeck && next.sharedSabotageDeck.length > 0) me.hand.push(next.sharedSabotageDeck.pop());
            }
          } else if (next.phase === 'Prep2A') {
            next.phase = 'Prep2B';
            if (isLocal) {
              if (opp.deck && opp.deck.length > 0) opp.hand.push(opp.deck.pop());
              if (next.sharedSabotageDeck && next.sharedSabotageDeck.length > 0) opp.hand.push(next.sharedSabotageDeck.pop());
            }
          } else if (next.phase === 'Prep2B') {
            next.phase = 'Sabotage';
          } else if (next.phase === 'PickA') {
            const heroesOnStage = ((isLocal ? cur : me).stage || []).filter(s => s !== null).length;
            if (heroesOnStage > 1) {
              break;
            }
            next.phase = 'PickB';
          } else if (next.phase === 'Sabotage') {
            next.phase = 'PickA';
          } else if (next.phase === 'PickB' || next.phase === 'Chain') {
            if (!next.confronto) {
              const myHero = me.stage.find(s => s !== null) || { name: 'Artista', f: 0, c: 0, i: 0, t: 0, aud: [] };
              const oppHero = opp.stage.find(s => s !== null) || { name: isLocal ? 'Jogador B' : 'A Máquina', f: 0, c: 0, i: 0, t: 0, aud: [] };
              const perfA = prepConfrontoPerformer(myHero);
              const perfB = prepConfrontoPerformer(oppHero);
              if (me.sab) { perfA.sab = me.sab; me.sab = null; }
              if (opp.sab) { perfB.sab = opp.sab; opp.sab = null; }
              next.confronto = {
                a: perfA,
                b: perfB,
                d4Value: 0,
                diceResolved: false,
                tie: false
              };
            }
            next.phase = 'Chain';
          }
          break;
        }
        case 'PICK_PERFORMER': {
          const slotIdx = payload.slotIdx ?? payload.heroIdx;
          const actor = isLocal ? cur : me;
          const pickedIsB = isLocal && (next.phase === 'PickB' || curPid === 'b');

          const actorHero = (slotIdx >= 0 && actor.stage && actor.stage[slotIdx])
            ? actor.stage[slotIdx]
            : ((actor.stage || []).find(s => s !== null) || { name: 'Artista', f: 0, c: 0, i: 0, t: 0, aud: [] });
          const perfActor = prepConfrontoPerformer(actorHero);
          if (actor.sab && actor.sab !== 'skip') { perfActor.sab = actor.sab; }
          actor.sab = null;

          if (!pickedIsB) {
            // Player A picked in PickA
            next.selectedPerfA = perfActor;
            next.phase = 'PickB';

            // Check if Player B needs to pick or auto-pick
            const heroesB = (next.p.b.stage || []).filter(s => s !== null);
            if (heroesB.length <= 1) {
              const heroB = heroesB[0] || { name: isLocal ? 'Jogador B' : 'A Máquina', f: 0, c: 0, i: 0, t: 0, aud: [] };
              const perfB = prepConfrontoPerformer(heroB);
              if (next.p.b.sab && next.p.b.sab !== 'skip') { perfB.sab = next.p.b.sab; }
              next.p.b.sab = null;
              next.confronto = {
                a: next.selectedPerfA,
                b: perfB,
                d4Value: 0,
                diceResolved: false,
                tie: false
              };
              next.selectedPerfA = null;
              next.phase = 'Chain';
            }
          } else {
            // Player B picked in PickB
            const heroAFallback = (next.p.a.stage || []).find(s => s !== null) || { name: 'Artista', f: 0, c: 0, i: 0, t: 0, aud: [] };
            const perfA = next.selectedPerfA || prepConfrontoPerformer(heroAFallback);
            if (next.p.a.sab && next.p.a.sab !== 'skip') { perfA.sab = next.p.a.sab; }
            next.p.a.sab = null;
            next.confronto = {
              a: perfA,
              b: perfActor,
              d4Value: 0,
              diceResolved: false,
              tie: false
            };
            next.selectedPerfA = null;
            next.phase = 'Chain';
          }
          break;
        }
        case 'ROLL_DICE': {
          if (next.confronto) {
            const d4 = Math.floor(Math.random() * 4) + 1;
            next.confronto.d4Value = d4;
            next.confronto.diceResolved = true;
            next.confronto._wasRerolled = false;
             const attrKeys = ['f', 'c', 'i', 't'];
             const attrKey = attrKeys[d4 - 1];
             const vA = confAttrTotal(next.confronto.a, attrKey);
             const vB = confAttrTotal(next.confronto.b, attrKey);
             if (vA === vB) {
               me.boo = (me.boo || 0) + 1;
               opp.boo = (opp.boo || 0) + 1;
               next.winner = null;
               next.confronto.tie = true;
             } else if (vA > vB) {
               me.app = (me.app || 0) + 1;
               opp.boo = (opp.boo || 0) + 1;
                const expectedAttrKey = next.confronto.a?._winAppStat;
                if (vA > vB && attrKey === expectedAttrKey && next.confronto.a?._winApp) me.app += 1;
                next.winner = 'a';
                next.confronto.tie = false;
             } else {
               opp.app = (opp.app || 0) + 1;
               me.boo = (me.boo || 0) + 1;
               if (next.confronto.b?._winApp) opp.app += 1;
               next.winner = 'b';
               next.confronto.tie = false;
             }
           }
            break;
          }
        case 'REROLL_DICE': {
            if (next.confronto) {
              const d4 = Math.floor(Math.random() * 4) + 1;
              next.confronto.d4Value = d4;
              next.confronto.diceResolved = false;
              next.confronto._wasRerolled = true;
              next.confronto.rerollPending = false;
            }
            break;
          }
          case 'ACCEPT_REROLL': {
            if (next.confronto) {
              next.confronto.rerollPending = false;
              next.confronto.diceResolved = true;
              next.confronto._wasRerolled = false;
              const attrKeys = ['f', 'c', 'i', 't'];
              const attrKey = attrKeys[next.confronto.d4Value - 1];
              const vA = confAttrTotal(next.confronto.a, attrKey);
              const vB = confAttrTotal(next.confronto.b, attrKey);
              if (vA === vB) {
                me.boo = (me.boo || 0) + 1;
                opp.boo = (opp.boo || 0) + 1;
                next.winner = null;
                next.confronto.tie = true;
              } else if (vA > vB) {
                me.app = (me.app || 0) + 1;
                opp.boo = (opp.boo || 0) + 1;
                const expectedAttrKey = next.confronto.a?._winAppStat;
                if (vA > vB && attrKey === expectedAttrKey && next.confronto.a?._winApp) me.app += 1;
                next.winner = 'a';
                next.confronto.tie = false;
              } else {
                opp.app = (opp.app || 0) + 1;
                me.boo = (me.boo || 0) + 1;
                if (next.confronto.b?._winApp) opp.app += 1;
                next.winner = 'b';
                next.confronto.tie = false;
              }
            }
            break;
          }
          case 'SELECT_SABOTAGE': {
            const { cardId, pid } = payload;
            const player = pid === 'b' ? opp : me;
            if (player) {
              if (cardId) {
                player.hand = player.hand.filter(id => id !== cardId);
                player.discard = player.discard || [];
                player.discard.push(cardId);
              }
              player.sab = cardId || 'skip';
              if (me.sab && opp.sab) {
                next.phase = 'PickA';
                const heroesA = (next.p.a.stage || []).filter(s => s !== null);
                if (heroesA.length <= 1) {
                  const heroA = heroesA[0] || { name: 'Artista', f: 0, c: 0, i: 0, t: 0, aud: [] };
                  const perfA = prepConfrontoPerformer(heroA);
                  if (next.p.a.sab && next.p.a.sab !== 'skip') { perfA.sab = next.p.a.sab; }
                  next.p.a.sab = null;
                  next.selectedPerfA = perfA;
                  next.phase = 'PickB';

                  const heroesB = (next.p.b.stage || []).filter(s => s !== null);
                  if (heroesB.length <= 1) {
                    const heroB = heroesB[0] || { name: isLocal ? 'Jogador B' : 'A Máquina', f: 0, c: 0, i: 0, t: 0, aud: [] };
                    const perfB = prepConfrontoPerformer(heroB);
                    if (next.p.b.sab && next.p.b.sab !== 'skip') { perfB.sab = next.p.b.sab; }
                    next.p.b.sab = null;
                    next.confronto = {
                      a: next.selectedPerfA,
                      b: perfB,
                      d4Value: 0,
                      diceResolved: false,
                      tie: false
                    };
                    next.selectedPerfA = null;
                    next.phase = 'Chain';
                  }
                }
              }
            }
            break;
          }
        case 'CLOSE_CONFRONTO': {
          if (!next.confronto) break;
          // Both combatants lose 1 random audience before clearing confronto
          const perfA = next.confronto.a;
          const perfB = next.confronto.b;
          const applyContract = (perf, player) => {
            if (!perf?.id) return;
            const stage = next.p[player].stage || [];
            const idx = stage.findIndex(h => h && h.id === perf.id);
            if (idx < 0) return;
            const hero = stage[idx];
            hero._confrontos = (hero._confrontos || 0) + 1;
            const limit = hero.contrato ?? 2;
            if ((hero._confrontos || 0) >= limit) {
              next.p[player].discard = next.p[player].discard || [];
              next.p[player].discard.push(hero.id);
              (hero.aud || []).forEach(a => {
                if (a?.id) next.p[player].discard.push(a.id);
              });
              stage[idx] = null;
            }
          };
          applyContract(perfA, 'a');
          applyContract(perfB, 'b');
          if (perfA?.id) {
            const heroA = (next.p.a.stage || []).find(h => h && h.id === perfA.id);
            if (heroA && heroA.aud && heroA.aud.length > 0) {
              const idx = Math.floor(Math.random() * heroA.aud.length);
              const discarded = heroA.aud.splice(idx, 1)[0];
              next.p.a.discard = next.p.a.discard || [];
              if (discarded?.id) next.p.a.discard.push(discarded.id);
            }
          }
          if (perfB?.id) {
            const heroB = (next.p.b.stage || []).find(h => h && h.id === perfB.id);
            if (heroB && heroB.aud && heroB.aud.length > 0) {
              const idx = Math.floor(Math.random() * heroB.aud.length);
              const discarded = heroB.aud.splice(idx, 1)[0];
              next.p.b.discard = next.p.b.discard || [];
              if (discarded?.id) next.p.b.discard.push(discarded.id);
            }
          }
          next.confronto = null;
          next.winner = null;
          next.p.a.sab = null;
          next.p.b.sab = null;
          next.currentCycle = (next.currentCycle || 1) + 1;
          next.phase = 'Prep1A';
          me._bastidoresSent = 0;
          opp._bastidoresSent = 0;
          me._bastidoresDraws = 0;
          opp._bastidoresDraws = 0;
          if (next.currentCycle > 1) {
            if (me.deck && me.deck.length > 0) me.hand.push(me.deck.pop());
            if (next.sharedSabotageDeck && next.sharedSabotageDeck.length > 0) me.hand.push(next.sharedSabotageDeck.pop());
            if (!isLocal && opp.deck && opp.deck.length > 0) opp.hand.push(opp.deck.pop());
            if (!isLocal && next.sharedSabotageDeck && next.sharedSabotageDeck.length > 0) opp.hand.push(next.sharedSabotageDeck.pop());
            if (me._extraDraw) {
              if (me.deck && me.deck.length > 0) me.hand.push(me.deck.pop());
              if (next.sharedSabotageDeck && next.sharedSabotageDeck.length > 0) me.hand.push(next.sharedSabotageDeck.pop());
              me._extraDraw = false;
            }
          }
          me.maxAud = 0; me.maxDraw = 0; me.maxEv = 0;
          opp.maxAud = 0; opp.maxDraw = 0; opp.maxEv = 0;
          break;
        }
        default:
          break;
      }
      return next;
    });
  };

    const handleRerollDice = () => {
      act('rerollDice', {});
    };
    const handleAcceptReroll = () => {
      act('acceptReroll', {});
    };
    const handleCloseConfronto = () => {
      act('closeConfronto', {});
    };

    const handleCardTap = (card, ownerPid = myPid) => {
     if (!card || !card.id) return;
     if (gameState?.pendingChoice) return;
     setPreviewCard(card);
     if (!canAct()) {
       if (isMultiplayer && gameState?.turn && gameState.turn !== myPid) {
         Alert.alert('Não é a sua vez', `Agora é a vez de ${gameState?.p?.[gameState.turn]?.name || 'seu oponente'}.`);
       }
       return;
     }
     // Local hotseat: a human may only act on their OWN hand during their turn.
     if (isLocal && ownerPid !== currentPid) { setPreviewCard(null); return; }
     // Teste auto: machine plays B, so ignore manual taps on B cards.
     if (testeMode && aiAuto && ownerPid === 'b') { setPreviewCard(null); return; }

     try {
       const isMyPrep = isLocal
         ? isPrep(phase)
         : (isPrep(phase) && gameState?.turn === myPid);
       if (isMyPrep) {
         const stage = (isLocal ? currentPlayer : me)?.stage || [null, null];
      if (card._type === 'Hero') {
        const filled = stage.map((s, i) => s !== null ? i : -1).filter(i => i >= 0);
        if (filled.length < 2) {
          const emptyIdx = stage.findIndex(s => s === null);
          act('playHero', { stageIdx: emptyIdx, cardId: card.id });
          setPreviewCard(null);
        } else {
          setReplaceTarget({ 
            cardId: card.id, 
            heroes: filled.map(i => ({ 
              idx: i, 
              name: stage[i].name, 
              clss: stage[i].clss, 
              f: stage[i].f, 
              c: stage[i].c, 
              i: stage[i].i, 
              t: stage[i].t 
            })) 
          });
          setPreviewCard(null);
        }
      } else if (card._type === 'Public' || card._type === 'audience' || card.type === 'Public' || card.type === 'audience' || card.bonusF !== undefined || card.bonusC !== undefined || card.bonusI !== undefined || card.bonusT !== undefined) {
         if ((isLocal ? (currentPlayer?.maxAud || 0) : (me?.maxAud || 0)) >= 2) { setPreviewCard(null); Alert.alert('Limite', 'Máximo de 2 públicos por rodada'); return; }
        const filled = stage.map((s, i) => s !== null ? i : -1).filter(i => i >= 0);
        if (filled.length === 0) { setPreviewCard(null); Alert.alert('Atenção', 'Nenhum herói em campo para receber público'); return; }

        if (filled.length === 1) {
          const hIdx = filled[0];
          const hero = stage[hIdx];
          if ((hero.aud || []).some(a => a.id === card.id)) {
            Alert.alert('Atenção', 'Este herói já possui este público');
            setPreviewCard(null);
            return;
          }
           if ((hero.aud || []).length >= 5) {
             setAudReplaceTarget({
              cardId: card.id,
              heroIdx: hIdx,
              heroName: hero.name,
              attachedAuds: hero.aud
            });
            setPreviewCard(null);
          } else {
            act('attachAudience', { heroIdx: hIdx, cardId: card.id });
            triggerAudFly(card.id, isLocal ? currentPid : myPid, hIdx);
            setPreviewCard(null);
          }
        } else {
          setAudTarget({ 
            cardId: card.id, 
            heroes: filled.map(i => ({ 
              idx: i, 
              name: stage[i].name, 
              clss: stage[i].clss, 
              f: stage[i].f, 
              c: stage[i].c, 
              i: stage[i].i, 
              t: stage[i].t,
              audCount: (stage[i].aud || []).length,
              auds: stage[i].aud || []
            })) 
          });
          setPreviewCard(null);
        }
      }
      } else if (phase === 'Sabotage' && card._type === 'Sabotage') {
        act('selectSabotage', { cardId: card.id, pid: isLocal ? currentPid : myPid });
        // Local is hotseat: do NOT auto-resolve B's sabotage — the second human picks it.
        if (!isLocal && !isMultiplayer && !gameState.p?.b?.sab) {
          const oppHand = gameState.p?.b?.hand || [];
          const sabotageCards = oppHand.filter(id => { const c = resolveCard(id); return c?._type === 'Sabotage'; });
          if (sabotageCards.length > 0) {
            const chosen = sabotageCards[Math.floor(Math.random() * sabotageCards.length)];
            dispatchAI('AI_SELECT_SABOTAGE', { cardId: chosen });
          }
        }
        setPreviewCard(null);
    }
    } catch (e) { console.error('handleCardTap error:', e); }
  };

  const handleStageSlotTap = (slotIdx) => {
    if (isPickPhase && isMyTurn) {
      // Teste auto: machine plays B, so ignore manual slot picks on B's pick.
      if (testeMode && aiAuto && currentPid === 'b') return;
      act('pickPerformer', { heroIdx: slotIdx });
    }
  };

  const canDragSabotage = (ownerPid) => {
    const isPrepPhase = isPrep(phase);
    if (!isPrepPhase) return false;
    if (isLocal) {
      if (ownerPid !== currentPid) return false;
      if (testeMode && aiAuto && ownerPid === 'b') return false;
      return true;
    }
    // Online: only the owner of the hand can drag their own sabotages
    return ownerPid === myPid;
  };

  // Mede os botões-alvo para saber quando a carta está por cima deles.
  const measureDropTargets = () => {
    const rects = {};
    const bast = bastidoresDropRef.current;
    const sab = sabotagensDropRef.current;
    if (bast && bast.measureInWindow) bast.measureInWindow((x, y, w, h) => { dropRectsRef.current = { ...dropRectsRef.current, bastidores: { x, y, w, h } }; });
    if (sab && sab.measureInWindow) sab.measureInWindow((x, y, w, h) => { dropRectsRef.current = { ...dropRectsRef.current, sabotagens: { x, y, w, h } }; });
    return rects;
  };

  const insideRect = (r, x, y) => !!r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

  const handleDragStart = (card, x, y, pid = null) => {
    dragPidRef.current = pid;
    lastHotRef.current = null;
    setDragCard(card);
    setDragXY({ x: x - 60, y: y - 84 });
    dropRectsRef.current = {};
    measureDropTargets();
  };

  const handleDragMove = (x, y) => {
    lastDragPosRef.current = { x, y };
    setDragXY({ x: x - 60, y: y - 84 });
    const rects = dropRectsRef.current;
    const owner = dragPidRef.current;
    // Só destaca se o envio realmente vai valer (prep do dono da carta).
    const canSendNow = isPrep(phase) && (owner == null || (isLocal ? owner === currentPid : owner === myPid));
    const hot = canSendNow && insideRect(rects.bastidores, x, y) ? 'bastidores'
      : canSendNow && insideRect(rects.sabotagens, x, y) ? 'sabotagens'
        : null;
    lastHotRef.current = hot;
    setDropHot(hot);
  };

  const bastidoresRefOrNull = () => bastidoresDropRef.current;
  const sabotagensRefOrNull = () => sabotagensDropRef.current;

  const sendToBastidores = (cardId) => {
    const pid = isLocal ? currentPid : myPid;
    // Qualquer partida offline (Local, Teste, Tutorial, Computador/AI) roda local.
    if (!isMultiplayer) {
      dispatchLocal('SEND_TO_BASTIDORES', { cardId, pid });
    } else {
      // Online: o servidor valida e aplica.
      sendServerAction('sendToBastidores', { cardId });
    }
  };

  const handleDragDrop = (card, x, y) => {
    setDragCard(null);
    setDropHot(null);
    if (x === -9999 || y === -9999) return; // cancelado
    // Alguns navegadores entregam o release sem coordenadas: usa a última posição.
    if (!x || !y) { x = lastDragPosRef.current.x; y = lastDragPosRef.current.y; }
    const MARGEM = 14; // tolerância do alvo
    const send = () => sendToBastidores(card.id);
    const hitIn = (node, cb) => {
      if (!node || !node.measureInWindow) { cb(false, null); return; }
      node.measureInWindow((tx, ty, tw, th) => {
        const r = { tx: Math.round(tx), ty: Math.round(ty), tw: Math.round(tw), th: Math.round(th) };
        cb(x >= tx - MARGEM && x <= tx + tw + MARGEM && y >= ty - MARGEM && y <= ty + th + MARGEM, r);
      });
    };
    // Soltar em Bastidores envia a carta; Soltar em Sabotagens também (compatibilidade).
    hitIn(bastidoresRefOrNull(), (insideBast) => {
      if (insideBast) { send(); lastHotRef.current = null; return; }
      hitIn(sabotagensRefOrNull(), (insideSab) => {
        if (insideSab) { send(); }
        // Fallback para aparelhos onde a origem das coordenadas difere:
        // se o botão estava aceso no último movimento, considera acerto.
        else if (lastHotRef.current) { send(); }
        lastHotRef.current = null;
      });
    });
  };

  const triggerAudFly = (cardId, pid, heroIdx) => {
    if (testeMode && !isLocal) return;
    const card = cardMap[cardId] || resolveCard(cardId);
    const heroNode = heroPosRef.current[`${pid}-${heroIdx}`];
    const to = { x: SW / 2, y: SH / 2 };
    if (heroNode && heroNode.measureInWindow) {
      heroNode.measureInWindow((x, y, w, h) => {
        setFlyAud({
          key: Date.now(),
          card,
          from: { x: SW / 2, y: pid === 'a' ? SH - 30 : 30 },
          to: { x: x + w / 2, y: y + h / 2 },
        });
      });
      return;
    }
    setFlyAud({ key: Date.now(), card, from: { x: SW / 2, y: pid === 'a' ? SH - 30 : 30 }, to });
  };

  const renderModal = () => {
    const pc = gameState?.pendingChoice;
    if (!pc) return null;
    return (
      <Modal visible transparent animationType="fade" onRequestClose={() => serverOnly('skipModal', {})}>
        <View style={s.modalBg}>
          <View style={s.modalBox}>
            <Text style={s.modalTitle}>{pc.title || 'Escolha'}</Text>
            {pc.body ? <Text style={s.modalBody}>{pc.body}</Text> : null}
            <ScrollView style={s.modalScroll}>
              {(pc.options || []).map((opt, i) => (
                <TouchableOpacity key={i} style={s.choiceItem} onPress={() => serverOnly('modalChoice', { choiceIdx: i })}>
                  <Text style={s.choiceText}>{opt.name || `Opção ${i + 1}`}</Text>
                  {opt.f != null && <Text style={s.choiceMods}>F:{opt.f} C:{opt.c} I:{opt.i} T:{opt.t}</Text>}
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity style={s.skipBtn} onPress={() => serverOnly('skipModal', {})}>
              <Text style={s.skipBtnText}>Pular</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  };

  const renderConfronto = () => {
    const c = gameState?.confronto;
    // Only show the Confronto modal once the phase is actually Chain (or GameOver).
    // During PickA/PickB the server may already hold a partially-built Confronto
    // (e.g. A picked, B still choosing) — showing it early would block Player B's pick.
    if (!c?.a && !c?.b) return null;
    if (phase !== 'Chain' && phase !== 'GameOver') return null;
    const d4 = c.d4Value || 0;
    const sabA = c.a?.sab ? resolveCard(c.a.sab) : null;
    const sabB = c.b?.sab ? resolveCard(c.b.sab) : null;
    const chosenAttr = diceFinished && d4 > 0 ? ATTRS[d4 - 1] : null;

    const statsFor = (perf, opp) => ATTRS.map(k => ({
      key: k,
      total: confAttrTotal(perf, k),
      oppTotal: confAttrTotal(opp, k),
      fx: getFx(perf, k),
    }));

    const buildPanel = (perf, pid, sab) => ({
      playerName: isLocal ? `ARTISTA (${pid.toUpperCase()})` : (pid === myPid ? 'VOCÊ' : 'OPONENTE'),
      hero: {
        name: perf?.name,
        clss: perf?.clss,
        image: cardMap[perf?.id]?.image || CARD_IMAGES.herois?.[perf?.id],
      },
      audiences: (perf?.aud || []).map((a, i) => ({
        id: a.id || `aud-${pid}-${i}`,
        name: a.name,
        image: a.image || CARD_IMAGES.public?.[a.id],
        mods: { f: a.f, c: a.c, i: a.i, t: a.t },
        deactivated: !!a._deactivated,
      })),
      sabotage: sab ? {
        name: sab.name,
        image: sab.image,
        description: sab.description || sab.fx,
        mods: attrsOf(sab.id),
      } : null,
      deckInfo: null,
    });

    const resultActive = diceFinished && !!c.diceResolved && !c.rerollPending;
    const totalA = chosenAttr ? confAttrTotal(c.a, chosenAttr) : 0;
    const totalB = chosenAttr ? confAttrTotal(c.b, chosenAttr) : 0;
    const resultTie = resultActive && (!!c.tie || totalA === totalB);
    const resultWinner = resultActive && !resultTie ? (totalA > totalB ? 'a' : 'b') : null;
    // O herói que cumpre o contrato sai de cena ao fechar o confronto.
    const leavingA = ((c.a?._confrontos || 0) + 1) >= (c.a?.contrato ?? 2);
    const leavingB = ((c.b?._confrontos || 0) + 1) >= (c.b?.contrato ?? 2);

    const hotseat = mode === 'Local';
    const doRoll = () => act('rollDice', {});

    const arenaProps = {
      panels: { a: buildPanel(c.a, 'a', sabA), b: buildPanel(c.b, 'b', sabB) },
      statsA: statsFor(c.a, c.b),
      statsB: statsFor(c.b, c.a),
      diceValue: d4,
      diceSpinValue: diceSpinVal,
      diceRolling: diceResolving,
      diceResolved: !!c.diceResolved,
      diceFinished,
      sabReady: true,
      rerollPending: !!c.rerollPending,
      wasRerolled: !!c._wasRerolled,
      chosenAttr,
      onReroll: handleRerollDice,
      onKeep: handleAcceptReroll,
      onContinue: handleCloseConfronto,
      showSwapA: !!c.a?._swapAudRequested && c.a?.aud?.length > 0 && c.b?.aud?.length > 0,
      showSwapB: !!c.b?._swapAudRequested && c.b?.aud?.length > 0 && c.a?.aud?.length > 0,
      showDeactivateA: !!c.a?._deactivateAudRequested && c.b?.aud?.length > 0,
      showDeactivateB: !!c.b?._deactivateAudRequested && c.a?.aud?.length > 0,
      onSwapA: () => setSwapAudModal({ myAud: [...(c.a?.aud || [])], oppAud: [...(c.b?.aud || [])], _mySel: undefined, _oppSel: undefined }),
      onSwapB: () => setSwapAudModal({ myAud: [...(c.b?.aud || [])], oppAud: [...(c.a?.aud || [])], _mySel: undefined, _oppSel: undefined }),
      onDeactivateA: () => setDeactivateAudModal({ oppAud: [...(c.b?.aud || [])], target: 'b', _sel: undefined }),
      onDeactivateB: () => setDeactivateAudModal({ oppAud: [...(c.a?.aud || [])], target: 'a', _sel: undefined }),
      resultActive,
      resultWinner,
      resultTie: !!resultTie,
      removedA: resultActive && (c.a?.aud?.length || 0) > 0,
      removedB: resultActive && (c.b?.aud?.length || 0) > 0,
      leavingA: !!leavingA,
      leavingB: !!leavingB,
      onResultDone: handleCloseConfronto,
    };

    // Hotseat: uma única arena em tamanho cheio, girada para quem precisa confirmar.
    const arenaA = <CombatArena {...arenaProps} onRoll={doRoll} />;

       return (
      <Modal
        visible
        transparent
        animationType="fade"
        onRequestClose={() => {}}
      >
        <View style={{ width: SW, height: SH }}>
          {arenaA}
        </View>
      </Modal>
    );
  };

  const renderSlot = (slot, idx, isMine, cardScale = 1, dir = 1, pid = 'a') => {
    const canPick = isMine && isPickPhase && isMyTurn;
    const slotW = Math.round(STAGE_W * cardScale);
    const slotH = Math.round(STAGE_H * cardScale);
    if (!slot) {
      return (
        <View key={idx} style={[s.slot, s.slotEmpty, { width: slotW, height: slotH }]}>
          {tutorialMode && tutStep === 3 && <BlinkBorder radius={10} />}
          <View style={s.holoLight} />
        </View>
      );
    }
    const audBonus = (slot.aud || []).reduce((acc, a) => {
      acc.f += a.f || 0;
      acc.c += a.c || 0;
      acc.i += a.i || 0;
      acc.t += a.t || 0;
      return acc;
    }, { f: 0, c: 0, i: 0, t: 0 });
    const heroPreview = {
      ...slot,
      _type: 'Hero',
      image: slot.image || CARD_IMAGES.herois?.[slot.id],
      fame: slot.f,
      charisma: slot.c,
      improv: slot.i,
      technique: slot.t,
      _fielded: true,
      _audBonuses: audBonus,
      _auds: slot.aud || [],
    };
    return (
      <AnimatedSlotCard key={idx} slotId={slot.id} dir={dir}>
        <TouchableOpacity
          ref={el => { if (el) heroPosRef.current[`${pid}-${idx}`] = el; }}
          onLayout={() => {
            const node = heroPosRef.current[`${pid}-${idx}`];
            if (node && node.measureInWindow) {
              node.measureInWindow((x, y, w, h) => { slotPosRef.current[`${pid}-${idx}`] = { x, y, w, h }; });
            }
          }}
          style={[s.slot, s.slotFilled, canPick && s.slotPickable, { minWidth: slotW, minHeight: slotH }]}
          onPress={() => canPick && handleStageSlotTap(idx)}
          delayLongPress={450}
          onLongPress={() => setPreviewCard(heroPreview)}
        >
          <View style={s.slotInner}>
            {/* Audience cards to the left */}
            {slot.aud?.length > 0 && (
              <View style={s.slotAudCol}>
                {slot.aud.map((a, i) => (
                  <TouchableOpacity
                    key={i}
                    style={s.slotAudBadge}
                    delayLongPress={450}
                    onLongPress={() => setPreviewCard({ ...a, _type: 'Public' })}
                    onPress={() => {}}
                  >
                    <Text style={s.slotAudBadgeName} numberOfLines={1}>{a.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {/* Hero card as a proper TCG card */}
            <View style={s.heroCardGlow}>
              <Card
                title={slot.name}
                type="Hero"
                attributes={{ fame: slot.f, charisma: slot.c, improv: slot.i, technique: slot.t }}
                heroClass={slot.clss}
                audBonuses={audBonus}
                compact
                scale={cardScale}
                image={slot.image || CARD_IMAGES.herois?.[slot.id]}
              />
            </View>
          </View>
          {canPick && <Text style={s.tapHint}>👆 Toque para selecionar</Text>}
        </TouchableOpacity>
      </AnimatedSlotCard>
    );
  };

  const renderTestePlayer = (p, pid) => {
    const app = p && p.app !== undefined ? p.app : 0;
    const boo = p && p.boo !== undefined ? p.boo : 0;
    return (
      <View style={tS.playerBox}>
        {tutorialMode && tutStep === 0 && pid === bottomPid && <BlinkBorder radius={14} />}
        <View style={[tS.avatarRing, isSmallScreen && tS.avatarRingMob]}>
          <Image source={require('../../assets/game/vaud_icon2.png')} style={[tS.avatarImg, isSmallScreen && tS.avatarImgMob]} />
        </View>
        <View style={tS.playerInfo}>
          <Text style={[tS.playerName, isSmallScreen && tS.playerNameMob]} numberOfLines={1}>{p?.name || 'Jogador'} ({pid})</Text>
          <View style={tS.tokenRow}>
            <Image source={require('../../assets/game/token_aplauso.png')} style={tS.tokenIcon} />
            <Text style={tS.tokenVal}>{app}</Text>
            <Image source={require('../../assets/game/token_vaia.png')} style={tS.tokenIcon} />
            <Text style={tS.tokenVal}>{boo}</Text>
          </View>
          {pid === bottomPid && (
            <Text style={tS.deckCount}>DECK: {p?.deck?.length ?? 0}</Text>
          )}
        </View>
      </View>
    );
  };
   const renderTesteZoneHand = (cards, pid, scale = CARD_SCALE) => {
    const handGap = isTablet ? SW * 0.02 : SW * 0.03;
    const heroW = STAGE_W * scale;
    const estW = cards.length * heroW + Math.max(0, cards.length - 1) * handGap + 12;
    const availW = Math.max(160, SW - (isTablet ? 118 : 108) - 16);
    const fit = Math.min(1, Math.max(0.42, availW / Math.max(1, estW)));
    const cardScale = isSmallScreen ? scale : scale * fit;
    return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={tS.zoneHandContent}>
      {[...cards].sort((a, b) => (a._type === 'Sabotage' ? -1 : 1) - (b._type === 'Sabotage' ? -1 : 1)).map((card, i) => {
        const isSab = card._type === 'Sabotage';
        const cardEl = (
          <Card
            title={card.name}
            type={card._type}
            description={card.description || card.fx}
            attributes={card._type === 'Hero' ? card : card._type === 'Public' ? { bonusF: card.bonusF, bonusC: card.bonusC, bonusI: card.bonusI, bonusT: card.bonusT } : attrsOf(card.id)}
            heroClass={card.class}
            compact
            tiny={isSab}
            scale={cardScale}
            image={card.image || (card._type === 'Hero' ? CARD_IMAGES.herois?.[card.id] : card._type === 'Public' ? CARD_IMAGES.public?.[card.id] : CARD_IMAGES.sabotages?.[card.id])}
          />
        );
        return (
          <AnimatedHandCard key={`z-${pid}-${card.id}`} index={i} cardId={card.id}>
            {isSab ? (
              <DraggableSabotageCard
                card={card}
                enabled={canDragSabotage(pid)}
                onDragStart={(c, x, y) => handleDragStart(c, x, y, pid)}
                onDragMove={handleDragMove}
                onDrop={handleDragDrop}
                onTap={(c) => handleCardTap(c, pid)}
                onLongPress={(c) => setPreviewCard(c)}
              >
                {cardEl}
              </DraggableSabotageCard>
            ) : (
              <TouchableOpacity delayLongPress={450} onLongPress={() => { holdRef.current = true; setPreviewCard(card); }} onPress={() => { if (holdRef.current) { holdRef.current = false; setPreviewCard(card); return; } handleCardTap(card, pid); }}>
                {cardEl}
              </TouchableOpacity>
            )}
          </AnimatedHandCard>
        );
      })}
      {cards.length === 0 && <Text style={s.emptyHand}>─</Text>}
    </ScrollView>
    );
  };

  // Faixa de sabotagens (rolagem lateral arrastando; toque abre, segurar dá zoom).
  const renderSabotageStrip = (cards, pid) => (
    <SabotageStrip
      cards={cards}
      pid={pid}
      onTap={(c) => handleCardTap(c, pid)}
      onLongPress={(c) => setPreviewCard(c)}
      canDrag={canDragSabotage(pid)}
      onDragStart={(c, x, y) => handleDragStart(c, x, y, pid)}
      onDragMove={handleDragMove}
      onDrop={handleDragDrop}
    />
  );

  const renderHiddenHand = (count) => (
    <View style={tS.hiddenHandRow}>
      {Array.from({ length: Math.min(count, 7) }).map((_, i) => (
        <View key={`hidden-${i}`} style={tS.hiddenCard}></View>
      ))}
      {count === 0 && <Text style={s.emptyHand}>─</Text>}
    </View>
  );

  const renderTesteBoard = () => {
    const showOppHand = topP?.hand?.length > 0;
    if (isSmallScreen) {
      return (
        <View style={tS.boardRow}>
          {/* Left rail: player cards (photo, name, tokens) — same as desktop */}
          <View style={tS.mobLeftRail}>
            {renderTestePlayer(topP, topPid)}
            {renderTestePlayer(bottomP, bottomPid)}
          </View>
          <View style={tS.boardCol}>
          {/* Sabotagens do B no campo dele (topo) */}
          {(isLocal || showOppHand) && oppSabotages.length > 0 && renderSabotageStrip(oppSabotages, topPid)}
          {/* Opponent: compact hand + stage */}
          <View style={tS.mobOppZone}>
            {showOppHand && (
              <View style={tS.zoneHandBoxCompact}>
                {isMultiplayer ? renderHiddenHand(topP?.hand?.length || 0) : renderTesteZoneHand(oppHand, topPid)}
              </View>
            )}
            <View style={tS.stageRow}>
              {(topP?.stage || [null, null]).map((slot, i) => renderSlot(slot, i, false, MOBILE_STAGE_SCALE, -1, topPid))}
            </View>
          </View>
          {/* Center bar - ALWAYS visible */}
          <View style={tS.centerBar}>
            {tutorialMode && tutStep === 0 && <BlinkBorder />}
            <View style={[tS.turnBar, tS.turnBarMob, mode === 'Local' && isTurnB && s.flip180]}>
              <View style={[tS.turnCenter, tS.turnCenterCol]}>
                <View style={tS.phaseRow}>
                  <PhaseCoin phase={phase} />
                  <Text style={[tS.turnText, tS.turnTextSmall]} numberOfLines={1}>{PHASE_LABELS_SMALL[phase] || phase}</Text>
                </View>
                <View style={[tS.turnDivider, tS.turnDividerCol]} />
                <Text style={[tS.turnText, tS.turnTextSmall]}>TURNO {gameState?.currentCycle || 1}</Text>
                {!isLocal && <Text style={{ color: '#f39c12', fontSize: 9, marginTop: 1 }}>Você: Jogador {myPid === 'a' ? 'A' : 'B'}</Text>}
              </View>
              <View style={tS.turnBtns}>
                <TouchableOpacity style={s.bHudBtn} onPress={() => act('pass', {})}>
                  <Image source={require('../../assets/game/icon_pass.png')} style={s.bHudIcon} />
                  <Text style={s.bHudLabel}>Passar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.bHudBtn, dropHot === 'sabotagens' && s.bHudBtnHot]}>
                <View ref={sabotagensDropRef} collapsable={false} pointerEvents="none" style={s.dropProbe} />
                  <Text style={s.bHudLabel}>Sabotagens</Text>
                  <Text style={s.bHudVal}>{gameState.sabotageDeckSize !== undefined ? gameState.sabotageDeckSize : (gameState.sharedSabotageDeck?.length || 0)}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.bHudBtn, dropHot === 'bastidores' && s.bHudBtnHot]} onPress={() => setDiscardModal(true)}>
                <View ref={bastidoresDropRef} collapsable={false} pointerEvents="none" style={s.dropProbe} />
                  <Image source={require('../../assets/game/icon_bastidores.png')} style={s.bHudIcon} />
                  <Text style={s.bHudLabel}>Bastidores</Text>
                </TouchableOpacity>
              </View>
            </View>
            <View style={s.actions}>
              {isPickPhase && !isMyTurn && (
                <Text style={s.hintText}>⏳ Aguardando o oponente escolher...</Text>
              )}
            </View>
          </View>
          {/* My zone: stage + hand */}
          <View style={tS.mobMyZone}>
            <View style={[tS.stageRow, { marginTop: -10 }]}>
              {(bottomP?.stage || [null, null]).map((slot, i) => renderSlot(slot, i, true, MOBILE_STAGE_SCALE, 1, bottomPid))}
            </View>
            {/* Sabotagens entre o herói e a mão */}
            {mySabotages.length > 0 && renderSabotageStrip(mySabotages, bottomPid)}
            {tutorialMode && tutStep === 5 && <TutDragDemo />}
            <View style={[tS.zoneHandBoxCompact, { marginTop: 16 }]}>
               {renderTesteZoneHand(myHeroesPublic, bottomPid, 0.85)}
            </View>
          </View>
          </View>
        </View>
      );
    }
    return (
    <View style={tS.boardRow}>
      {/* Left vertical rail: B top, A bottom */}
      <View style={tS.leftRail}>
        {/* Grupo do B no topo do rail */}
        <View style={tS.railGroup}>
          {(isLocal || showOppHand) && oppSabotages.length > 0 && renderSabotageStrip(oppSabotages, topPid)}
          {renderTestePlayer(topP, topPid)}
        </View>
        {/* Grupo do A no fundo do rail */}
        <View style={tS.railGroup}>
          {mySabotages.length > 0 && renderSabotageStrip(mySabotages, bottomPid)}
          {renderTestePlayer(bottomP, bottomPid)}
        </View>
      </View>

      {/* Game board in the middle */}
      <View style={tS.gameArea}>
        {/* Upper zone: opponent hand + opponent stage */}
        <View style={tS.upperZone}>
          {showOppHand && (
            <>
              <View style={tS.zoneHandBoxCompact}>
                {isMultiplayer ? renderHiddenHand(topP?.hand?.length || 0) : renderTesteZoneHand(oppHand.filter(c => c._type !== 'Sabotage'), topPid, !isSmallScreen ? HAND_SCALE_DESKTOP : CARD_SCALE)}
              </View>
            </>
          )}
          {/* B heroes on field */}
          <View style={tS.stageRow}>
            {(topP?.stage || [null, null]).map((slot, i) => renderSlot(slot, i, isLocal ? currentPid === 'b' : false, STAGE_SCALE * 1.1 * STAGE_CARD_BOOST, -1, topPid))}
          </View>
        </View>

        {/* Center: Turn / Phase bar + actions */}
        <View style={tS.centerBar}>
          {tutorialMode && tutStep === 0 && <BlinkBorder />}
          <View style={[tS.turnBar, mode === 'Local' && isTurnB && s.flip180]}>
           <View style={[tS.turnCenter, isSmallScreen && tS.turnCenterCol]}>
             <View style={tS.phaseRow}>
               <PhaseCoin phase={phase} />
               <Text style={[tS.turnText, isSmallScreen && tS.turnTextSmall]}>{isSmallScreen ? (PHASE_LABELS_SMALL[phase] || phase) : (PHASE_LABELS[phase] || phase)}</Text>
             </View>
               <View style={[tS.turnDivider, isSmallScreen && tS.turnDividerCol]} />
               <Text style={[tS.turnText, isSmallScreen && tS.turnTextSmall]}>TURNO {gameState?.currentCycle || 1}</Text>
               {!isLocal && <Text style={{ color: '#f39c12', fontSize: 10, marginTop: 2 }}>Você: Jogador {myPid === 'a' ? 'A' : 'B'}</Text>}
             </View>
            <View style={tS.turnBtns}>
              <TouchableOpacity style={s.bHudBtn} onPress={() => act('pass', {})}>
                <Image source={require('../../assets/game/icon_pass.png')} style={s.bHudIcon} />
                <Text style={s.bHudLabel}>Passar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.bHudBtn, dropHot === 'sabotagens' && s.bHudBtnHot]}>
                <View ref={sabotagensDropRef} collapsable={false} pointerEvents="none" style={s.dropProbe} />
                <Text style={s.bHudLabel}>Sabotagens</Text>
                <Text style={s.bHudVal}>{gameState.sabotageDeckSize !== undefined ? gameState.sabotageDeckSize : (gameState.sharedSabotageDeck?.length || 0)}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.bHudBtn, dropHot === 'bastidores' && s.bHudBtnHot]} onPress={() => setDiscardModal(true)}>
                <View ref={bastidoresDropRef} collapsable={false} pointerEvents="none" style={s.dropProbe} />
                <Image source={require('../../assets/game/icon_bastidores.png')} style={s.bHudIcon} />
                <Text style={s.bHudLabel}>Bastidores</Text>
              </TouchableOpacity>
              {testeMode && (
                <TouchableOpacity style={[s.bHudBtn, aiAuto && { borderColor: '#4ade80', borderWidth: 1 }]} onPress={() => setAiAuto(a => !a)}>
                  <Text style={[s.bHudLabel, { color: aiAuto ? '#4ade80' : '#aaa' }]}>{aiAuto ? 'AUTO ON' : 'AUTO OFF'}</Text>
                </TouchableOpacity>
                )}
            </View>
          </View>
          {/* Action buttons: sabotage skip & pick-none */}
          <View style={s.actions}>
          {isPickPhase && !isMyTurn && (
            <Text style={s.hintText}>⏳ Aguardando o oponente escolher...</Text>
          )}
          {isPickPhase && !isLocal && !isMyTurn && myPid && (
            <Text style={[s.hintText, { fontSize: 10, marginTop: 2 }]}>
              {phase === 'PickB' ? '(Jogador B escolhe agora)' : '(Jogador A escolhe agora)'}
            </Text>
          )}
        </View>
      </View>

        {/* Lower zone: player stage + player hand */}
        <View style={tS.lowerZone}>
          {/* A heroes on field */}
          <View style={tS.stageRow}>
            {(bottomP?.stage || [null, null]).map((slot, i) => renderSlot(slot, i, isLocal ? currentPid === 'a' : true, STAGE_SCALE * 1.1 * STAGE_CARD_BOOST, 1, bottomPid))}
          </View>

          {tutorialMode && tutStep === 5 && <TutDragDemo />}

          {/* A hand (bottom) */}
          <View style={tS.zoneHandBoxCompact}>
            {renderTesteZoneHand(myHeroesPublic, bottomPid, !isSmallScreen ? USER_HAND_SCALE_DESKTOP : CARD_SCALE)}
          </View>
        </View>
      </View>
    </View>
  );
};

  const renderRegularBoard = () => {
    const handGap = SW * 0.03;
    const handAvail = Math.max(140, SW - 64);
    const estA = mySabotages.length * CARD_W + myHeroesPublic.length * STAGE_W + Math.max(0, mySabotages.length + myHeroesPublic.length - 1) * handGap;
    const handScaleA = Math.min(1, Math.max(0.42, handAvail / Math.max(1, estA)));
    const estB = oppSabotages.length * CARD_W + oppHeroesPublic.length * STAGE_W + Math.max(0, oppSabotages.length + oppHeroesPublic.length - 1) * handGap;
    const handScaleB = Math.min(1, Math.max(0.42, handAvail / Math.max(1, estB)));
    return (
      <>
      {/* Opponent zone (B) — espelhado no modo (estilo xadrez) */}
      <View style={[s.zoneB, isLocal ? { transform: [{ rotate: '180deg' }], flex: 2 } : (isMultiplayer ? {} : (!showOppHand && s.zoneBHidden))]}>
        <View style={s.playerHeadRow}>
        <View style={[s.phead, isSmallScreen && s.pheadMob]}>
          <Text style={[s.pheadName, isSmallScreen && s.pheadNameMob]} numberOfLines={isSmallScreen ? 2 : 1}>{topTurnLabel ? 'TURNO DE ' : ''}{topP?.name || 'Inimigo'} ({topPid})</Text>
          <View style={s.tokenRow}>
            <Image source={require('../../assets/game/token_aplauso.png')} style={[s.tokenIcon, isSmallScreen && s.tokenIconMob]} />
            <Text style={[s.tokenVal, isSmallScreen && s.tokenValMob]}>{topP?.app || 0}</Text>
            <Image source={require('../../assets/game/token_vaia.png')} style={[s.tokenIcon, isSmallScreen && s.tokenIconMob]} />
            <Text style={[s.tokenVal, isSmallScreen && s.tokenValMob]}>{topP?.boo || 0}</Text>
          </View>
          {!isMultiplayer && (
            <TouchableOpacity style={s.oppToggle} onPress={() => setShowOppHand(!showOppHand)}>
              <Text style={s.oppToggleText}>{showOppHand ? '▲' : '▼'} {topP?.hand?.length || 0}</Text>
            </TouchableOpacity>
          )}
        </View>
        {/* Sabotagens do B ao lado da info dele (mesmo padrão do A).
            Só quando a mão dele deve estar visível (hotseat ou mão aberta). */}
        {isSmallScreen && (isLocal || showOppHand) && oppSabotages.length > 0 && (
          <View style={s.mobSabStrip}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.mobSabContent}>
              {oppSabotages.map((card, i) => (
                <TouchableOpacity key={`os-${card.id || i}`} delayLongPress={400} onLongPress={() => setPreviewCard(card)} onPress={() => handleCardTap(card, 'b')}>
                  <Card title={card.name} type="Sabotage" description={card.description || card.fx} compact tiny scale={Math.max(0.45, handScaleB * 0.75)} image={card.image || CARD_IMAGES.sabotages?.[card.id]} attributes={attrsOf(card.id)} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
        </View>
        {isMultiplayer && topP?.hand?.length > 0 && (
          <View style={s.handArea}>
            {renderHiddenHand(topP?.hand?.length || 0)}
          </View>
        )}
        {(isLocal || showOppHand) && (
          <View style={s.handArea}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.handContent} style={{ flex: 1 }}>
              {!isSmallScreen && oppSabotages.map((card, i) => (
                <TouchableOpacity key={`ev-${i}`} onPress={() => handleCardTap(card, 'b')}>
                  <Card title={card.name} type="Sabotage" description={card.description || card.fx} compact tiny scale={handScaleB} image={card.image || CARD_IMAGES.sabotages?.[card.id]} attributes={attrsOf(card.id)} />
                </TouchableOpacity>
              ))}
              {oppHeroesPublic.map((card, i) => (
                <TouchableOpacity key={i} onPress={() => handleCardTap(card, 'b')}>
                  <Card
                    title={card.name} type={card._type}
                    description={card.description || card.fx}
                    attributes={card._type === 'Hero' ? card : { bonusF: card.bonusF || 0, bonusC: card.bonusC || 0, bonusI: card.bonusI || 0, bonusT: card.bonusT || 0 }}
                    heroClass={card.class} compact scale={handScaleB}
                    image={card.image || (card._type === 'Hero' ? CARD_IMAGES.herois?.[card.id] : CARD_IMAGES.public?.[card.id])}
                  />
                </TouchableOpacity>
              ))}
              {topP?.hand?.length === 0 && <Text style={s.emptyHand}>─</Text>}
            </ScrollView>
          </View>
        )}
      </View>

      {/* Battlefield */}
      <View style={s.battlefield}>
        {/* Opponent stage (espelhado no Local) */}
        <View style={[s.bStageArea, isLocal && { transform: [{ rotate: '180deg' }] }]}>
          <View style={s.stageRow}>
            {(topP?.stage || [null, null]).map((s, i) => renderSlot(s, i, isLocal ? currentPid === 'b' : false, REG_STAGE_SCALE, -1, 'b'))}
          </View>
        </View>
        {/* VS + HUD */}
        <View style={[s.bMidArea, mode === 'Local' && isTurnB && s.flip180]}>
          <View style={s.bArena}>
            <PhaseCoin phase={phase} />
            <View style={s.bPhaseBox}>
              <Text style={s.bPhase}>{PHASE_LABELS[phase] || phase}</Text>
            </View>
          </View>
          <View style={s.bHud}>
            <TouchableOpacity style={s.bHudBtn} onPress={() => act('pass', {})}>
              <Image source={require('../../assets/game/icon_pass.png')} style={s.bHudIcon} />
              <Text style={s.bHudLabel}>Passar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.bHudBtn, dropHot === 'sabotagens' && s.bHudBtnHot]}>
                <View ref={sabotagensDropRef} collapsable={false} pointerEvents="none" style={s.dropProbe} />
              <Text style={s.bHudLabel}>Sabotagens</Text>
              <Text style={s.bHudVal}>{gameState.sabotageDeckSize !== undefined ? gameState.sabotageDeckSize : (gameState.sharedSabotageDeck?.length || 0)}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.bHudBtn, dropHot === 'bastidores' && s.bHudBtnHot]} onPress={() => setDiscardModal(true)}>
                <View ref={bastidoresDropRef} collapsable={false} pointerEvents="none" style={s.dropProbe} />
              <Image source={require('../../assets/game/icon_bastidores.png')} style={s.bHudIcon} />
              <Text style={s.bHudLabel}>{ (bottomP?.discard?.length || 0) + (topP?.discard?.length || 0) }</Text>
            </TouchableOpacity>
          </View>
        </View>
        {/* Player stage */}
        <View style={s.bStageArea}>
          <View style={s.stageRow}>
            {(bottomP?.stage || [null, null]).map((s, i) => renderSlot(s, i, isLocal ? currentPid === 'a' : true, REG_STAGE_SCALE, 1, 'a'))}
          </View>
        </View>
      </View>

      {/* Turn bar */}
      <View style={s.actions}>
        {isPickPhase && !isMyTurn && (
          <Text style={s.hintText}>⏳ Aguardando o oponente escolher o herói...</Text>
        )}
        {isPickPhase && !isLocal && !isMyTurn && myPid && (
          <Text style={[s.hintText, { fontSize: 10, marginTop: 2 }]}>
            {phase === 'PickB' ? '(Jogador B escolhe agora)' : '(Jogador A escolhe agora)'}
          </Text>
        )}
      </View>

      {/* Player zone (A) */}
      <View style={s.zonePlayer}>
        <View style={s.playerHeadRow}>
          <View style={[s.phead, isSmallScreen && s.pheadMob]}>
            <Text style={[s.pheadName, isSmallScreen && s.pheadNameMob]} numberOfLines={isSmallScreen ? 2 : 1}>{bottomTurnLabel ? 'TURNO DE ' : ''}{bottomP?.name || 'Você'} ({bottomPid})</Text>
            <View style={s.tokenRow}>
              <Image source={require('../../assets/game/token_aplauso.png')} style={[s.tokenIcon, isSmallScreen && s.tokenIconMob]} />
              <Text style={[s.tokenVal, isSmallScreen && s.tokenValMob]}>{bottomP?.app || 0}</Text>
              <Image source={require('../../assets/game/token_vaia.png')} style={[s.tokenIcon, isSmallScreen && s.tokenIconMob]} />
              <Text style={[s.tokenVal, isSmallScreen && s.tokenValMob]}>{bottomP?.boo || 0}</Text>
            </View>
            <Text style={[s.deckCount, isSmallScreen && s.counterMob]}>DECK: {bottomP?.deck?.length ?? 0}</Text>
            <Text style={[s.handCount, isSmallScreen && s.counterMob]}>📥 {myHand.length}</Text>
          </View>
          {/* Sabotagens ao lado da info do artista (entre o palco e a mão) */}
          {isSmallScreen && mySabotages.length > 0 && (
            <View style={s.mobSabStrip}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.mobSabContent}>
                {mySabotages.map((card, i) => (
                   <TouchableOpacity
                    key={`ms-${card.id || 'card'}-${i}`}
                    delayLongPress={400}
                    onLongPress={() => setPreviewCard(card)}
                    onPress={() => handleCardTap(card, 'a')}
                  >
                    <Card title={card.name} type="Sabotage" description={card.description || card.fx} compact tiny scale={Math.max(0.45, handScaleA * 0.75)} image={card.image || CARD_IMAGES.sabotages?.[card.id]} attributes={attrsOf(card.id)} />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </View>
        {/* Mão: sabotagens à esquerda, heróis/público à direita */}
        <View style={s.handArea}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.handContent} style={{ flex: 1 }}>
              {!isSmallScreen && mySabotages.map((card, i) => (
                <AnimatedHandCard key={`ev-${card.id || i}`} index={i} cardId={card.id}>
                  <DraggableSabotageCard
                    card={card}
                    enabled={canDragSabotage(bottomPid)}
                    onDragStart={(c, x, y) => handleDragStart(c, x, y, bottomPid)}
                    onDragMove={handleDragMove}
                    onDrop={handleDragDrop}
                    onTap={(c) => handleCardTap(c, bottomPid)}
                    onLongPress={(c) => setPreviewCard(c)}
                  >
                  <Card title={card.name} type="Sabotage" description={card.description || card.fx} compact tiny scale={handScaleA} image={card.image || CARD_IMAGES.sabotages?.[card.id]} attributes={attrsOf(card.id)} />
                  </DraggableSabotageCard>
                </AnimatedHandCard>
              ))}
              {myHeroesPublic.map((card, i) => (
                <AnimatedHandCard key={`hp-${card.id || i}`} index={(!isSmallScreen ? mySabotages.length : 0) + i} cardId={card.id}>
                  <DraggableSabotageCard
                    card={card}
                    enabled={canDragSabotage(bottomPid)}
                    onDragStart={(c, x, y) => handleDragStart(c, x, y, bottomPid)}
                    onDragMove={handleDragMove}
                    onDrop={handleDragDrop}
                    onTap={(c) => handleCardTap(c, bottomPid)}
                    onLongPress={(c) => setPreviewCard(c)}
                  >
                    <Card
                      title={card.name} type={card._type}
                      description={card.description || card.fx}
                      attributes={card._type === 'Hero' ? card : { bonusF: card.bonusF || 0, bonusC: card.bonusC || 0, bonusI: card.bonusI || 0, bonusT: card.bonusT || 0 }}
                      heroClass={card.class} compact scale={handScaleA}
                      image={card.image || (card._type === 'Hero' ? CARD_IMAGES.herois?.[card.id] : CARD_IMAGES.public?.[card.id])}
                    />
                  </DraggableSabotageCard>
                </AnimatedHandCard>
              ))}
            {myHand.length === 0 && <Text style={s.emptyHand}>─</Text>}
          </ScrollView>
        </View>
      </View>
      </>
  );
  };

  if (!gameState) {
    return (
      <View style={[s.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Image source={require('../../assets/game/vaud_icon2.png')} style={{ width: 80, height: 80, marginBottom: 16, opacity: 0.5 }} />
        <Text style={{ color: COLORS.secondary, fontSize: 16, fontWeight: 'bold', letterSpacing: 2 }}>VAUDEVILLA TCG</Text>
        <Text style={{ color: '#888', fontSize: 12, marginTop: 8 }}>Conectando ao teatro...</Text>
      </View>
    );
  }

  return (
    <View style={[s.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <Image source={require('../../assets/game/bg2.png')} style={s.bgImage} />
      <View style={s.bgOverlay} />

      {isSmallScreen ? renderRegularBoard() : renderTesteBoard()}
      {flyAud && (
        <FlyingAudCard
          key={flyAud.key}
          card={flyAud.card}
          from={flyAud.from}
          to={flyAud.to}
          onDone={() => setFlyAud(null)}
        />
      )}

      {dragCard && (
        <View pointerEvents="none" style={{ position: 'absolute', left: dragXY.x, top: dragXY.y, zIndex: 9999 }}>
          <Card
            title={dragCard.name}
            type={dragCard._type}
            description={dragCard.description || dragCard.fx}
            attributes={attrsOf(dragCard.id)}
            compact
            tiny
            scale={0.7}
            image={dragCard.image || CARD_IMAGES.sabotages?.[dragCard.id]}
          />
        </View>
      )}

      {destroyAnim && destroyPos && (
        <View pointerEvents="none" style={{ position: 'absolute', left: destroyPos.x - 70, top: destroyPos.y - 95, zIndex: 9998 }}>
          <DestroyCard
            key={destroyAnim.key}
            card={destroyAnim.card}
            dir={destroyAnim.dir}
            onDone={() => { setDestroyAnim(null); setDestroyPos(null); }}
          />
        </View>
      )}

      {/* Card preview modal */}
      {previewCard && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setPreviewCard(null)}>
          <TouchableOpacity style={s.modalBg} activeOpacity={1} onPress={() => setPreviewCard(null)}>
            <View style={[s.previewBox, mode === 'Local' && isTurnB && s.flip180]}>
              <View style={s.previewHeader}>
                <Text style={s.previewTitle}>{previewCard.name}</Text>
                <Text style={s.previewType}>
                  {previewCard._type === 'Hero' ? '🦸' : previewCard._type === 'Public' ? '🎟️' : '🎭'} {previewCard._type}
                </Text>
              </View>
{(() => {
                const img = previewCard.image || (previewCard._type === 'Public' && CARD_IMAGES.public?.[previewCard.id]);
                return img ? <Image source={img} style={s.previewImage} resizeMode="contain" /> : null;
              })()}
              {previewCard._type === 'Hero' && (
                <View>
                  <View style={s.previewHeroStats}>
                    {ATTRS.map(a => {
                      const base = previewCard[a === 'f' ? 'fame' : a === 'c' ? 'charisma' : a === 'i' ? 'improv' : 'technique'] || 0;
                      const bonus = (previewCard._audBonuses && previewCard._audBonuses[a]) || 0;
                      const total = base + bonus;
                      const label = a === 'f' ? 'Fama' : a === 'c' ? 'Carisma' : a === 'i' ? 'Improviso' : 'Técnica';
                      return (
                        <View key={a} style={s.previewStat}>
                          <View style={{ alignItems: 'center' }}>
                            <Image source={ATTR_IMAGES[a]} style={{ width: 20, height: 20, resizeMode: 'contain', marginBottom: 2 }} />
                            <Text style={{ color: COLORS.secondary, fontSize: 9 }}>{label}</Text>
                          </View>
                          <Text style={{ color: '#fff', fontSize: 16, fontWeight: 'bold' }}>{previewCard._fielded ? Math.max(0, total) : base}</Text>
                        </View>
                      );
                    })}
                  </View>
                  {previewCard._fielded && previewCard._auds?.length > 0 && (
                    <Text style={s.previewDesc}>Públicos equipados: {previewCard._auds.map(a => a.name).join(', ')}</Text>
                  )}
                </View>
              )}
              {previewCard._type === 'Public' && (
                <View style={s.previewBonuses}>
                  {ATTRS.map(a => {
                    const plain = a === 'f' ? previewCard.f : a === 'c' ? previewCard.c : a === 'i' ? previewCard.i : previewCard.t;
                    const v = previewCard[`bonus${a.toUpperCase()}`] || plain || 0;
                    return v !== 0 ? (
                      <View key={a} style={s.previewStat}>
                        <Image source={ATTR_IMAGES[a]} style={{ width: 18, height: 18, resizeMode: 'contain' }} />
                        <Text style={[s.previewBonusVal, { color: v > 0 ? '#4ade80' : '#f44' }]}>{v > 0 ? '+' : ''}{v}</Text>
                      </View>
                    ) : null;
                  })}
                </View>
              )}
              {previewCard._type === 'Sabotage' && (() => {
                const stats = getStatDelta(previewCard.id);
                const hasStats = stats && (stats.f !== 0 || stats.c !== 0 || stats.i !== 0 || stats.t !== 0);
                return hasStats ? (
                  <View style={s.previewBonuses}>
                    {ATTRS.map(a => {
                      const v = stats[a] || 0;
                      return v !== 0 ? (
                        <View key={a} style={s.previewStat}>
                          <Image source={ATTR_IMAGES[a]} style={{ width: 18, height: 18, resizeMode: 'contain' }} />
                          <Text style={[s.previewBonusVal, { color: v > 0 ? '#4ade80' : '#f44' }]}>{v > 0 ? '+' : ''}{v}</Text>
                        </View>
                      ) : null;
                    })}
                  </View>
                ) : null;
              })()}
              {previewCard._type === 'Sabotage' && previewCard.description && (
                <Text style={s.previewDesc}>{previewCard.description}</Text>
              )}
              {previewCard.fx && <Text style={s.previewFx}>fx: {previewCard.fx}</Text>}
              <TouchableOpacity style={s.previewClose} onPress={() => setPreviewCard(null)}>
                <Text style={s.previewCloseText}>Fechar</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>
      )}

      {/* Discard modal */}
      <Modal visible={discardModal} transparent animationType="fade" onRequestClose={() => setDiscardModal(false)}>
        <View style={s.modalBg}>
          <View style={s.modalBox}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
              <Image source={require('../../assets/game/icon_bastidores.png')} style={{ width: 24, height: 24 }} />
              <Text style={s.modalTitle}>Bastidores</Text>
            </View>
            <Text style={s.modalBody}>Cartas descartadas nos bastidores</Text>
            <ScrollView style={s.modalScroll}>
              {[...(bottomP?.discard || []), ...(topP?.discard || [])].length === 0 ? (
                <Text style={{ color: '#555', textAlign: 'center', fontStyle: 'italic', marginTop: 20 }}>Nenhuma carta nos bastidores</Text>
              ) : (
                <>
                  {bottomP?.discard?.length > 0 && (
                    <>
                      <Text style={{ color: COLORS.secondary, fontWeight: 'bold', marginBottom: 6 }}>{bottomPid === 'a' ? 'Você' : bottomP?.name || 'Jogador A'} ({bottomP.discard.length})</Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                        {bottomP.discard.map((item, i) => {
                          const c = resolveCard(item);
                          return (
                            <View key={i} style={{ transform: [{ scale: 0.85 }] }}>
                              <Card
                                title={c.name}
                                type={c._type}
                                description={c.description || c.fx}
                                attributes={c._type === 'Hero' ? { fame: c.fame, charisma: c.charisma, improv: c.improv, technique: c.technique }
                                  : c._type === 'Public' ? { bonusF: c.bonusF, bonusC: c.bonusC, bonusI: c.bonusI, bonusT: c.bonusT }
                                  : null}
                                heroClass={c.class}
                                compact
                              />
                            </View>
                          );
                        })}
                      </View>
                    </>
                  )}
                  {topP?.discard?.length > 0 && (
                    <>
                      <View style={{ height: 1, backgroundColor: '#3a2a3a', marginVertical: 8 }} />
                      <Text style={{ color: COLORS.secondary, fontWeight: 'bold', marginBottom: 6 }}>{topP?.name || 'Inimigo'} ({topP.discard.length})</Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {topP.discard.map((item, i) => {
                          const c = resolveCard(item);
                          return (
                            <View key={i} style={{ transform: [{ scale: 0.85 }] }}>
                              <Card
                                title={c.name}
                                type={c._type}
                                description={c.description || c.fx}
                                attributes={c._type === 'Hero' ? { fame: c.fame, charisma: c.charisma, improv: c.improv, technique: c.technique }
                                  : c._type === 'Public' ? { bonusF: c.bonusF, bonusC: c.bonusC, bonusI: c.bonusI, bonusT: c.bonusT }
                                  : null}
                                heroClass={c.class}
                                compact
                              />
                            </View>
                          );
                        })}
                      </View>
                    </>
                  )}
                </>
              )}
            </ScrollView>
            <TouchableOpacity style={s.closeBtn} onPress={() => setDiscardModal(false)}>
              <Text style={s.closeBtnText}>Fechar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {renderModal()}
      {renderConfronto()}

      {/* Escolher herói alvo para público */}
      {audTarget && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setAudTarget(null)}>
          <View style={s.modalBg}>
            <View style={[s.modalBox, { width: '82%', maxWidth: 380 }]}>
              <Text style={s.modalTitle}>Equipar público em qual herói?</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginVertical: 10 }}>
                {audTarget.heroes.map(h => (
                  <TouchableOpacity key={h.idx} onPress={() => {
                    if (h.auds.some(a => a.id === audTarget.cardId)) {
                      Alert.alert('Atenção', 'Este herói já possui este público');
                      setAudTarget(null);
                      return;
                    }
                    if (h.audCount >= 5) {
                      setAudTarget(null);
                      setAudReplaceTarget({
                        cardId: audTarget.cardId,
                        heroIdx: h.idx,
                        heroName: h.name,
                        attachedAuds: h.auds
                      });
                    } else {
                      act('attachAudience', { heroIdx: h.idx, cardId: audTarget.cardId });
                      triggerAudFly(audTarget.cardId, isLocal ? currentPid : myPid, h.idx);
                      setAudTarget(null);
                    }
                  }}>
                    <Card
                      title={h.name}
                      type="Hero"
                      attributes={{ fame: h.f, charisma: h.c, improv: h.i, technique: h.t }}
                      heroClass={h.clss}
                      compact
                    />
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity style={s.skipBtn} onPress={() => setAudTarget(null)}>
                <Text style={s.skipBtnText}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* Substituir herói quando o palco estiver cheio */}
      {replaceTarget && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setReplaceTarget(null)}>
          <View style={s.modalBg}>
            <View style={[s.modalBox, { width: '82%', maxWidth: 380 }]}>
              <Text style={s.modalTitle}>Substituir qual herói?</Text>
              <Text style={s.modalBody}>O palco está cheio (2 heróis).</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginVertical: 10 }}>
                {replaceTarget.heroes.map(h => (
                  <TouchableOpacity key={h.idx} onPress={() => {
                    act('playHero', { stageIdx: h.idx, cardId: replaceTarget.cardId });
                    setReplaceTarget(null);
                  }}>
                    <Card
                      title={h.name}
                      type="Hero"
                      attributes={{ fame: h.f, charisma: h.c, improv: h.i, technique: h.t }}
                      heroClass={h.clss}
                      compact
                    />
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity style={s.skipBtn} onPress={() => setReplaceTarget(null)}>
                <Text style={s.skipBtnText}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* Substituir público quando herói tiver 5 públicos */}
      {audReplaceTarget && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setAudReplaceTarget(null)}>
          <View style={s.modalBg}>
            <View style={[s.modalBox, { width: '82%', maxWidth: 380 }]}>
              <Text style={s.modalTitle}>{audReplaceTarget.heroName} já tem 5 públicos!</Text>
              <Text style={s.modalBody}>Toque no público que deseja substituir:</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginVertical: 10 }}>
                {audReplaceTarget.attachedAuds.map((aud, aIdx) => (
                  <TouchableOpacity key={aIdx} onPress={() => {
                    act('attachAudience', { heroIdx: audReplaceTarget.heroIdx, cardId: audReplaceTarget.cardId, replaceAudIdx: aIdx });
                    triggerAudFly(audReplaceTarget.cardId, isLocal ? currentPid : myPid, audReplaceTarget.heroIdx);
                    setAudReplaceTarget(null);
                  }}>
                    <Card
                      title={aud.name}
                      type="Public"
                      attributes={{ bonusF: aud.f || aud.bonusF || 0, bonusC: aud.c || aud.bonusC || 0, bonusI: aud.i || aud.bonusI || 0, bonusT: aud.t || aud.bonusT || 0 }}
                      compact
                    />
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity style={s.skipBtn} onPress={() => setAudReplaceTarget(null)}>
                <Text style={s.skipBtnText}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* Aguardando 3s após escolher sabotagem */}
      {sabotageWaiting && (
        <Modal visible transparent animationType="fade" onRequestClose={() => {}}>
          <View style={s.modalBg}>
            <View style={s.modalBox}>
              <ActivityIndicator size="large" color={COLORS.secondary} style={{ marginBottom: 16 }} />
              <Text style={s.modalTitle}>Preparando Combate...</Text>
              <Text style={s.modalBody}>Sabotagem escolhida! O confronto se iniciará em 3 segundos...</Text>
            </View>
          </View>
        </Modal>
        )}

        {/* Desativar Público Modal */}
        {deactivateAudModal && (
          <Modal visible transparent animationType="fade" onRequestClose={() => setDeactivateAudModal(null)}>
            <View style={s.modalBg}>
              <View style={[s.modalBox, { width: '88%', maxWidth: 380 }]}>
                <Text style={s.modalTitle}>🗑 Grande Ilusão</Text>
                 <Text style={{ color: '#aaa', fontSize: 10, marginBottom: 8 }}>Escolha um público adversário para desativar neste confronto</Text>
                {deactivateAudModal.oppAud.map((a, i) => (
                   <TouchableOpacity key={i} style={s.choiceItem} onPress={() => {
                       setGameState(prev => {
                         try {
                           if (!prev?.confronto) return prev;
                           const next = JSON.parse(JSON.stringify(prev));
                           const targetPerf = deactivateAudModal.target === 'a' ? next.confronto.a : next.confronto.b;
                           if (targetPerf?.aud?.[i]) {
                             targetPerf.aud[i]._deactivated = true;
                           }
                           const requesterPerf = deactivateAudModal.target === 'a' ? next.confronto.b : next.confronto.a;
                           if (requesterPerf) {
                             requesterPerf._deactivateAudRequested = false;
                             requesterPerf._deactivateAudFrom = null;
                           }
                           recalcAudStats(targetPerf);
                           return next;
                         } catch (e) { console.error('deactivateAud error:', e); return prev; }
                       });
                     setDeactivateAudModal(null);
                   }}>
                    <Text style={s.choiceText}>{a.name ?? a.id}  (F:{a.f||0} C:{a.c||0} I:{a.i||0} T:{a.t||0})</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity style={[s.skipBtn, { marginTop: 8 }]} onPress={() => setDeactivateAudModal(null)}>
                  <Text style={s.skipBtnText}>Cancelar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        )}

        {/* Swap Audiences Modal */}
        {swapAudModal && (
          <Modal visible transparent animationType="fade" onRequestClose={() => setSwapAudModal(null)}>
            <View style={s.modalBg}>
              <View style={[s.modalBox, { width: '88%', maxWidth: 380 }]}>
                <Text style={s.modalTitle}>🔄 Trocar Público</Text>
                <Text style={{ color: '#aaa', fontSize: 10, marginBottom: 8 }}>Selecione um de cada lado</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#d8b4fe', fontSize: 11, fontWeight: 'bold', marginBottom: 4 }}>Seu Herói</Text>
                    {swapAudModal.myAud.map((a, i) => {
                      const isMySel = swapAudModal._mySel === i;
                      const isOppSel = swapAudModal._oppSel !== undefined;
                      return (
                        <TouchableOpacity key={i} style={[s.choiceItem, { marginBottom: 2, borderColor: isMySel ? '#a855f7' : '#5a3a5a' }]} onPress={() => {
                          if (isOppSel) {
                            const myIdx = i;
                            const oppIdx = swapAudModal._oppSel;
                            setGameState(prev => {
                              try {
                                if (!prev?.confronto?.a) return prev;
                                const next = JSON.parse(JSON.stringify(prev));
                                const myAud = [...next.confronto.a.aud];
                                const oppAud = [...next.confronto.b.aud];
                                const tmp = myAud[myIdx];
                                myAud[myIdx] = oppAud[oppIdx];
                                oppAud[oppIdx] = tmp;
                                next.confronto.a.aud = myAud;
                                next.confronto.b.aud = oppAud;
                                next.confronto.a._swapAudRequested = false;
                                next.confronto.a._swapAudFrom = null;
                                recalcAudStats(next.confronto.a);
                                recalcAudStats(next.confronto.b);
                                return next;
                              } catch (e) { console.error('swapAud error:', e); return prev; }
                            });
                            setSwapAudModal(null);
                          } else {
                            setSwapAudModal({ ...swapAudModal, _mySel: i, _oppSel: undefined });
                          }
                        }}>
                          <Text style={[s.choiceText, { color: isMySel ? '#d8b4fe' : '#ccc' }]}>{a.name ?? a.id}  (F:{a.f||0} C:{a.c||0} I:{a.i||0} T:{a.t||0})</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#f87171', fontSize: 11, fontWeight: 'bold', marginBottom: 4 }}>Oponente</Text>
                    {swapAudModal.oppAud.map((a, i) => {
                      const isOppSel = swapAudModal._oppSel === i;
                      const isMySel = swapAudModal._mySel !== undefined;
                      return (
                        <TouchableOpacity key={i} style={[s.choiceItem, { marginBottom: 2, borderColor: isOppSel ? '#a855f7' : '#5a3a5a' }]} onPress={() => {
                          if (isMySel) {
                            const oppIdx = i;
                            const myIdx = swapAudModal._mySel;
                            setGameState(prev => {
                              try {
                                if (!prev?.confronto?.a) return prev;
                                const next = JSON.parse(JSON.stringify(prev));
                                const myAud = [...next.confronto.a.aud];
                                const oppAud = [...next.confronto.b.aud];
                                const tmp = myAud[myIdx];
                                myAud[myIdx] = oppAud[oppIdx];
                                oppAud[oppIdx] = tmp;
                                 next.confronto.a.aud = myAud;
                                 next.confronto.b.aud = oppAud;
                                 next.confronto.a._swapAudRequested = false;
                                 next.confronto.a._swapAudFrom = null;
                                 recalcAudStats(next.confronto.a);
                                 recalcAudStats(next.confronto.b);
                                 return next;
                               } catch (e) { console.error('swapAud error:', e); return prev; }
                             });
                             setSwapAudModal(null);
                           } else {
                             setSwapAudModal({ ...swapAudModal, _oppSel: i, _mySel: undefined });
                          }
                        }}>
                          <Text style={[s.choiceText, { color: isOppSel ? '#f87171' : '#ccc' }]}>{a.name ?? a.id}  (F:{a.f||0} C:{a.c||0} I:{a.i||0} T:{a.t||0})</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
                <TouchableOpacity style={[s.skipBtn, { marginTop: 8 }]} onPress={() => setSwapAudModal(null)}>
                  <Text style={s.skipBtnText}>Cancelar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        )}

        {/* Banner de Mudança de Turno/Fase (Modal nativo para ficar À FRENTE de outros modais) */}
        {phaseBanner && (
         <Modal visible transparent animationType="fade" onRequestClose={() => setPhaseBanner(null)}>
           <View style={s.phaseBannerOverlay}>
             {phaseBanner.map((msg, i) => (
               <View key={i} style={[s.phaseBannerBox, i > 0 && { marginTop: 20 }]}>
                 <Text style={s.phaseBannerText}>{msg}</Text>
               </View>
             ))}
           </View>
         </Modal>
        )}

       {/* Instrução de seleção de herói no PickA */}
       {isPickPhase && isMyTurn && (
         <View style={s.pickHeroBanner}>
           <Text style={s.pickHeroText}>Selecione um herói para o confronto</Text>
         </View>
       )}
      {/* Tutorial interativo: dica flutuante (seta + Continuar) sobre o jogo */}
      {tutorialMode && (
        <TutorialTip
          key={tutStep}
          step={TUTORIAL_STEPS[Math.min(tutStep, TUTORIAL_STEPS.length - 1)]}
          index={Math.min(tutStep + 1, TUTORIAL_STEPS.length)}
          total={TUTORIAL_STEPS.length}
          onContinue={tutorialAdvance}
          onExit={() => navigation.goBack()}
        />
      )}
      {/* Diagnóstico de latência do servidor (visível em app instalado) */}
      {isMultiplayer && lastTiming && (
        <View pointerEvents="none" style={{ position: 'absolute', left: 6, bottom: 6, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3 }}>
          <Text style={{ color: '#9ae6b4', fontSize: 8 }}>
            ⚡ auth {lastTiming.auth} · load {lastTiming.load} · motor {lastTiming.engine} · save {lastTiming.persist} · total {lastTiming.total}ms
          </Text>
        </View>
      )}
      <MuteButton />
    </View>
  );
};

const s = StyleSheet.create({
  container: { flex: 1, position: 'relative', flexDirection: 'column' },
  bgImage: { position: 'absolute', width: '100%', height: '100%', opacity: 0.35 },
  bgOverlay: { position: 'absolute', width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)' },

  zoneB: { zIndex: 1, paddingHorizontal: isTablet ? 8 : 6, paddingTop: isTablet ? 6 : 4, justifyContent: 'center', flex: 2 },
  zoneBHidden: { flex: 0.5 },
  zonePlayer: { zIndex: 1, paddingHorizontal: isTablet ? 8 : 6, paddingBottom: isTablet ? 6 : 4, flex: 2 },
  handArea: { flex: 1, justifyContent: 'center', minHeight: isSmallScreen ? Math.round(Math.max(64, LY.handH * 0.6)) : LY.handH + 12, marginVertical: isTablet ? 6 : 4 },
  handContent: { flexGrow: 1, paddingHorizontal: 4, gap: isTablet ? Math.round(SW * 0.02) : Math.round(SW * 0.03), alignItems: 'center', flexDirection: 'row', justifyContent: 'flex-start' },
  emptyHand: { color: '#555', fontSize: 12, fontStyle: 'italic' },

  // Battlefield
  battlefield: { zIndex: 1, paddingHorizontal: isTablet ? 12 : 8, paddingVertical: isTablet ? 8 : 6, flexDirection: 'column', flex: 5 },
  bStageArea: { alignItems: 'center', flex: 1, paddingVertical: 6 },
  flip180: { transform: [{ rotate: '180deg' }] },
  bMidArea: { flexDirection: 'row', alignItems: 'center', justifyContent: isSmallScreen ? 'center' : 'flex-end', paddingVertical: isTablet ? 6 : 4, gap: isTablet ? 8 : 6 },
  bArena: { flexDirection: 'row', alignItems: 'center' },
  bPhaseBox: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, backgroundColor: 'rgba(180,120,40,0.7)', borderWidth: 1, borderColor: '#f0c84a', overflow: 'hidden' },
  bPhase: { fontSize: isSmallScreen ? 10 : 13, fontWeight: 'bold', color: '#fff' },
  bHud: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: isTablet ? 8 : isSmallScreen ? 4 : 6 },
  bHudBtn: {
    backgroundColor: 'rgba(120,80,20,0.55)', borderWidth: 1, borderColor: '#b89028',
    borderRadius: 4, paddingVertical: isTablet ? 8 : isSmallScreen ? 3 : 6, paddingHorizontal: isTablet ? 14 : isSmallScreen ? 6 : 10, alignItems: 'center', flexDirection: 'row', gap: isTablet ? 8 : isSmallScreen ? 3 : 6,
  },
  bHudIcon: { width: isTablet ? 24 : isSmallScreen ? 14 : 20, height: isTablet ? 24 : isSmallScreen ? 14 : 20 },
  dropProbe: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  bHudBtnHot: {
    borderColor: '#4ade80',
    borderWidth: 2,
    backgroundColor: 'rgba(74,222,128,0.28)',
    shadowColor: '#4ade80',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 12,
    elevation: 10,
  },
  bHudLabel: { color: COLORS.secondary, fontWeight: 'bold', fontSize: isTablet ? 13 : isSmallScreen ? 9 : 11 },
  bHudVal: { color: '#e8d0f0', fontSize: isTablet ? 16 : isSmallScreen ? 11 : 13, fontWeight: 'bold' },

  slot: { borderRadius: 8, padding: 2, borderWidth: 1, justifyContent: 'center', alignItems: 'center', flexShrink: 1 },
  slotInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: isTablet ? 10 : 6 },
  stageRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: isTablet ? Math.round(SW * 0.05) : Math.round(SW * 0.08) },
  tokenRow: { flexDirection: 'row', alignItems: 'center', marginTop: isTablet ? 5 : 4, gap: 3 },
  tokenIcon: { width: isTablet ? 24 : 20, height: isTablet ? 24 : 20 },
  tokenVal: { color: '#fff', fontSize: isTablet ? 15 : 13, fontWeight: 'bold', marginRight: 5 },
  slotEmpty: { borderStyle: 'dashed', borderColor: '#3a2a3a', backgroundColor: 'rgba(20,12,28,0.4)', alignItems: 'center', justifyContent: 'center' },
  holoLight: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#5a4a3a', opacity: 0.4 },
  slotFilled: { backgroundColor: 'transparent', borderWidth: 0 },
  slotPickable: { borderColor: COLORS.secondary, backgroundColor: 'rgba(130,88,22,0.4)', borderWidth: 2 },
  heroCardGlow: {
    borderWidth: 3, borderColor: '#d4b040', borderRadius: 10,
    shadowColor: COLORS.secondary, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 1, shadowRadius: 14,
    elevation: 14,
    backgroundColor: 'rgba(255,215,0,0.12)',
  },  slotInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: isTablet ? 10 : 6 },
  slotAudCol: { justifyContent: 'center', gap: isTablet ? 4 : 3 },
  slotAudBadge: {
    backgroundColor: 'rgba(26,26,42,0.8)', borderWidth: 1, borderColor: '#3a5a9a',
    borderRadius: 3, paddingHorizontal: 3, paddingVertical: 1,
  },
  slotAudBadgeName: { color: '#7ab0ff', fontSize: 8, fontWeight: 'bold' },
  tapHint: { color: COLORS.secondary, fontSize: 9, fontWeight: 'bold', marginTop: 2, textAlign: 'center' },

  phead: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingVertical: 2, paddingHorizontal: 6,
    backgroundColor: 'rgba(130,88,22,0.5)', borderWidth: 1, borderColor: '#d4b040',
    borderRadius: 3, marginHorizontal: 4, marginVertical: 3, zIndex: 1,
    width: Math.round(SW * 0.33),
  },
  playerHeadRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  pheadMob: { width: Math.round(SW * 0.42), flexWrap: 'wrap', marginHorizontal: 0, paddingVertical: 1, paddingHorizontal: 3 },
  pheadNameMob: { fontSize: 8, flexBasis: '100%' },
  tokenIconMob: { width: 13, height: 13 },
  tokenValMob: { fontSize: 9, marginRight: 2 },
  counterMob: { fontSize: 7 },
  mobSabStrip: { flex: 1, maxHeight: Math.round(TINY_H * 0.95), justifyContent: 'center' },
  mobSabContent: { alignItems: 'center', gap: 3, paddingHorizontal: 2 },
  pheadName: { color: COLORS.secondary, fontWeight: 'bold', fontSize: 10, flex: 1, textShadowColor: 'rgba(255,215,0,0.3)', textShadowRadius: 4 },
  deckCount: { color: '#ffd166', fontWeight: '900', fontSize: 9, letterSpacing: 0.5 },
  handCount: { color: '#888', fontSize: 9 },
  oppToggle: {
    backgroundColor: 'rgba(130,88,22,0.4)', borderWidth: 1, borderColor: '#d4b040',
    borderRadius: 3, paddingHorizontal: 6, paddingVertical: 1,
  },
  oppToggleText: { color: COLORS.secondary, fontSize: 10, fontWeight: 'bold' },

  actions: {
    flexDirection: 'row', gap: isTablet ? 12 : 8, flexWrap: 'wrap',
    justifyContent: 'center', zIndex: 1,
    alignItems: 'center', height: LY.turnbar,
  },
  actBtn: {
    backgroundColor: 'rgba(120,80,20,0.55)', borderWidth: 1, borderColor: '#b89028',
    borderRadius: 4, paddingVertical: isTablet ? 10 : 6, paddingHorizontal: isTablet ? 16 : 10,
  },
  actBtnText: { color: COLORS.secondary, fontWeight: 'bold', fontSize: isTablet ? 15 : 12 },
  hintText: { color: '#888', fontSize: isTablet ? 13 : 10, textAlign: 'center', paddingVertical: 6 },

  // Card preview modal
  previewBox: {
    backgroundColor: 'rgba(15,8,4,0.88)', borderWidth: 2, borderColor: COLORS.secondary,
    borderRadius: 12, padding: 16, width: '80%', maxWidth: 300, alignItems: 'center',
  },
  previewHeader: { alignItems: 'center', marginBottom: 8 },
  previewTitle: { color: COLORS.secondary, fontSize: 16, fontWeight: 'bold', textAlign: 'center' },
  previewType: { color: '#aaa', fontSize: 12, marginTop: 2 },
  previewImage: { width: 160, height: 220, marginVertical: 10, borderRadius: 4 },
  previewHeroStats: { flexDirection: 'row', gap: 12, marginVertical: 8, justifyContent: 'center' },
  previewStat: { alignItems: 'center', gap: 2 },
  previewBonuses: { flexDirection: 'row', gap: 8, marginVertical: 8, flexWrap: 'wrap', justifyContent: 'center' },
  previewBonusVal: { fontSize: 14, fontWeight: 'bold' },
  previewDesc: { color: '#c4b5fd', fontSize: 12, textAlign: 'center', marginVertical: 6 },
  previewFx: { color: '#888', fontSize: 10, fontStyle: 'italic' },
  previewClose: { marginTop: 12, backgroundColor: COLORS.secondary, paddingHorizontal: 24, paddingVertical: 6, borderRadius: 6 },
  previewCloseText: { color: '#000', fontWeight: 'bold' },

  // Modals
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center' },
  modalBox: {
    backgroundColor: 'rgba(15,8,4,0.88)', borderWidth: 2, borderColor: COLORS.secondary,
    borderRadius: 12, padding: 16, width: '88%', maxHeight: '70%', alignItems: 'center',
  },
  modalTitle: { color: COLORS.secondary, fontSize: 14, fontWeight: 'bold', textAlign: 'center' },
  modalBody: { color: '#ccc', fontSize: 12, textAlign: 'center', marginBottom: 12 },
  modalScroll: { maxHeight: 260, width: '100%', marginBottom: 10 },
  choiceItem: { marginBottom: 6, backgroundColor: 'rgba(74,42,26,0.8)', borderRadius: 8, padding: 10, borderWidth: 1, borderColor: '#7a3a2a' },
  choiceText: { color: '#ccc', fontSize: 13 },
  choiceMods: { color: '#888', fontSize: 11, marginTop: 2 },
  skipBtn: { paddingVertical: 6, paddingHorizontal: 20, borderRadius: 8, borderWidth: 1, borderColor: '#5a3a2a' },
  skipBtnText: { color: '#888', fontSize: 13 },
  closeBtn: { marginTop: 12, backgroundColor: COLORS.secondary, paddingHorizontal: 30, paddingVertical: 8, borderRadius: 6 },
  closeBtnText: { color: '#000', fontWeight: 'bold' },

  // Confronto
   confBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center' },
   confBox: {
     backgroundColor: 'rgba(15,8,4,0.88)', borderWidth: 3, borderColor: COLORS.secondary,
     borderRadius: isTablet ? 20 : 16, padding: isTablet ? 20 : 12, width: '96%', maxWidth: isDesktop ? 520 : isTablet ? 480 : 440,
   },
   confTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: isTablet ? 12 : 8, marginBottom: isTablet ? 12 : 10 },
   confTitle: { color: COLORS.secondary, fontSize: isTablet ? 26 : 22, fontWeight: 'bold', textShadowColor: 'rgba(255,215,0,0.3)', textShadowRadius: 10 },
   confCards: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: isTablet ? 12 : 6 },
   confCol: { flex: 1, alignItems: 'center', gap: isTablet ? 6 : 4 },
   confSabBox: { alignItems: 'center', width: isTablet ? 160 : 130, minWidth: isTablet ? 160 : 100 },
   confCard: {
     backgroundColor: 'rgba(0,0,0,0.4)', borderWidth: 1, borderColor: '#5a3a1b',
     borderRadius: 8, padding: isTablet ? 12 : 8, minHeight: isTablet ? 180 : 160, alignItems: 'center',
   },
   confCardName: { color: COLORS.secondary, fontWeight: 'bold', fontSize: isTablet ? 15 : 13, textAlign: 'center', marginBottom: 4 },
   confCardImg: { width: '100%', height: isTablet ? 85 : 70, marginVertical: 4 },
   confCardImgPlaceholder: { width: '100%', height: isTablet ? 85 : 70, marginVertical: 4, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 4 },
   confCardCls: { color: '#aaa', fontSize: isTablet ? 14 : 12, textAlign: 'center' },
   confStats: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: isTablet ? 12 : 8, marginVertical: 4 },
   confStat: { alignItems: 'center', paddingHorizontal: 6 },
   confStatVal: { color: '#fff', fontSize: isTablet ? 18 : 16, fontWeight: 'bold' },
   confStatFx: { fontSize: isTablet ? 13 : 11, fontWeight: 'bold', marginTop: 1 },
   confDiceNum: { fontSize: isTablet ? 34 : 30, fontWeight: 'bold', color: COLORS.secondary, borderWidth: 2, borderColor: COLORS.secondary, borderRadius: 10, width: isTablet ? 54 : 48, height: isTablet ? 54 : 48, textAlign: 'center', lineHeight: isTablet ? 48 : 44, backgroundColor: 'rgba(255,215,0,0.1)' },
   confDiceBox: { borderWidth: 2, borderColor: COLORS.secondary, borderRadius: 10, backgroundColor: 'rgba(255,215,0,0.1)' },
   confDiceBoxActive: { borderColor: '#f39c12', backgroundColor: 'rgba(243,156,18,0.25)', shadowColor: '#f39c12', shadowOpacity: 0.8, shadowRadius: 12, elevation: 8 },
   confDiceRolling: { color: '#f39c12', fontSize: isTablet ? 14 : 12, fontWeight: 'bold', marginTop: 6, textAlign: 'center' },
   confDiceAttr: { fontSize: isTablet ? 15 : 13, fontWeight: 'bold', textAlign: 'center', marginTop: 2 },
   confWinner: { color: COLORS.secondary, fontSize: isTablet ? 22 : 18, fontWeight: 'bold', textAlign: 'center', marginVertical: 8 },
   confVs: { color: COLORS.secondary, fontSize: isTablet ? 24 : 20, fontWeight: 'bold', marginVertical: 6 },
   confBtns: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: isTablet ? 12 : 8, marginTop: 8 },
   confSabotageName: { color: '#f1c40f', fontSize: isTablet ? 14 : 12, fontWeight: 'bold', textAlign: 'center', marginTop: 4 },
   confSabotageFx: { color: '#fff', fontSize: isTablet ? 12 : 10, textAlign: 'center', marginTop: 2, paddingHorizontal: 6 },
   confBtn: { backgroundColor: 'rgba(120,80,20,0.55)', borderWidth: 1, borderColor: '#b89028', borderRadius: 6, paddingVertical: isTablet ? 12 : 10, paddingHorizontal: isTablet ? 22 : 18 },
   confBtnSec: { backgroundColor: 'rgba(30,10,8,0.55)', borderColor: '#5a3a2a' },
   confBtnText: { color: COLORS.secondary, fontWeight: 'bold', fontSize: isTablet ? 16 : 14 },

  phaseBannerOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center',
    zIndex: 9999,
  },
  phaseBannerBox: {
    backgroundColor: 'rgba(26, 14, 20, 0.95)',
    borderWidth: 3,
    borderColor: COLORS.secondary,
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 40,
    alignItems: 'center',
    shadowColor: '#ffd700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 15,
    elevation: 10,
  },
  phaseBannerText: {
    color: COLORS.secondary,
    fontSize: 24,
    fontWeight: 'bold',
    fontFamily: 'serif',
    letterSpacing: 2,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  pickHeroBanner: { backgroundColor: 'rgba(0,0,0,0.8)', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8, marginBottom: 8, borderWidth: 1, borderColor: COLORS.secondary },
  pickHeroText: { color: '#d8b4fe', fontSize: 13, fontWeight: 'bold', textAlign: 'center', fontFamily: 'serif' },
});

const tS = StyleSheet.create({
   boardCol: { zIndex: 1, flex: 1, flexDirection: 'column', justifyContent: 'space-between' },
   mobOppZone: { alignItems: 'center', paddingVertical: 2, flex: 1 },
   mobMyZone: { alignItems: 'center', paddingVertical: 2, flex: 1 },
   boardRow: { zIndex: 1, flex: 1, flexDirection: 'row' },
   mobLeftRail: { width: 86, height: '100%', paddingHorizontal: 3, paddingVertical: 6, flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center' },
   avatarRingMob: { width: 46, height: 46, borderRadius: 6 },
   avatarImgMob: { width: 38, height: 38 },
   playerNameMob: { fontSize: 9, maxWidth: 74 },

  leftRail: { width: isTablet ? '10%' : '11%', height: '100%', paddingHorizontal: 4, paddingVertical: 8, flexDirection: 'column', justifyContent: 'space-between', minWidth: isTablet ? 96 : isDesktop ? 100 : 40 },

  playerBox: { flexDirection: 'column', alignItems: 'center', backgroundColor: 'rgba(130,88,22,0.45)', borderWidth: 1, borderColor: '#d4b040', borderRadius: 8, paddingVertical: isTablet ? 16 : 12, paddingHorizontal: 4 },  avatarRing: { width: isTablet ? 60 : 50, height: isTablet ? 60 : 50, borderRadius: isTablet ? 30 : 25, backgroundColor: 'rgba(255,215,0,0.2)', borderWidth: 2, borderColor: COLORS.secondary, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImg: { width: isTablet ? 52 : 42, height: isTablet ? 52 : 42, resizeMode: 'contain' },
  playerInfo: { alignItems: 'center', marginTop: 6 },
  playerName: { color: COLORS.secondary, fontWeight: 'bold', fontSize: isTablet ? 14 : 12, textAlign: 'center', textShadowColor: 'rgba(255,215,0,0.3)', textShadowRadius: 4 },
  tokenRow: { flexDirection: 'row', alignItems: 'center', marginTop: 5, gap: 3 },
  deckCount: { color: '#ffd166', fontWeight: '900', fontSize: isTablet ? 11 : 9, marginTop: 2, letterSpacing: 0.5 },
  tokenIcon: { width: isTablet ? 24 : 20, height: isTablet ? 24 : 20 },
  tokenVal: { color: '#fff', fontSize: isTablet ? 15 : 13, fontWeight: 'bold', marginRight: 5 },

  gameArea: { flex: 1, paddingHorizontal: isTablet ? 10 : 6, paddingVertical: isTablet ? 8 : 6, flexDirection: 'column', justifyContent: 'flex-start' },
  upperZone: { alignItems: 'center' },
  centerBar: { alignItems: 'center', flexShrink: 0 },
  lowerZone: { alignItems: 'center', flex: 1, justifyContent: 'flex-start' },
  stageRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: isTablet ? Math.round(SW * 0.05) : Math.round(SW * 0.08) },
  handLabel: { color: COLORS.secondary, fontSize: isTablet ? 14 : 10, fontWeight: 'bold', marginTop: 4, letterSpacing: 1, textAlign: 'center' },
  zoneHandBox: { marginTop: 4, minHeight: LY.tinyHandH, flexShrink: 1, alignItems: 'center' },
  zoneHandBoxCompact: { marginTop: 6, minHeight: LY.tinyHandH, flexShrink: 1, alignItems: 'center' },
  zoneHandContent: { flexGrow: 1, paddingHorizontal: isTablet ? 6 : 4, gap: isTablet ? Math.round(SW * 0.02) : Math.round(SW * 0.03), alignItems: 'center', flexDirection: 'row', justifyContent: 'center' },

  turnBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: isTablet ? 12 : 8, backgroundColor: 'rgba(130,88,22,0.5)', borderWidth: 1, borderColor: '#d4b040', borderRadius: 8, paddingVertical: isTablet ? 8 : 6, paddingHorizontal: isTablet ? 12 : 8, flexShrink: 0,  },
  turnBarMob: { flexWrap: 'wrap', justifyContent: 'center', rowGap: 4 },
  turnCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: isTablet ? 12 : 8 },
  phaseRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sabotageStrip: {
    width: '100%',
    backgroundColor: 'rgba(130,88,22,0.35)',
    borderWidth: 1,
    borderColor: '#d4b040',
    borderRadius: 8,
    paddingVertical: 4,
    marginBottom: 6,
  },
  railGroup: { width: '100%', alignItems: 'center' },
  sabotageStripWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 3,
  },
  turnCenterCol: { flexDirection: 'column', gap: 2, alignItems: 'center' },
  turnText: { color: COLORS.secondary, fontWeight: 'bold', fontSize: isTablet ? 16 : 12, letterSpacing: 1 },
  turnTextSmall: { fontSize: 10 },
  turnDivider: { width: 2, height: isTablet ? 24 : 18, backgroundColor: '#d4b040' },
  turnDividerCol: { width: 40, height: 1, marginVertical: 1 },
  turnBtns: { flexDirection: 'row', alignItems: 'center', gap: isTablet ? 12 : 8, flexShrink: 0 },
  pickHint: { color: '#d8b4fe', fontSize: isTablet ? 14 : 10, marginLeft: 6 },
  hiddenHandRow: { flexDirection: 'row', justifyContent: 'center', gap: isTablet ? 4 : 2 },
  hiddenCard: { width: isTablet ? LY.tinyHandH * 0.8 : LY.tinyHandH * 0.7, height: LY.tinyHandH, borderRadius: 4, borderWidth: 1, borderColor: '#8a6d3b', backgroundColor: 'rgba(40,28,55,0.95)' },
});

export default StageScreen;
