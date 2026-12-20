import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView, Image, Platform, useWindowDimensions } from 'react-native';
import { S, V, WIDE_CONTENT } from '../utils/responsive';
import { startTutorial } from '../utils/tutorialDeck';
import ZoomableImage from '../components/ZoomableImage';

const InstructionsScreen = ({ navigation }) => {
  const [showInstructions, setShowInstructions] = useState(false);
  const [zoomVisible, setZoomVisible] = useState(false);
  const { width } = useWindowDimensions();
  // Imagem-guia (1600x2200) dimensionada pela largura disponível, sem distorcer.
  const guideW = Math.min(640, width - S(40));
  const guideH = Math.round(guideW * (2200 / 1600));
  // Em telas muito estreitas as cartas ficam mais curtas para caber melhor.
  const pathAspect = width < 380 ? 0.9 : 0.68;


  const isWeb = Platform.OS === 'web';

  // Carta grande de escolha de caminho.
  const PathCard = ({ title, art, icon, active, onPress }) => (
    <Pressable
      onPress={onPress}
      style={({ hovered, pressed }) => [
        styles.pathCard,
        { aspectRatio: pathAspect },
        active && styles.pathCardActive,
        (hovered || pressed) && styles.pathCardHover,
        isWeb && { transitionDuration: '150ms' },
      ]}
    >
      <View style={styles.pathArtWrap}>
        <Image source={art} style={styles.pathArt} resizeMode="contain" />
      </View>
      <View style={styles.pathFooter}>
        <Image source={icon} style={styles.pathIcon} resizeMode="contain" />
        <Text style={styles.pathTitle}>{title}</Text>
      </View>
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Escolha de caminho: duas cartas grandes */}
        <View style={styles.pathRow}>
          <PathCard
            title="INSTRUÇÕES"
            art={require('../../assets/img/cards/c_recorte/mimico_silencio.png')}
            icon={require('../../assets/img/icon_mime.png')}
            active={showInstructions}
            onPress={() => setShowInstructions(!showInstructions)}
          />
          <PathCard
            title="TUTORIAL"
            art={require('../../assets/img/cards/c_recorte/palhaço_malabares.png')}
            icon={require('../../assets/img/icon_palhaco.png')}
            onPress={() => startTutorial(navigation)}
          />
        </View>

        {/* Conteúdo das instruções: imagem-guia (toque para ampliar) */}
        {showInstructions && (
          <View style={styles.instructionsContainer}>
            <Pressable onPress={() => setZoomVisible(true)}>
              <Image
                source={require('../../assets/vaud_tcg_tutorial.png')}
                style={[styles.instructionsImage, { width: guideW, height: guideH }]}
                resizeMode="contain"
              />
            </Pressable>
            <Text style={styles.zoomHint}>Toque na imagem para ampliar</Text>
          </View>
        )}
        <ZoomableImage
          visible={zoomVisible}
          source={require('../../assets/vaud_tcg_tutorial.png')}
          aspectRatio={1600 / 2200}
          onClose={() => setZoomVisible(false)}
        />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#07040a',
  },
  scroll: {
    padding: S(20),
    alignItems: 'center',
    ...(WIDE_CONTENT || {}),
  },
  pathRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: S(16),
    width: '100%',
    maxWidth: 640,
    marginBottom: V(28),
  },
  pathCard: {
    flex: 1,
    maxWidth: 280,
    aspectRatio: 0.68,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#e3b341',
    backgroundColor: 'rgba(227,179,65,0.10)',
    overflow: 'hidden',
  },
  pathCardActive: {
    backgroundColor: 'rgba(227,179,65,0.22)',
    borderColor: '#ffd166',
  },
  pathCardHover: {
    borderColor: '#ff8c00',
    boxShadow: '0 0 16px rgba(255,140,0,0.8)',
  },
  pathArtWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: V(10),
  },
  pathArt: {
    width: '90%',
    height: '90%',
  },
  pathFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: S(6),
    paddingVertical: V(10),
    borderTopWidth: 1,
    borderTopColor: 'rgba(227,179,65,0.4)',
  },
  pathIcon: {
    width: S(22),
    height: S(22),
  },
  pathTitle: {
    color: '#e3b341',
    fontWeight: '800',
    fontSize: S(13),
    letterSpacing: 1.5,
  },

  instructionsContainer: {
    width: '100%',
    maxWidth: 640,
    alignItems: 'center',
    paddingVertical: V(8),
  },
  instructionsImage: {
    borderRadius: 12,
  },
  zoomHint: {
    color: 'rgba(227,179,65,0.7)',
    fontSize: S(11),
    marginTop: V(6),
    letterSpacing: 0.5,
  },
});

export default InstructionsScreen;
