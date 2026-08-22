import React from 'react';
import { View, Text, Image, StyleSheet, Dimensions } from 'react-native';
import { S, V } from '../utils/responsive';

const ATTR_ICONS = {
  f: require('../../assets/game/atributo_fama.png'),
  c: require('../../assets/game/atributo_carisma.png'),
  i: require('../../assets/game/atributo_improviso.png'),
  t: require('../../assets/game/atributo_tecnica.png'),
};

const getAttrMods = (attributes) => {
  const f = attributes?.bonusF ?? attributes?.fame ?? attributes?.f ?? 0;
  const c = attributes?.bonusC ?? attributes?.charisma ?? attributes?.c ?? 0;
  const i = attributes?.bonusI ?? attributes?.improv ?? attributes?.i ?? 0;
  const t = attributes?.bonusT ?? attributes?.technique ?? attributes?.t ?? 0;
  return [{ k: 'f', v: f }, { k: 'c', v: c }, { k: 'i', v: i }, { k: 't', v: t }].filter(m => m.v !== 0);
};

const chunkMods = (arr, n) => {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
};

const ModsGrid = ({ mods, rowStyle, cellStyle, iconStyle, valStyle }) => {
  const rows = chunkMods(mods, 2);
  return (
    <View style={cs.compModsWrap}>
      {rows.map((row, ri) => (
        <View key={ri} style={rowStyle}>
          {row.map(m => (
            <View key={m.k} style={cellStyle}>
              <Image source={ATTR_ICONS[m.k]} style={iconStyle} />
              <Text style={[valStyle, { color: m.v > 0 ? '#4ade80' : '#f44' }]}>{m.v > 0 ? '+' : ''}{m.v}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
};
const { height: SH, width: SW } = Dimensions.get('window');

const CARD_H = Math.round(SH * 0.15);
const CARD_W = Math.round(CARD_H / 1.55);
const STAGE_H = Math.round(SH * 0.22);
const STAGE_W = Math.round(STAGE_H / 1.55);
const TINY_H = Math.round(SH * 0.10);

// Proporção de carta TCG (63.5 x 88.9 mm ≈ 1:1.4): a largura deriva da altura
// para nunca distorcer para formato quadrado em telas largas.
const FULL_CARD_RATIO = 1.4;
const FULL_CARD_H = V(169);
const FULL_CARD_W = Math.round(FULL_CARD_H / FULL_CARD_RATIO);

const Card = ({ title, type, description, attributes, heroClass, compact, tiny, audBonuses, image, scale = 1 }) => {
  const isHero = type === 'Hero' || type === 0 || type === 'hero';
  const isPublic = type === 'Public' || type === 1 || type === 'Audience' || type === 'audience';
  const isEvent = !isHero && !isPublic;

  // ── Tiny mode (events in hand, minimal) ──
  if (tiny) {
    const tinyMods = getAttrMods(attributes);
    const tw = Math.round(Math.max(24, CARD_W * scale));
    const th = Math.round(TINY_H * scale);
    return (
      <View style={[cs.tinyCard, { width: tw, height: th, backgroundColor: '#2a1a1a', borderColor: '#8a3a3a' }]}>
        {image && (
          <Image source={image} style={cs.tinyImage} resizeMode="cover" />
        )}
        <Text style={cs.tinyName} numberOfLines={1}>{title}</Text>
        <Text style={cs.tinyType}>🎭</Text>
        {tinyMods.length > 0 && (
          <ModsGrid mods={tinyMods} rowStyle={cs.tinyAttrRow} cellStyle={cs.tinyAttrCell} iconStyle={cs.tinyAttrIcon} valStyle={cs.tinyAttrVal} />
        )}
        {description ? <Text style={cs.tinyDesc} numberOfLines={1}>{description}</Text> : null}
      </View>
    );
  }

  // ── Compact mode (hand / stage display) ──
  if (compact) {
    const cw = (isHero || isPublic ? STAGE_W : CARD_W) * scale;
    const ch = (isHero || isPublic ? STAGE_H : CARD_H) * scale;
    const typeBg = isHero ? '#3a2a20' : isPublic ? '#1a1a2a' : '#2a1a1a';
    const typeBorder = isHero ? '#8a7a5a' : isPublic ? '#3a5a9a' : '#8a3a3a';
    const typeLabel = isHero
      ? (heroClass || (attributes?.classDisplay || attributes?.clss || 'Hero'))
      : isPublic ? '🎟️' : '🎭';
    const nameFs = 13;
    const typeFs = 10;
    const statFs = 15;
    const modFs = 12;
    const descFs = 10;
    return (
      <View style={[cs.compact, { width: cw, height: ch, backgroundColor: typeBg, borderColor: typeBorder }]}>
        {/* Middle art with name overlay */}
        <View style={cs.compMid}>
          {image ? (
            <Image source={image} style={cs.compImage} resizeMode="cover" />
          ) : null}
          {/* Name overlay on top of image */}
          <View style={cs.compNameOverlay}>
            <View style={cs.compNameWrap}>
              <Text style={[cs.compNameText, { fontSize: nameFs }]} numberOfLines={1}>{title}</Text>
            </View>
          </View>
        </View>
        {/* Bottom content */}
        <View style={[cs.compBottom, { paddingVertical: isHero ? 6 : 4 }]}>
          {isHero && (() => {
            const f = attributes?.fame ?? attributes?.f ?? 0;
            const c = attributes?.charisma ?? attributes?.c ?? 0;
            const i = attributes?.improv ?? attributes?.i ?? 0;
            const t = attributes?.technique ?? attributes?.t ?? 0;
            return (
              <View style={cs.compBotRow}>
                {[
                  { key: 'f', val: f, color: '#ffd700', img: require('../../assets/game/atributo_fama.png') },
                  { key: 'c', val: c, color: '#c084fc', img: require('../../assets/game/atributo_carisma.png') },
                  { key: 'i', val: i, color: '#60a5fa', img: require('../../assets/game/atributo_improviso.png') },
                  { key: 't', val: t, color: '#94a3b8', img: require('../../assets/game/atributo_tecnica.png') },
                ].map(({ key, val, color, img }) => {
                  const bonus = audBonuses?.[key] || 0;
                  return (
                    <View key={key} style={cs.compStatCell}>
                      <Image source={img} style={cs.compAttrIcon} />
                      <Text style={[cs.compStat, { fontSize: statFs, color }]}>{val}</Text>
                      {bonus !== 0 && (
                        <Text style={[cs.compAudBonus, { color: bonus > 0 ? '#4ade80' : '#ff4444' }]}>{bonus > 0 ? '+' : ''}{bonus}</Text>
                      )}
                    </View>
                  );
                })}
              </View>
            );
          })()}
          {isPublic && (() => {
            const mods = getAttrMods(attributes);
            return mods.length > 0 ? (
              <ModsGrid mods={mods} rowStyle={cs.compBotRow} cellStyle={cs.compStatCell} iconStyle={cs.compAttrIcon} valStyle={[cs.compMod, { fontSize: modFs }]} />
            ) : <Text style={[cs.compNoBonus, { fontSize: isHero ? 11 : 9 }]}>—</Text>;
          })()}
          {isEvent && (
            <Text style={[cs.compDesc, { fontSize: descFs }]} numberOfLines={1}>{description || '—'}</Text>
          )}
        </View>
      </View>
    );
  }

  // ── Full-size card (117x169) ──
  // All types share: name top → type → middle art area → bottom content
  const typeBg = isHero ? '#3a2a20' : isPublic ? '#1a1a2a' : '#2a1a1a';
  const typeBorder = isHero ? '#8a7a5a' : isPublic ? '#3a5a9a' : '#8a3a3a';

  return (
    <View style={[cs.card, { backgroundColor: typeBg, borderColor: typeBorder }]}>
      {/* Arte do card: imagem cobrindo o card inteiro, por trás */}
      {image && (
        <Image source={image} style={cs.cardImage} resizeMode="cover" />
      )}
      <View style={cs.cardShade} />

      {/* Nome por cima da imagem */}
      <View style={cs.cardNameOverlay}>
        <Text style={cs.cardName} numberOfLines={1}>{title || '?'}</Text>
      </View>

      {/* Conteúdo inferior (atributos/efeito) por cima da imagem */}
      <View style={cs.cardBody}>
      {isHero && (() => {
        const f = attributes?.fame ?? attributes?.f ?? 0;
        const c = attributes?.charisma ?? attributes?.c ?? 0;
        const i = attributes?.improv ?? attributes?.i ?? 0;
        const t = attributes?.technique ?? attributes?.t ?? 0;
        const val = { f, c, i, t };
        const color = { f: '#ffd700', c: '#c084fc', i: '#60a5fa', t: '#94a3b8' };
        return (
          <View style={cs.compModsWrap}>
            {[['f','c'],['i','t']].map((row, ri) => (
              <View key={ri} style={cs.bottomRow}>
                {row.map(k => (
                  <View key={k} style={cs.statCell}>
                    <Image source={ATTR_ICONS[k]} style={cs.statIcon} />
                    <Text style={[cs.statVal, { color: color[k] }]}>{val[k]}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        );
      })()}

      {isPublic && (() => {
        const mods = getAttrMods(attributes);
        return mods.length > 0 ? (
          <ModsGrid mods={mods} rowStyle={cs.bottomRow} cellStyle={cs.statCell} iconStyle={cs.statIcon} valStyle={cs.bonusMod} />
        ) : <View style={cs.bottomRow}><Text style={{ color: '#888', fontSize: 10, fontStyle: 'italic' }}>sem bônus</Text></View>;
      })()}

      {isEvent && (() => {
        const mods = getAttrMods(attributes);
        return mods.length > 0 ? (
          <ModsGrid mods={mods} rowStyle={cs.bottomRow} cellStyle={cs.statCell} iconStyle={cs.statIcon} valStyle={cs.bonusMod} />
        ) : (
          <View style={cs.bottomRow}>
            <Text style={cs.eventDesc} numberOfLines={2}>{description || '—'}</Text>
          </View>
        );
      })()}
      </View>
    </View>
  );
};

const cs = StyleSheet.create({
  card: {
    width: FULL_CARD_W, height: FULL_CARD_H,
    borderRadius: Math.round(FULL_CARD_W * 0.05), borderWidth: 2,
    overflow: 'hidden',
    flexDirection: 'column',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
  },

  middle: { flex: 1, overflow: 'hidden' },

  cardImage: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', filter: [{ contrast: 1.3 }, { saturate: 1.45 }, { brightness: 1.06 }] },
  cardShade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.06)' },
  cardNameOverlay: { position: 'absolute', top: 6, left: 6, right: 6, zIndex: 10 },
  cardBody: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 9 },
  cardName: {
    color: '#ffd700', fontWeight: 'bold', fontSize: 13,
    textAlign: 'center', letterSpacing: 0.5,
    textShadowColor: '#000', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3,
    backgroundColor: 'rgba(0,0,0,0.72)', paddingVertical: 2, paddingHorizontal: 4, borderRadius: 4,
  },

  bottomRow: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 3,
    paddingVertical: 4, paddingHorizontal: 2,
    backgroundColor: 'rgba(0,0,0,0.65)', minHeight: 26, flexWrap: 'wrap',
  },

  statCell: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 3, paddingVertical: 1, paddingHorizontal: 3 },
  statVal: { fontSize: 14, fontWeight: 'bold' },
  statIcon: { width: 16, height: 16, resizeMode: 'contain' },
  bonusMod: { fontSize: 12, fontWeight: 'bold', paddingHorizontal: 4 },
  eventDesc: { color: '#c4b5fd', fontSize: 10, textAlign: 'center', fontStyle: 'italic' },

  // Tiny cards (events in hand)
  tinyCard: {
    width: CARD_W, height: TINY_H,
    borderWidth: 1.5, borderColor: '#8a3a3a',
    borderRadius: 4, overflow: 'hidden',
    backgroundColor: '#2a1a1a',
    padding: 3,
  },
  tinyImage: { width: '100%', height: '100%', opacity: 0.6, filter: [{ contrast: 1.25 }, { saturate: 1.4 }] },
  tinyName: { color: '#ffd700', fontWeight: 'bold', fontSize: 9, textAlign: 'center' },
  tinyType: { color: '#aaa', fontSize: 8, textAlign: 'center' },
  tinyAttrRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4, marginTop: 1, flexWrap: 'wrap' },
  tinyAttrCell: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  tinyAttrIcon: { width: 10, height: 10, resizeMode: 'contain' },
  tinyAttrVal: { fontSize: 8, fontWeight: 'bold' },
  tinyDesc: { color: '#c4b5fd', fontSize: 7, textAlign: 'center', fontStyle: 'italic' },

  // Compact cards (dimensions set inline from screen %)
  compact: {
    borderWidth: 2, borderRadius: 8,
    overflow: 'hidden', flexDirection: 'column',
  },
  compNameWrap: { backgroundColor: 'rgba(0,0,0,0.72)', paddingVertical: 2, paddingHorizontal: 4, borderRadius: 4 },
  compNameText: { color: '#ffd700', fontWeight: 'bold', textAlign: 'center' },
  compNameOverlay: { position: 'absolute', top: 4, left: 4, right: 4, zIndex: 10 },
  compMid: { flex: 1, paddingTop: 6 },
  compImage: { width: '100%', height: '100%', filter: [{ contrast: 1.25 }, { saturate: 1.4 }, { brightness: 1.05 }] },
  compBottom: {
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 6,
    alignItems: 'center', justifyContent: 'center',
  },
  compBotRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 },
  compModsWrap: { alignItems: 'center', justifyContent: 'center' },
  compStatCell: { flexDirection: 'column', alignItems: 'center', gap: 0 },
  compStat: { fontWeight: 'bold' },
  compAttrIcon: { width: 13, height: 13, resizeMode: 'contain' },
  compAudBonus: { fontSize: 9, fontWeight: 'bold' },
  compMod: { fontWeight: 'bold' },
  compNoBonus: { color: '#666', fontStyle: 'italic' },
  compDesc: { color: '#c4b5fd', textAlign: 'center', fontStyle: 'italic' },
});

export default Card;
