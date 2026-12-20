import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import CombatPanel from './CombatPanel';
import ConfettiBurst from './ConfettiBurst';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const ATTR_META = {
  f: { label: 'Fama', color: '#ffd700' },
  c: { label: 'Carisma', color: '#c084fc' },
  i: { label: 'Improviso', color: '#60a5fa' },
  t: { label: 'Técnica', color: '#94a3b8' },
};

// Imagens dos atributos (mesmas do jogo).
const ATTR_IMG = {
  f: require('../../../assets/game/atributo_fama.png'),
  c: require('../../../assets/game/atributo_carisma.png'),
  i: require('../../../assets/game/atributo_improviso.png'),
  t: require('../../../assets/game/atributo_tecnica.png'),
};
// d4 (1..4) → atributo sorteado.
const ATTR_BY_D4 = [null, 'f', 'c', 'i', 't'];

const ActionBtn = ({ label, onPress, variant = 'default' }) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => [
      styles.btn,
      variant === 'primary' && styles.btnPrimary,
      variant === 'accent' && styles.btnAccent,
      variant === 'danger' && styles.btnDanger,
      variant === 'purple' && styles.btnPurple,
      pressed && { opacity: 0.72 },
    ]}
  >
    <Text
      style={[styles.btnText, variant === 'primary' && styles.btnTextPrimary]}
      numberOfLines={1}
    >
      {label}
    </Text>
  </Pressable>
);

