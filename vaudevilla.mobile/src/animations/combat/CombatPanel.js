import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View, Text, Image, Pressable, StyleSheet, useWindowDimensions } from 'react-native';

const MOD_KEYS = ['f', 'c', 'i', 't'];
const MOD_LABELS = { f: 'F', c: 'C', i: 'I', t: 'T' };

const ATTR_IMG = {
  f: require('../../../assets/game/atributo_fama.png'),
  c: require('../../../assets/game/atributo_carisma.png'),
  i: require('../../../assets/game/atributo_improviso.png'),
  t: require('../../../assets/game/atributo_tecnica.png'),
};

// Símbolos de classe: palhaço = engrenagem, mágico = olho/triângulo, mímico = máscara.
const CLASS_ICON = {
  palhaco: require('../../../assets/game/icon_palhaco.png'),
  magico: require('../../../assets/game/icon_mage.png'),
  mimico: require('../../../assets/game/icon_mime.png'),
};

const modsText = (mods) =>
  MOD_KEYS.filter((key) => mods?.[key])
    .map((key) => `${mods[key] > 0 ? '+' : ''}${mods[key]}${MOD_LABELS[key]}`)
    .join(' ');

/**
 * Informação do deck exibida abaixo do nome do herói:
 * maxSize = tamanho máximo, left = cartas restantes, bought = cartas removidas.
 */
const DeckInfo = ({ deckInfo }) => {
  if (!deckInfo) return null;
  const d = deckInfo || {};
  const maxSize = d.maxSize !== undefined ? d.maxSize : 20;
  const left = d.left !== undefined ? d.left : 0;
  const bought = d.bought !== undefined ? d.bought : 0;
  const boughtText = bought > 0 ? `+${bought} removido` : '';
  const boughtPlural = bought > 1 ? 's' : '';
  return (
    <View style={styles.deckInfo}>
      <Text style={styles.deckInfoLabel}>Deck: {left}/{maxSize}</Text>
      {bought > 0 && (
        <Text style={styles.deckInfoBought}>{boughtText}{boughtPlural}</Text>
      )}
    </View>
  );
};
DeckInfo.defaultProps = { deckInfo: null };

/**
 * Painel de combate usado na intro, no confronto e no resultado.
 * Mostra: retrato grande do herói, atributos (com comparação), públicos
 * equipados e a sabotagem escolhida (com o nome).
 * É 100% visual: não conhece regras nem estado do jogo.
 */
