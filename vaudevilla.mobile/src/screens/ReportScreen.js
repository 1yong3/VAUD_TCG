import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../theme/theme';
import { S, V, WIDE_CONTENT } from '../utils/responsive';

const ReportScreen = ({ route, navigation }) => {
  const result = route.params || {};
  const isWinner = result.won === true || result.winner === 'Player 1';

  return (
    <LinearGradient colors={[COLORS.background, COLORS.surface]} style={styles.container}>

      {/* Cortinas Superiores */}
      <View style={styles.curtainTop} />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.board}>
           <Text style={styles.title}>VEREDITO DA CRÍTICA</Text>

           <View style={styles.resultBox}>
              <Text style={styles.mainResult}>{isWinner ? 'ESPETÁCULO ACLAMADO!' : 'UM FIASCO TOTAL...'}</Text>
              <Text style={styles.icon}>{isWinner ? '🏆' : '🍅'}</Text>
           </View>

           <View style={styles.statsRow}>
              <View style={styles.statCol}>
                 <Text style={styles.statLabel}>APLAUSOS</Text>
                  <Text style={[styles.statValue, { color: COLORS.secondary }]}>{result.p1Score || result.p1Applause || 0}</Text>
               </View>
               <View style={styles.statCol}>
                  <Text style={styles.statLabel}>VAIAS</Text>
                  <Text style={[styles.statValue, { color: COLORS.danger }]}>{result.p1Boo || 0}</Text>
              </View>
           </View>

           <Text style={styles.newsText}>
              {isWinner
                 ? "Os jornais da manhã só falam sobre a genialidade da sua trupe. Os rivais estão arruinados."
                 : "A plateia exigiu o dinheiro de volta. Você terá que ensaiar muito antes da próxima apresentação."}
           </Text>
        </View>

        <TouchableOpacity style={styles.homeBtn} onPress={() => navigation.popToTop()}>
          <Text style={styles.homeBtnText}>VOLTAR AOS ENSAIOS</Text>
        </TouchableOpacity>
      </ScrollView>

    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: S(20), paddingVertical: V(24), ...(WIDE_CONTENT || {}) },
  curtainTop: { position: 'absolute', top: 0, left: 0, right: 0, height: V(36), backgroundColor: COLORS.primary, borderBottomWidth: 3, borderBottomColor: COLORS.secondary, borderBottomLeftRadius: 50, borderBottomRightRadius: 50, elevation: 10 },

  board: { backgroundColor: 'rgba(0,0,0,0.6)', padding: V(16), borderRadius: 10, borderWidth: 3, borderColor: COLORS.secondary, alignItems: 'center' },
  title: { fontSize: S(22), color: COLORS.secondary, fontWeight: 'bold', fontFamily: 'serif', letterSpacing: 2, marginBottom: V(18), textAlign: 'center' },

  resultBox: { alignItems: 'center', marginBottom: V(24) },
  mainResult: { fontSize: S(18), color: '#fff', fontWeight: 'bold', letterSpacing: 1, textAlign: 'center' },
  icon: { fontSize: S(56), marginTop: V(6) },

  statsRow: { flexDirection: 'row', justifyContent: 'space-around', width: '100%', marginBottom: V(24), borderTopWidth: 1, borderBottomWidth: 1, borderColor: 'rgba(197, 160, 89, 0.3)', paddingVertical: V(12) },
  statCol: { alignItems: 'center', flex: 1 },
  statLabel: { color: COLORS.accent, fontSize: S(12), fontWeight: 'bold', letterSpacing: 1, marginBottom: 5 },
  statValue: { fontSize: S(30), fontWeight: 'bold' },

  newsText: { color: '#ccc', textAlign: 'center', fontStyle: 'italic', fontSize: S(13), paddingHorizontal: S(6) },

  homeBtn: { backgroundColor: COLORS.primary, padding: V(16), borderRadius: 10, alignItems: 'center', marginTop: V(28), elevation: 5, borderWidth: 2, borderColor: COLORS.secondary },
  homeBtnText: { color: COLORS.secondary, fontWeight: 'bold', fontSize: S(15), letterSpacing: 1, fontFamily: 'serif' }
});

export default ReportScreen;