const SpinningDie = ({ active, value, size = 56 }) => {
  const spin = useRef(new Animated.Value(0)).current;
  const bounce = useRef(new Animated.Value(0)).current;
  const idle = useRef(new Animated.Value(0)).current;

  // Balanço lento quando está parado (o dado nunca fica "morto").
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(idle, { toValue: 1, duration: 1500, useNativeDriver: true }),
        Animated.timing(idle, { toValue: 0, duration: 1500, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [idle]);

  useEffect(() => {
    if (!active) {
      spin.stopAnimation();
      spin.setValue(0);
      bounce.stopAnimation();
      bounce.setValue(0);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.parallel([
        Animated.timing(spin, { toValue: 1, duration: 360, useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(bounce, { toValue: 1, duration: 80, useNativeDriver: true }),
          Animated.timing(bounce, { toValue: 0, duration: 80, useNativeDriver: true }),
          Animated.timing(bounce, { toValue: 1, duration: 80, useNativeDriver: true }),
          Animated.timing(bounce, { toValue: 0, duration: 80, useNativeDriver: true }),
        ]),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, spin, bounce]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const scale = bounce.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
  const activeY = bounce.interpolate({ inputRange: [0, 1], outputRange: [0, -7] });
  const idleY = idle.interpolate({ inputRange: [0, 1], outputRange: [0, -4] });

  return (
    <Animated.View style={{ transform: [{ translateY: idleY }] }}>
      <Animated.View style={{ transform: [{ rotate }, { scale }, { translateY: activeY }] }}>
        <View
          style={[
            styles.die,
            {
              width: size,
              height: size,
              borderRadius: Math.round(size * 0.24),
            },
            active && styles.dieActive,
          ]}
        >
          {ATTR_BY_D4[value] ? (
            <Image
              source={ATTR_IMG[ATTR_BY_D4[value]]}
              style={{
                width: Math.round(size * 0.6),
                height: Math.round(size * 0.6),
                resizeMode: 'contain',
              }}
            />
          ) : (
            <Text
              style={[
                styles.dieNum,
                { fontSize: Math.round(size * 0.46), lineHeight: Math.round(size * 0.56) },
                active && { color: '#fff3b0' },
              ]}
            >
              ?
            </Text>
          )}
        </View>
      </Animated.View>
    </Animated.View>
  );
};

/**
 * Tela nova de combate (fluxo local).
 *
 * É a única tela do confronto: intro cinematográfica, dado, botões e resultado
 * vivem aqui. O modal antigo não é usado no fluxo local.
 *
 * Fases internas:
 *   1. intro: "COMBATE" → painel A → painel B → lado a lado flutuando.
 *   2. luta:  painéis continuam na tela e o painel de controle sobe.
 *   3. resultado: banner + perdedor vermelho/confete, na mesma tela.
 *
 * Nada aqui altera regras: só desenha e chama callbacks.
 */
const CombatArena = ({
  panels,
  statsA = null,
  statsB = null,
  diceValue = 0,
  diceSpinValue = 0,
  diceRolling = false,
  diceResolved = false,
  diceFinished = false,
  sabReady = true,
  rerollPending = false,
  wasRerolled = false,
  chosenAttr = null,
  onRoll,
  onReroll,
  onKeep,
  onContinue,
  onSwapA,
  onSwapB,
  onDeactivateA,
  onDeactivateB,
  showSwapA = false,
  showSwapB = false,
  showDeactivateA = false,
  showDeactivateB = false,
  resultActive = false,
  resultWinner = null,
  resultTie = false,
  removedA = null,
  removedB = null,
  leavingA = false,
  leavingB = false,
  onResultDone,
  rollLabel = '🎲 Rolar Dado',
}) => {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isWide = W >= 700;
  // Zoom de cartas: limitado pela tela para não estourar em celulares/tablets.
  const previewW = Math.min(280, W * 0.68);
  const previewImgH = Math.min(previewW / 0.72, H * 0.38);
  const gap = Math.max(8, Math.min(24, W * 0.022));
  // Corredor central onde o dado fica entre os dois painéis.
  const midW = isWide ? 66 : 52;
  const panelW = Math.max(100, Math.min(340, (W - midW - gap * 4) / 2));
  const dieSize = Math.round(midW * 0.82);

  const offsetRef = useRef((panelW + gap + midW) / 2);
  offsetRef.current = (panelW + gap + midW) / 2;
  const startYRef = useRef(Math.max(140, H * 0.34));
  const startY = startYRef.current;

  const [ready, setReady] = useState(false);
  const [previewSab, setPreviewSab] = useState(null);
  const [previewAud, setPreviewAud] = useState(null);
  const readyRef = useRef(false);
  const timersRef = useRef([]);
  const loopsRef = useRef([]);
  const rollLockRef = useRef(false);
  const rerollLockRef = useRef(false);
  // Animação das duas sabotagens (acontece entre as cartas e o dado).
  const sabOpA = useRef(new Animated.Value(0)).current;
  const sabOpB = useRef(new Animated.Value(0)).current;
  const sabScaleA = useRef(new Animated.Value(0.7)).current;
  const sabScaleB = useRef(new Animated.Value(0.7)).current;

  const overlay = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleScale = useRef(new Animated.Value(1.35)).current;
  const titleY = useRef(new Animated.Value(-14)).current;

  const aOpacity = useRef(new Animated.Value(0)).current;
  const aY = useRef(new Animated.Value(startY)).current;
  const aX = useRef(new Animated.Value(offsetRef.current)).current;
  const aScale = useRef(new Animated.Value(0.86)).current;

  const bOpacity = useRef(new Animated.Value(0)).current;
  const bY = useRef(new Animated.Value(startY)).current;
  const bX = useRef(new Animated.Value(-offsetRef.current)).current;
  const bScale = useRef(new Animated.Value(0.86)).current;

  const floatA = useRef(new Animated.Value(0)).current;
  const floatB = useRef(new Animated.Value(0)).current;
  const vsOpacity = useRef(new Animated.Value(0)).current;

  const dockOpacity = useRef(new Animated.Value(0)).current;
  const dockY = useRef(new Animated.Value(16)).current;

  const resultBannerOpacity = useRef(new Animated.Value(0)).current;
  const resultBannerScale = useRef(new Animated.Value(0.88)).current;
  const shakeX = useRef(new Animated.Value(0)).current;
  const redTint = useRef(new Animated.Value(0)).current;
  // Público removido (sobe e some) e herói que cumpre o 2º confronto (sobe e sai).
  const audRiseA = useRef(new Animated.Value(0)).current;
  const audRiseB = useRef(new Animated.Value(0)).current;
  const leaveA = useRef(new Animated.Value(0)).current;
  const leaveB = useRef(new Animated.Value(0)).current;
  const onResultDoneRef = useRef(onResultDone);
  onResultDoneRef.current = onResultDone;
  // Sequências da intro (título/flash) que precisam parar se o jogador pular.
  const introAnimsRef = useRef([]);

  const resultLoser = resultTie ? null : resultWinner === 'a' ? 'b' : resultWinner === 'b' ? 'a' : null;

  const startFloat = () => {
    if (loopsRef.current.length > 0) return;
    const loopA = Animated.loop(
      Animated.sequence([
        Animated.timing(floatA, { toValue: 1, duration: 1500, useNativeDriver: true }),
        Animated.timing(floatA, { toValue: 0, duration: 1500, useNativeDriver: true }),
      ]),
    );
    const loopB = Animated.loop(
      Animated.sequence([
        Animated.timing(floatB, { toValue: 1, duration: 1750, useNativeDriver: true }),
        Animated.timing(floatB, { toValue: 0, duration: 1750, useNativeDriver: true }),
      ]),
    );
    loopA.start();
    loopB.start();
    loopsRef.current = [loopA, loopB];
  };

  const finishIntro = () => {
    if (readyRef.current) return;
    readyRef.current = true;
    Animated.parallel([
      Animated.timing(dockOpacity, { toValue: 1, duration: 260, useNativeDriver: true }),
      Animated.timing(dockY, {
        toValue: 0,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
    setReady(true);
  };

  const skipIntro = () => {
    if (readyRef.current) return;
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
    // Sem isso, a sequência do "COMBATE" continuaria e o título voltaria a
    // aparecer por cima dos painéis depois do toque.
    introAnimsRef.current.forEach((anim) => anim.stop());
    introAnimsRef.current = [];
    [sabOpA, sabOpB, sabScaleA, sabScaleB].forEach((v) => v.stopAnimation());
    sabOpA.setValue(0);
    sabOpB.setValue(0);
    sabScaleA.setValue(1);
    sabScaleB.setValue(1);
    const values = [
      titleOpacity, titleScale, titleY,
      aOpacity, aY, aX, aScale,
      bOpacity, bY, bX, bScale, vsOpacity,
    ];
    values.forEach((v) => v.stopAnimation());
    titleOpacity.setValue(0);
    titleScale.setValue(1);
    titleY.setValue(0);
    aOpacity.setValue(1);
    aY.setValue(0);
    aX.setValue(0);
    aScale.setValue(1);
    bOpacity.setValue(1);
    bY.setValue(0);
    bX.setValue(0);
    bScale.setValue(1);
    vsOpacity.setValue(1);
    startFloat();
    finishIntro();
  };

  useEffect(() => {
    const timers = [];
    timersRef.current = timers;
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));

    Animated.timing(overlay, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    }).start();

    const flashAnim = Animated.sequence([
      Animated.timing(flash, { toValue: 1, duration: 90, useNativeDriver: true }),
      Animated.timing(flash, { toValue: 0, duration: 340, useNativeDriver: true }),
    ]);
    flashAnim.start();

    // 1) COMBATE
    const titleAnim = Animated.sequence([
      Animated.parallel([
        Animated.timing(titleOpacity, { toValue: 1, duration: 260, useNativeDriver: true }),
        Animated.timing(titleScale, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.back(1.35)),
          useNativeDriver: true,
        }),
        Animated.timing(titleY, {
          toValue: 0,
          duration: 380,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(1600),
      Animated.timing(titleOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]);
    titleAnim.start();
    introAnimsRef.current = [flashAnim, titleAnim];

    // 2) Painel A chega rápido no centro.
    later(() => {
      Animated.parallel([
        Animated.timing(aOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.timing(aY, {
          toValue: 0,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(aScale, { toValue: 1.05, friction: 7, tension: 90, useNativeDriver: true }),
      ]).start();
    }, 2050);

    // 3) A desliza para a esquerda e B entra no centro.
    later(() => {
      Animated.parallel([
        Animated.timing(aX, {
          toValue: 0,
          duration: 480,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(aScale, { toValue: 1, friction: 7, tension: 70, useNativeDriver: true }),
        Animated.timing(bOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.timing(bY, {
          toValue: 0,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(bScale, { toValue: 1.05, friction: 7, tension: 90, useNativeDriver: true }),
      ]).start();
    }, 3350);

    // 4) B desliza para a direita + VS.
    later(() => {
      Animated.parallel([
        Animated.timing(bX, {
          toValue: 0,
          duration: 480,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(bScale, { toValue: 1, friction: 7, tension: 70, useNativeDriver: true }),
        Animated.timing(vsOpacity, { toValue: 1, duration: 260, useNativeDriver: true }),
      ]).start();
    }, 4550);

    // 5) Sabotagens: cada lado mostra a carta usada, uma de cada vez.
    const revealSab = (op, scale) => Animated.sequence([
      Animated.parallel([
        Animated.timing(op, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, friction: 7, tension: 90, useNativeDriver: true }),
      ]),
      Animated.delay(700),
      Animated.parallel([
        Animated.timing(op, { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 0.86, duration: 180, useNativeDriver: true }),
      ]),
    ]);
    let sabCursor = 4980;
    if (panels?.a?.sabotage) {
      const at = sabCursor;
      later(() => revealSab(sabOpA, sabScaleA).start(), at);
      sabCursor = at + 1150;
    }
    if (panels?.b?.sabotage) {
      const at = sabCursor;
      later(() => revealSab(sabOpB, sabScaleB).start(), at);
      sabCursor = at + 1150;
    }
    const sabBeat = sabCursor > 4980;

    // 6) Flutuação lenta (nada de div estática).
    later(() => startFloat(), sabBeat ? Math.max(5150, sabCursor - 700) : 5150);

    // 7) Painel de controle sobe e o combate fica jogável — sempre DEPOIS das
    //    sabotagens, para a ordem ser: cartas → sabotagens → dado.
    later(() => finishIntro(), sabBeat ? Math.max(5700, sabCursor + 260) : 5700);

    return () => {
      timers.forEach((t) => clearTimeout(t));
      introAnimsRef.current.forEach((anim) => anim.stop());
      introAnimsRef.current = [];
      loopsRef.current.forEach((loop) => loop.stop());
      loopsRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Resultado: banner + perdedor vermelho/tremendo/confete, na mesma tela.
  useEffect(() => {
    if (!resultActive) return undefined;
    const timers = [];

    Animated.parallel([
      Animated.timing(resultBannerOpacity, {
        toValue: 1,
        duration: 260,
        useNativeDriver: true,
      }),
      Animated.spring(resultBannerScale, {
        toValue: 1,
        friction: 7,
        tension: 90,
        useNativeDriver: true,
      }),
    ]).start();

    if (resultLoser) {
      timers.push(setTimeout(() => {
        Animated.parallel([
          Animated.sequence([
            Animated.timing(shakeX, { toValue: -10, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeX, { toValue: 10, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeX, { toValue: -7, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeX, { toValue: 7, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeX, { toValue: 0, duration: 90, useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(redTint, { toValue: 0.5, duration: 130, useNativeDriver: true }),
            Animated.timing(redTint, { toValue: 0.16, duration: 220, useNativeDriver: true }),
            Animated.timing(redTint, { toValue: 0.42, duration: 230, useNativeDriver: true }),
            Animated.timing(redTint, { toValue: 0.12, duration: 300, useNativeDriver: true }),
          ]),
        ]).start();
      }, 420));
    }

    // Público removido: sobe e desaparece (um de cada lado, todo round).
    if (removedA) {
      timers.push(setTimeout(() => {
        Animated.timing(audRiseA, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }).start();
      }, 600));
    }
    if (removedB) {
      timers.push(setTimeout(() => {
        Animated.timing(audRiseB, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }).start();
      }, 600));
    }

    // 2º confronto: o herói sobe e sai de cena.
    if (leavingA) {
      timers.push(setTimeout(() => {
        Animated.timing(leaveA, {
          toValue: 1,
          duration: 900,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }).start();
      }, 5200));
    }
    if (leavingB) {
      timers.push(setTimeout(() => {
        Animated.timing(leaveB, {
          toValue: 1,
          duration: 900,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }).start();
      }, 5200));
    }

    // Tempo extra após o resultado: o público removido termina de subir/sumir
    // e a página do confronto fica visível para o usuário conferir o que aconteceu.
    const doneDelay = leavingA || leavingB ? 6500 : 6000;
    timers.push(setTimeout(() => {
      if (onResultDoneRef.current) onResultDoneRef.current();
    }, doneDelay));

    return () => timers.forEach((t) => clearTimeout(t));
  }, [
    resultActive,
    resultLoser,
    resultBannerOpacity,
    resultBannerScale,
    shakeX,
    redTint,
    dockOpacity,
    removedA,
    removedB,
    leavingA,
    leavingB,
    audRiseA,
    audRiseB,
    leaveA,
    leaveB,
  ]);

  const chosenMeta = chosenAttr ? ATTR_META[chosenAttr] : null;
  const handleRoll = () => {
    if (rollLockRef.current) return;
    rollLockRef.current = true;
    if (onRoll) onRoll();
  };
  const handleReroll = () => {
    if (rerollLockRef.current) return;
    rerollLockRef.current = true;
    if (onReroll) onReroll();
  };
  const resultWinnerPanel = resultWinner === 'a' ? panels?.a : resultWinner === 'b' ? panels?.b : null;
  const resultTitle = resultTie
    ? 'EMPATE'
    : resultWinnerPanel
      ? `${resultWinnerPanel.playerName} VENCE`
      : 'FIM DO COMBATE';
  const resultSub = resultTie
    ? 'Ninguém leva aplausos nesta rodada'
    : 'O outro lado sai de cena';
  const aState = resultActive
    ? resultWinner === 'a' ? 'winner' : resultLoser === 'a' ? 'loser' : null
    : null;
  const bState = resultActive
    ? resultWinner === 'b' ? 'winner' : resultLoser === 'b' ? 'loser' : null
    : null;
  const actions = (
    <>
      {!diceResolved && !wasRerolled && sabReady && (
        <ActionBtn label={rollLabel} onPress={handleRoll} variant="primary" />
      )}
      {rerollPending && diceResolved && !wasRerolled && (
        <>
          <ActionBtn label="🔄 Rerrolar" onPress={handleReroll} />
          <ActionBtn label="✅ Manter" onPress={onKeep} variant="accent" />
        </>
      )}
      {!diceResolved && wasRerolled && (
        <ActionBtn label="✅ Manter" onPress={onKeep} variant="accent" />
      )}
      {showSwapA && <ActionBtn label="🔄 Trocar Público" onPress={onSwapA} variant="purple" />}
      {showSwapB && <ActionBtn label="🔄 Trocar Público" onPress={onSwapB} variant="purple" />}
      {showDeactivateA && (
        <ActionBtn label="🗑 Desativar Público" onPress={onDeactivateA} variant="danger" />
      )}
      {showDeactivateB && (
        <ActionBtn label="🗑 Desativar Público" onPress={onDeactivateB} variant="danger" />
      )}
      {diceFinished && diceResolved && !rerollPending && (
        <ActionBtn label="Continuar ▶" onPress={onContinue} variant="primary" />
      )}
    </>
  );

  return (
    <Animated.View
      style={[styles.root, { width: W, height: H, opacity: overlay, paddingTop: insets.top, paddingBottom: insets.bottom }]}
      onStartShouldSetResponder={() => true}
    >
      <LinearGradient
        colors={['rgba(6,3,9,0.98)', 'rgba(24,10,30,0.96)', 'rgba(6,3,9,0.98)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFillObject}
      />

      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFillObject,
          {
            backgroundColor: '#fff3d6',
            opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.18] }),
          },
        ]}
      />

      {/* COMBATE */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.titleWrap,
          {
            opacity: titleOpacity,
            transform: [{ translateY: titleY }, { scale: titleScale }],
          },
        ]}
      >
        <Text style={styles.kicker}>VAUDEVILLA TCG</Text>
        <Text style={[styles.title, { fontSize: Math.max(40, Math.min(92, W * 0.16)) }]}>
          COMBATE
        </Text>
        <View style={styles.titleLine} />
        <Text style={styles.subtitle}>A PLATEIA VAI DECIDIR</Text>
      </Animated.View>

      {/* Corpo: painéis + painel de controle */}
      <View style={styles.body}>
        <View style={styles.panelsArea}>
          <View style={styles.panelsRow}>
            <Animated.View
              style={[
                styles.panelHolder,
                {
                  width: panelW,
                  marginHorizontal: gap / 2,
                  opacity: leavingA
                    ? Animated.multiply(aOpacity, leaveA.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }))
                    : aOpacity,
                  transform: [
                    { translateX: aX },
                    ...(resultLoser === 'a' ? [{ translateX: shakeX }] : []),
                    {
                      translateY: Animated.add(
                        Animated.add(
                          aY,
                          floatA.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }),
                        ),
                        leavingA
                          ? leaveA.interpolate({ inputRange: [0, 1], outputRange: [0, -130] })
                          : 0,
                      ),
                    },
                    { scale: aScale },
                  ],
                },
              ]}
            >
              <CombatPanel
                panel={panels?.a}
                side="a"
                width={panelW}
                stats={statsA}
                chosenAttr={chosenAttr}
                state={aState}
                onPressSabotage={resultActive ? null : () => setPreviewSab(panels?.a?.sabotage)}
                onPressAudience={resultActive ? null : (aud) => setPreviewAud(aud)}
              />
              {!resultActive && panels?.a?.sabotage && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.sabReveal,
                    { opacity: sabOpA, transform: [{ scale: sabScaleA }] },
                  ]}
                >
                  <Text style={styles.sabRevealKicker}>SABOTAGEM</Text>
                  <View style={styles.sabRevealCard}>
                    {panels.a.sabotage.image ? (
                      <Image
                        source={panels.a.sabotage.image}
                        style={styles.sabRevealImg}
                        resizeMode="cover"
                      />
                    ) : (
                      <Text style={{ fontSize: 22 }}>🎭</Text>
                    )}
                    <Text style={styles.sabRevealName} numberOfLines={2}>
                      {panels.a.sabotage.name}
                    </Text>
                    <Text style={styles.sabRevealOwner} numberOfLines={1}>
                      {panels.a.playerName || 'Jogador'}
                    </Text>
                  </View>
                </Animated.View>
              )}
              {resultLoser === 'a' && (
                <>
                  <Animated.View pointerEvents="none" style={[styles.redTint, { opacity: redTint }]} />
                  <ConfettiBurst delay={420} />
                </>
              )}
              {resultActive && removedA && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.audRemoved,
                    {
                      opacity: audRiseA.interpolate({
                        inputRange: [0, 0.1, 0.7, 1],
                        outputRange: [0, 1, 1, 0],
                      }),
                      transform: [
                        {
                          translateY: audRiseA.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, -120],
                          }),
                        },
                        {
                          scale: audRiseA.interpolate({
                            inputRange: [0, 0.1],
                            outputRange: [0.85, 1],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  <Text style={styles.audRemovedKicker}>PÚBLICO REMOVIDO</Text>
                  <View style={styles.audRemovedRow}>
                    {removedA.image ? (
                      <Image source={removedA.image} style={styles.audRemovedThumb} resizeMode="cover" />
                    ) : (
                      <Text style={{ fontSize: 16 }}>🎟️</Text>
                    )}
                    <Text style={styles.audRemovedName} numberOfLines={1}>{removedA.name}</Text>
                  </View>
                </Animated.View>
              )}
            </Animated.View>

            {/* Dado no meio dos dois heróis */}
            <Animated.View
              pointerEvents="none"
              style={[styles.midDieWrap, { width: midW, opacity: vsOpacity }]}
            >
              <SpinningDie
                active={diceRolling}
                value={diceRolling ? diceSpinValue : diceValue}
                size={dieSize}
              />
            </Animated.View>

            <Animated.View
              style={[
                styles.panelHolder,
                {
                  width: panelW,
                  marginHorizontal: gap / 2,
                  opacity: leavingB
                    ? Animated.multiply(bOpacity, leaveB.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }))
                    : bOpacity,
                  transform: [
                    { translateX: bX },
                    ...(resultLoser === 'b' ? [{ translateX: shakeX }] : []),
                    {
                      translateY: Animated.add(
                        Animated.add(
                          bY,
                          floatB.interpolate({ inputRange: [0, 1], outputRange: [0, 6] }),
                        ),
                        leavingB
                          ? leaveB.interpolate({ inputRange: [0, 1], outputRange: [0, -130] })
                          : 0,
                      ),
                    },
                    { scale: bScale },
                  ],
                },
              ]}
            >
              <CombatPanel
                panel={panels?.b}
                side="b"
                width={panelW}
                stats={statsB}
                chosenAttr={chosenAttr}
                state={bState}
                onPressSabotage={resultActive ? null : () => setPreviewSab(panels?.b?.sabotage)}
                onPressAudience={resultActive ? null : (aud) => setPreviewAud(aud)}
              />
              {!resultActive && panels?.b?.sabotage && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.sabReveal,
                    { opacity: sabOpB, transform: [{ scale: sabScaleB }] },
                  ]}
                >
                  <Text style={styles.sabRevealKicker}>SABOTAGEM</Text>
                  <View style={styles.sabRevealCard}>
                    {panels.b.sabotage.image ? (
                      <Image
                        source={panels.b.sabotage.image}
                        style={styles.sabRevealImg}
                        resizeMode="cover"
                      />
                    ) : (
                      <Text style={{ fontSize: 22 }}>🎭</Text>
                    )}
                    <Text style={styles.sabRevealName} numberOfLines={2}>
                      {panels.b.sabotage.name}
                    </Text>
                    <Text style={styles.sabRevealOwner} numberOfLines={1}>
                      {panels.b.playerName || 'Jogador'}
                    </Text>
                  </View>
                </Animated.View>
              )}
              {resultLoser === 'b' && (
                <>
                  <Animated.View pointerEvents="none" style={[styles.redTint, { opacity: redTint }]} />
                  <ConfettiBurst delay={420} />
                </>
              )}
              {resultActive && removedB && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.audRemoved,
                    {
                      opacity: audRiseB.interpolate({
                        inputRange: [0, 0.1, 0.7, 1],
                        outputRange: [0, 1, 1, 0],
                      }),
                      transform: [
                        {
                          translateY: audRiseB.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, -120],
                          }),
                        },
                        {
                          scale: audRiseB.interpolate({
                            inputRange: [0, 0.1],
                            outputRange: [0.85, 1],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  <Text style={styles.audRemovedKicker}>PÚBLICO REMOVIDO</Text>
                  <View style={styles.audRemovedRow}>
                    {removedB.image ? (
                      <Image source={removedB.image} style={styles.audRemovedThumb} resizeMode="cover" />
                    ) : (
                      <Text style={{ fontSize: 16 }}>🎟️</Text>
                    )}
                    <Text style={styles.audRemovedName} numberOfLines={1}>{removedB.name}</Text>
                  </View>
                </Animated.View>
              )}
            </Animated.View>
          </View>
        </View>

        <Animated.View
          pointerEvents={ready && !resultActive ? 'auto' : 'none'}
          style={[
            styles.dock,
            styles.dockBottom,
            { opacity: dockOpacity, transform: [{ translateY: dockY }] },
          ]}
        >
          <View style={styles.diceWrap}>
            <Text
              style={[
                styles.diceCaption,
                chosenMeta && !diceRolling && { color: chosenMeta.color },
              ]}
              numberOfLines={1}
            >
              {diceRolling
                ? '🎲 O público está escolhendo...'
                : chosenMeta
                  ? `O público escolheu ${chosenMeta.label}`
                  : 'Aguardando o dado'}
            </Text>
          </View>
          <View style={styles.actions}>{actions}</View>
        </Animated.View>
      </View>

      {/* Resultado: banner por cima, com os mesmos painéis da arena. */}
      {resultActive && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.resultBanner,
            { top: insets.top, opacity: resultBannerOpacity, transform: [{ scale: resultBannerScale }] },
          ]}
        >
          <Text style={styles.resultKicker}>FIM DA RODADA</Text>
          <Text style={styles.resultTitle} numberOfLines={1}>{resultTitle}</Text>
          <Text style={styles.resultSub}>{resultSub}</Text>
        </Animated.View>
      )}

      {/* Toque para pular a intro */}
      {!ready && (
        <Pressable style={styles.skipLayer} onPress={skipIntro}>
          <Text style={styles.skipText}>TOQUE PARA AVANÇAR</Text>
        </Pressable>
      )}

      {/* Zoom da sabotagem: por cima da arena, fecha ao tocar. */}
      {previewSab && (
        <Pressable style={styles.previewLayer} onPress={() => setPreviewSab(null)}>
          <View style={[styles.previewCard, { maxWidth: previewW }]}>
            <Text style={styles.previewKicker}>SABOTAGEM</Text>
            <Text style={styles.previewName} numberOfLines={2}>{previewSab.name}</Text>
            {previewSab.image ? (
              <Image source={previewSab.image} style={[styles.previewImage, { height: previewImgH }]} resizeMode="contain" />
            ) : (
              <View style={styles.previewFallback}>
                <Text style={{ fontSize: 46 }}>🎭</Text>
              </View>
            )}
            {!!previewSab.description && (
              <Text style={styles.previewDesc}>{previewSab.description}</Text>
            )}
            <Text style={styles.previewHint}>TOQUE PARA FECHAR</Text>
          </View>
        </Pressable>
      )}
      {previewAud && (
        <Pressable style={styles.previewLayer} onPress={() => setPreviewAud(null)}>
          <View style={[styles.previewCard, { maxWidth: previewW }]}>
            <Text style={styles.previewKicker}>PÚBLICO</Text>
            <Text style={styles.previewName} numberOfLines={2}>{previewAud.name}</Text>
            {previewAud.image ? (
              <Image source={previewAud.image} style={[styles.previewImage, { height: previewImgH }]} resizeMode="contain" />
            ) : (
              <View style={styles.previewFallback}>
                <Text style={{ fontSize: 46 }}>🎟️</Text>
              </View>
            )}
            {(() => {
              const mods = ['f', 'c', 'i', 't']
                .filter((k) => previewAud.mods && previewAud.mods[k])
                .map((k) => `${previewAud.mods[k] > 0 ? '+' : ''}${previewAud.mods[k]}${k.toUpperCase()}`)
                .join('  ');
              return mods ? <Text style={styles.previewDesc}>{mods}</Text> : null;
            })()}
            <Text style={styles.previewHint}>TOQUE PARA FECHAR</Text>
          </View>
        </Pressable>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 90,
    backgroundColor: '#07040a',
  },
  body: {
    flex: 1,
  },
  panelsArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 10,
    overflow: 'hidden',
  },
  panelsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelHolder: {
    alignItems: 'stretch',
  },
  redTint: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 16,
    backgroundColor: '#ff1a1a',
  },
  sabReveal: {
    position: 'absolute',
    top: '30%',
    left: 4,
    right: 4,
    alignItems: 'center',
    zIndex: 12,
  },
  sabRevealKicker: {
    color: '#c9a9ff',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 4,
  },
  sabRevealCard: {
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#b07cff',
    backgroundColor: 'rgba(14,6,20,0.97)',
    maxWidth: '100%',
    shadowColor: '#b07cff',
    shadowOpacity: 0.6,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    elevation: 10,
  },
  sabRevealImg: {
    width: 58,
    height: 78,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    marginBottom: 6,
  },
  sabRevealName: {
    color: '#f3e9dc',
    fontSize: 12,
    fontWeight: '900',
    textAlign: 'center',
  },
  sabRevealOwner: {
    color: '#c9a9ff',
    fontSize: 9,
    fontWeight: '700',
    marginTop: 2,
  },
  audRemoved: {
    position: 'absolute',
    top: '50%',
    marginTop: -28,
    left: 6,
    right: 6,
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#e05a5a',
    backgroundColor: 'rgba(10,4,8,0.94)',
    zIndex: 9,
    shadowColor: '#e05a5a',
    shadowOpacity: 0.5,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    elevation: 9,
  },
  audRemovedKicker: {
    color: '#ff8a8a',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.6,
    marginBottom: 3,
  },
  audRemovedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
  },
  audRemovedThumb: {
    width: 24,
    height: 32,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    marginRight: 6,
  },
  audRemovedName: {
    color: '#f3e9dc',
    fontSize: 11,
    fontWeight: '800',
    flexShrink: 1,
  },
  resultBanner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingTop: 14,
    paddingBottom: 10,
    backgroundColor: 'rgba(8,4,8,0.62)',
    zIndex: 60,
  },
  resultKicker: {
    color: '#c9a227',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 3,
    marginBottom: 2,
  },
  resultTitle: {
    color: '#ffd166',
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.9)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  resultSub: {
    color: '#cfc6b8',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.5,
    marginTop: 2,
  },
  previewLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(4,2,6,0.86)',
    padding: 20,
    zIndex: 90,
  },
  previewCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,209,102,0.5)',
    backgroundColor: '#160c1c',
    padding: 16,
    alignItems: 'center',
  },
  previewKicker: {
    color: '#c9a227',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2.5,
    marginBottom: 4,
  },
  previewName: {
    color: '#ffe9b0',
    fontSize: 19,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 10,
  },
  previewImage: {
    width: '100%',
    borderRadius: 12,
    backgroundColor: '#0b0710',
  },
  previewFallback: {
    width: '100%',
    height: 180,
    borderRadius: 12,
    backgroundColor: '#0b0710',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewDesc: {
    color: '#d8cfc2',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 12,
  },
  previewHint: {
    color: '#8e8578',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.6,
    marginTop: 14,
  },
  dock: {
    alignItems: 'stretch',
  },
  dockBottom: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(227,179,65,0.30)',
    backgroundColor: 'rgba(6,3,9,0.92)',
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 16,
    alignItems: 'center',
  },
  diceWrap: {
    alignItems: 'center',
    marginBottom: 10,
    width: '100%',
    maxWidth: 620,
  },
  die: {
    width: 56,
    height: 56,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e3b341',
    backgroundColor: '#1a0f1e',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#e3b341',
    shadowOpacity: 0.55,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  dieActive: {
    borderColor: '#fff3b0',
    backgroundColor: '#3a2410',
    shadowOpacity: 0.9,
  },
  dieNum: {
    color: '#ffd166',
    fontSize: 26,
    fontWeight: '900',
    lineHeight: 30,
  },
  diceCaption: {
    color: '#cfc6b8',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 7,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    maxWidth: 620,
  },
  btn: {
    flexGrow: 1,
    flexBasis: 130,
    maxWidth: 260,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(227,179,65,0.6)',
    backgroundColor: 'rgba(24,14,28,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimary: {
    backgroundColor: '#e3b341',
    borderColor: '#ffe28a',
  },
  btnAccent: {
    borderColor: '#4ade80',
  },
  btnDanger: {
    borderColor: '#ff6b6b',
  },
  btnPurple: {
    borderColor: '#c084fc',
  },
  btnText: {
    color: '#ffe9b0',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  btnTextPrimary: {
    color: '#2a1400',
  },
  status: {
    color: '#9a8f7a',
    fontSize: 12,
    fontStyle: 'italic',
    textAlign: 'center',
    flexBasis: '100%',
  },
  titleWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  kicker: {
    color: '#c9a227',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 4,
    marginBottom: 6,
  },
  title: {
    color: '#ffd166',
    fontWeight: '900',
    letterSpacing: 8,
    textAlign: 'center',
    textShadowColor: 'rgba(255,45,45,0.85)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 18,
  },
  titleLine: {
    width: 170,
    height: 2,
    backgroundColor: '#c9a227',
    marginVertical: 10,
    opacity: 0.85,
  },
  subtitle: {
    color: '#9a8f7a',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 3,
  },
  midDieWrap: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  skipLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 26,
    zIndex: 40,
  },
  skipText: {
    color: 'rgba(255,230,170,0.55)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2.5,
  },
});

export default CombatArena;