const CombatPanel = ({ panel, side = 'a', width = 180, state = null, stats = null, chosenAttr = null, onPressSabotage = null, onPressAudience = null }) => {
  const { height: SH } = useWindowDimensions();

  // Brilho que varre o retrato (deixa o painel vivo, sem tocar em regras).
  const sheen = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sheen, { toValue: 1, duration: 1600, easing: Easing.linear, useNativeDriver: true }),
        Animated.delay(2200),
        Animated.timing(sheen, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [sheen]);

  if (!panel) return null;

  const accent = state === 'winner'
    ? '#4ade80'
    : state === 'loser'
      ? '#ff3b3b'
      : side === 'a' ? '#e3b341' : '#e05a5a';
  const accentSoft = side === 'a' ? 'rgba(227,179,65,0.14)' : 'rgba(224,90,90,0.14)';
  const fs = Math.max(9, Math.min(13, width * 0.05));
  // Ícone do atributo acompanha a largura do painel (nunca engole o número).
  const statIconSz = Math.round(Math.max(12, Math.min(39, width * 0.115)));
  const isShort = SH < 700;
  const veryShort = SH < 580;
  // Retrato grande: arte pura do herói (sem carta), em moldura quadrada.
  const hasArt = !!panel.hero?.art;
  const artRatio = hasArt ? 1 : 0.72;
  const maxHeroH = Math.max(veryShort ? 96 : 120, Math.min(300, SH * (isShort ? 0.24 : 0.30)));
  const innerW = width - 18;
  const heroImgH = Math.min(Math.round(innerW / artRatio), Math.round(maxHeroH));
  const heroImgW = Math.round(heroImgH * artRatio);
  const sheenX = sheen.interpolate({
    inputRange: [0, 1],
    outputRange: [-heroImgW, heroImgW],
  });
  const audiences = panel.audiences || [];
  const maxRows = veryShort ? 1 : isShort ? 2 : 4;
  const shownAud = audiences.slice(0, maxRows);
  const extraAud = Math.max(0, audiences.length - shownAud.length);
  const sab = panel.sabotage;

  // Símbolo da classe do herói (engrenagem / olho / máscara).
  const clsRaw = String(panel.hero?.clss || '').toLowerCase();
  const classKey = clsRaw.includes('palha')
    ? 'palhaco'
    : clsRaw.includes('mag') || clsRaw.includes('mág')
      ? 'magico'
      : clsRaw.includes('mim') || clsRaw.includes('mím')
        ? 'mimico'
        : null;
  const classIcon = classKey ? CLASS_ICON[classKey] : null;
  const badgeSize = Math.max(22, Math.min(40, Math.round(width * 0.17)));

  return (
    <View style={[styles.panel, { width, borderColor: accent, shadowColor: accent }]}>
      <View style={[styles.header, { borderColor: accent, backgroundColor: accentSoft }]}>
        <Text style={[styles.sideBadge, { color: accent, fontSize: Math.max(8, fs - 1) }]}>
          {side === 'a' ? 'ATOR A' : 'ATOR B'}
        </Text>
        <Text style={[styles.playerName, { fontSize: fs }]} numberOfLines={1}>
          {panel.playerName}
        </Text>
      </View>

      <View style={styles.heroWrap}>
        <View style={{ width: heroImgW, height: heroImgH }}>
          <View
            style={[
              styles.heroFrame,
              { width: '100%', height: '100%', borderColor: accent },
            ]}
          >
            {panel.hero?.art || panel.hero?.image ? (
              <Image
                source={panel.hero?.art || panel.hero?.image}
                style={styles.heroImg}
                resizeMode={hasArt ? 'cover' : 'contain'}
              />
            ) : (
              <View style={styles.heroFallback}>
                <Text style={{ fontSize: 40 }}>🦸</Text>
              </View>
            )}
            <Animated.View
              pointerEvents="none"
              style={[styles.sheen, { transform: [{ translateX: sheenX }, { rotate: '16deg' }] }]}
            />
            <View pointerEvents="none" style={styles.heroInnerRing} />
            <View style={styles.heroCaption}>
              <Text style={styles.heroName} numberOfLines={1}>
                {panel.hero?.name || 'Herói'}
              </Text>
              {!!panel.hero?.clss && (
                <Text style={[styles.heroClass, { color: accent }]} numberOfLines={1}>
                  {panel.hero.clss}
                </Text>
              )}
            </View>
            {panel.deckInfo && <DeckInfo deckInfo={panel.deckInfo} />}
          </View>

          {/* Símbolo da classe, encostado na lateral externa do retrato */}
          {classIcon && (
            <View
              pointerEvents="none"
              style={[
                styles.classBadge,
                {
                  width: badgeSize,
                  height: badgeSize,
                  borderRadius: badgeSize / 2,
                  borderColor: accent,
                  top: (heroImgH - badgeSize) / 2,
                },
                side === 'a'
                  ? { left: -Math.round(badgeSize * 0.35) }
                  : { right: -Math.round(badgeSize * 0.35) },
              ]}
            >
              <Image source={classIcon} style={styles.classBadgeIcon} resizeMode="contain" />
            </View>
          )}
        </View>
      </View>

      {stats && stats.length > 0 && (
        <View style={styles.statsRow}>
          {stats.map((stat) => {
            const isChosen = chosenAttr === stat.key;
            const color = !isChosen
              ? '#e6e1d8'
              : stat.total === stat.oppTotal
                ? '#facc15'
                : stat.total > stat.oppTotal ? '#4ade80' : '#ef4444';
            return (
              <View
                key={stat.key}
                style={[
                  styles.statCell,
                  width < 220 && { flexDirection: 'row', gap: 3 },
                  isChosen && { borderColor: color, backgroundColor: 'rgba(255,255,255,0.07)' },
                ]}
              >
                <Image source={ATTR_IMG[stat.key]} style={[styles.statIcon, { width: statIconSz, height: statIconSz }]} resizeMode="contain" />
                <Text style={[styles.statVal, { color, fontSize: fs + 2 }]}>{stat.total}</Text>
                {stat.fx ? (
                  <Text
                    style={[
                      styles.statFx,
                      { fontSize: Math.max(6, fs - 2), color: stat.fx > 0 ? '#4ade80' : '#ff6b6b' },
                    ]}
                  >
                    {stat.fx > 0 ? '+' : ''}{stat.fx}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
      )}

      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { fontSize: Math.max(8, fs - 1) }]}>
          PÚBLICO · {audiences.length}
        </Text>
        {shownAud.length === 0 ? (
          <Text style={[styles.empty, { fontSize: fs }]}>Sem público equipado</Text>
        ) : (
          shownAud.map((aud, i) => {
            const mods = modsText(aud.mods);
            return (
              <Pressable
                key={`${aud.id || 'aud'}-${i}`}
                disabled={!onPressAudience}
                onPress={() => onPressAudience && onPressAudience(aud)}
                style={({ pressed }) => [styles.audRow, pressed && { opacity: 0.7 }]}
              >
                {aud.image ? (
                  <Image source={aud.image} style={styles.audThumb} resizeMode="cover" />
                ) : (
                  <Text style={styles.audIcon}>🎟️</Text>
                )}
                <Text
                  style={[styles.audName, { fontSize: fs }, aud.inactive && styles.audInactive]}
                  numberOfLines={1}
                >
                  {aud.name}
                </Text>
                {mods ? (
                  <Text style={[styles.audMods, { fontSize: Math.max(7, fs - 1) }]}>{mods}</Text>
                ) : null}
              </Pressable>
            );
          })
        )}
        {extraAud > 0 && (
          <Text style={[styles.extraAud, { fontSize: Math.max(7, fs - 1) }]}>
            +{extraAud} público(s)
          </Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { fontSize: Math.max(8, fs - 1) }]}>
          SABOTAGEM USADA
        </Text>
        {sab ? (
          <Pressable
            disabled={!onPressSabotage}
            onPress={onPressSabotage}
            style={({ pressed }) => [styles.sabWrap, pressed && { opacity: 0.7 }]}
          >
            {sab.image ? (
              <Image source={sab.image} style={styles.sabThumb} resizeMode="cover" />
            ) : (
              <View style={styles.sabFallback}>
                <Text style={styles.sabFallbackIcon}>🎭</Text>
              </View>
            )}
            <Text style={[styles.sabName, { fontSize: fs + 1 }]} numberOfLines={2}>
              {sab.name}
            </Text>
          </Pressable>
        ) : (
          <Text style={[styles.empty, { fontSize: fs }]}>Nenhuma sabotagem</Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    padding: 9,
    borderRadius: 16,
    borderWidth: 2,
    backgroundColor: 'rgba(16,10,20,0.96)',
    shadowOpacity: 0.55,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
    elevation: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8,
  },
  sideBadge: {
    fontWeight: '900',
    letterSpacing: 1,
  },
  playerName: {
    color: '#f5efe2',
    fontWeight: '700',
    flexShrink: 1,
    marginLeft: 6,
    textAlign: 'right',
  },
  heroWrap: {
    alignItems: 'center',
  },
  heroFrame: {
    borderRadius: 14,
    borderWidth: 3,
    overflow: 'hidden',
    backgroundColor: '#0b0710',
    shadowOpacity: 0.55,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  heroImg: {
    width: '100%',
    height: '100%',
  },
  heroFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#120a18',
  },
  heroInnerRing: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: 4,
    bottom: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  classBadge: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(10,6,14,0.96)',
    borderWidth: 2,
    padding: 3,
    zIndex: 6,
    shadowColor: '#000',
    shadowOpacity: 0.65,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
    elevation: 7,
  },
  classBadgeIcon: {
    width: '86%',
    height: '86%',
  },
  sheen: {
    position: 'absolute',
    top: -10,
    bottom: -10,
    left: 0,
    width: '38%',
    backgroundColor: 'rgba(255,255,255,0.13)',
  },
  heroCaption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 6,
    paddingTop: 4,
    paddingBottom: 4,
    backgroundColor: 'rgba(6,3,9,0.74)',
  },
  heroName: {
    color: '#f7f1e4',
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },
  heroClass: {
    fontSize: 8,
    fontWeight: '700',
    fontStyle: 'italic',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  deckInfo: {
    marginTop: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
  },
  deckInfoLabel: {
    color: '#c9a9ff',
    fontSize: 7,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  deckInfoBought: {
    color: '#ff7878',
    fontSize: 7,
    fontWeight: '700',
    marginLeft: 4,
  },
  statsRow: {
    flexDirection: 'row',
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
    minHeight: 22,
  },
  statIcon: {
    // Tamanho calculado pelo painel (bem visível sem esconder o número).
  },
  statVal: {
    fontWeight: '900',
  },
  statFx: {
    fontWeight: '800',
    marginTop: -1,
  },
  section: {
    marginTop: 8,
  },
  sectionLabel: {
    color: '#c9a227',
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 3,
  },
  empty: {
    color: '#8b8b8b',
    fontStyle: 'italic',
    paddingVertical: 2,
  },
  audRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  audThumb: {
    width: 16,
    height: 22,
    borderRadius: 3,
    marginRight: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  audIcon: {
    fontSize: 12,
    marginRight: 5,
  },
  audName: {
    flex: 1,
    color: '#e6e1d8',
  },
  audInactive: {
    opacity: 0.45,
    textDecorationLine: 'line-through',
  },
  audMods: {
    color: '#60a5fa',
    fontWeight: '700',
    marginLeft: 4,
  },
  extraAud: {
    color: '#8b8b8b',
    fontStyle: 'italic',
    marginTop: 2,
  },
  sabWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  sabThumb: {
    width: 46,
    height: 62,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#8a3a3a',
    marginRight: 8,
  },
  sabFallback: {
    width: 46,
    height: 62,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#8a3a3a',
    backgroundColor: '#2a1a1a',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  sabFallbackIcon: {
    fontSize: 20,
  },
  sabName: {
    flex: 1,
    color: '#ffb4b4',
    fontWeight: '800',
    lineHeight: 17,
  },
});

export default CombatPanel;
