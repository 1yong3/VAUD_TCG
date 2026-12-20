import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ActivityIndicator,
  Alert, TextInput, ScrollView
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS } from '../theme/theme';
import { S, V, WIDE_CONTENT } from '../utils/responsive';
import {
  createRoom,
  joinRoomByCode,
  leaveRoom,
  startMatch,
  getRoomPlayers,
  subscribeRoom,
} from '../services/supabase/rooms';

const EQUIPPED_DECK_KEY = '@vaudevilla:equipped_deck';

const LobbyScreen = ({ navigation, route }) => {
  const [status, setStatus] = useState('Conectando ao Teatro...');
  const [inRoom, setInRoom] = useState(false);
  const [myRoomId, setMyRoomId] = useState(null);
  const [myRoomCode, setMyRoomCode] = useState(null);
  const [joinCode, setJoinCode] = useState('');
  const [deckCards, setDeckCards] = useState([]);
  const [players, setPlayers] = useState([]);
  const [isHost, setIsHost] = useState(false);
  const [loading, setLoading] = useState(false);

  const roomRef = useRef(null);
  const channelRef = useRef(null);
  const navigatedRef = useRef(false);
  const { userId } = route.params || {};

  useEffect(() => {
    AsyncStorage.getItem(EQUIPPED_DECK_KEY)
      .then((saved) => {
        if (!saved) return;
        const eq = JSON.parse(saved);
        const typeMap = { 0: 'Hero', 1: 'Public', 2: 'Sabotage' };
        setDeckCards((eq.cards || []).map(c => ({
          ...c,
          _type: typeMap[c.type] || c._type || c.type || 'Hero',
        })));
      })
      .catch(() => {});

    return () => {
      if (channelRef.current) {
        channelRef.current.unsubscribe();
        channelRef.current = null;
      }
    };
  }, []);

  const navigateToPreGame = () => {
    if (navigatedRef.current || !roomRef.current) return;

    navigatedRef.current = true;

    navigation.replace('PreGame', {
      mode: 'Multiplayer',
      matchId: roomRef.current.id,
      opponent: players.find(p => p.jogador_id !== userId)?.apelido || 'Rival',
      userId,
      deckCards,
      playerIdx: isHost ? 0 : 1,
    });
  };

  const watchRoom = async (roomId) => {
    if (channelRef.current) {
      await channelRef.current.unsubscribe();
    }

    const channel = await subscribeRoom(roomId, {
      onPlayers: (updatedPlayers) => {
        setPlayers(updatedPlayers || []);
        if (updatedPlayers?.length === 2) {
          setStatus('Dois artistas no palco! Prontos para jogar.');
        }
      },
         onRoom: (room) => {
          if (room?.status === 'em_andamento') {
            setStatus('A partida vai começar!');
            navigateToPreGame();
          }
        },
      onStatus: (channelStatus) => {
        if (channelStatus === 'CHANNEL_ERROR' || channelStatus === 'TIMED_OUT') {
          setStatus('Falha na atualização da sala. Verifique sua conexão.');
        }
      },
    });

    channelRef.current = channel;

    const currentPlayers = await getRoomPlayers(roomId);
    setPlayers(currentPlayers || []);

    return channel;
  };

  const handleCreateRoom = async () => {
    if (loading) return;
    setLoading(true);

    try {
      const room = await createRoom();

      roomRef.current = room;
      setMyRoomId(room.id);
      setMyRoomCode(room.codigo);
      setIsHost(true);
      setInRoom(true);
      setStatus('Aguardando um rival ter coragem...');

      await watchRoom(room.id);
    } catch (error) {
      Alert.alert('Erro ao criar sala', error.message || 'Não foi possível criar a sala.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinByCode = async () => {
    const code = joinCode.trim().toUpperCase();

    if (!code) {
      Alert.alert('Código vazio', 'Digite o código do palco do seu rival.');
      return;
    }

    if (loading) return;
    setLoading(true);

    try {
      const room = await joinRoomByCode(code);

      roomRef.current = room;
      setMyRoomId(room.id);
      setMyRoomCode(room.codigo);
      setIsHost(false);
      setInRoom(true);
      setStatus('Entrando no palco do rival...');

      await watchRoom(room.id);
    } catch (error) {
      Alert.alert('Não foi possível entrar', error.message || 'Verifique o código da sala.');
    } finally {
      setLoading(false);
    }
  };

  const handleStartMatch = async () => {
    if (!myRoomId || players.length !== 2 || !isHost || loading) return;

    setLoading(true);

    try {
      await startMatch(myRoomId);
      setStatus('Partida iniciada!');
      navigateToPreGame();
    } catch (error) {
      Alert.alert('Não foi possível iniciar', error.message || 'Verifique se há dois jogadores.');
    } finally {
      setLoading(false);
    }
  };

  const handleLeaveRoom = async () => {
    try {
      if (myRoomId) await leaveRoom(myRoomId);
    } catch (error) {
      console.warn('Erro ao sair da sala:', error.message);
    }

    if (channelRef.current) {
      await channelRef.current.unsubscribe();
      channelRef.current = null;
    }

    roomRef.current = null;
    navigatedRef.current = false;
    setInRoom(false);
    setMyRoomId(null);
    setMyRoomCode(null);
    setPlayers([]);
    setIsHost(false);
    setStatus('Conectado ao Teatro');
  };

  const handleBack = () => {
    if (inRoom) {
      Alert.alert(
        'Sair do palco?',
        'Você deseja sair desta sala?',
        [
          { text: 'Ficar', style: 'cancel' },
          { text: 'Sair', style: 'destructive', onPress: handleLeaveRoom },
        ]
      );
    } else {
      navigation.goBack();
    }
  };

  return (
    <LinearGradient colors={[COLORS.background, COLORS.surface]} style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>BILHETERIA MULTIPLAYER</Text>

        {!inRoom ? (
          <View style={styles.board}>
            <Text style={styles.status}>Conectado ao Teatro</Text>

            <TouchableOpacity
              style={styles.createBtn}
              onPress={handleCreateRoom}
              disabled={loading}
            >
              <Text style={styles.createText}>+ CRIAR MEU PRÓPRIO PALCO</Text>
            </TouchableOpacity>

            <Text style={styles.listTitle}>OU ENTRE PELO CÓDIGO:</Text>

            <View style={styles.codeRow}>
              <TextInput
                style={styles.codeInput}
                value={joinCode}
                onChangeText={setJoinCode}
                placeholder="CÓDIGO DO PALCO"
                placeholderTextColor="#888"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={6}
              />
              <TouchableOpacity
                style={styles.joinCodeBtn}
                onPress={handleJoinByCode}
                disabled={loading}
              >
                <Text style={styles.joinText}>ENTRAR</Text>
              </TouchableOpacity>
            </View>

            {loading && <ActivityIndicator color={COLORS.secondary} />}
          </View>
        ) : (
          <View style={styles.board}>
            <Text style={styles.icon}>🎭</Text>
            <Text style={styles.title}>SALA MULTIPLAYER</Text>
            <Text style={styles.status}>{status}</Text>

            {myRoomCode ? (
              <>
                <Text style={styles.codeLabel}>COMPARTILHE O CÓDIGO:</Text>
                <Text style={styles.codeBox}>{myRoomCode}</Text>
                <Text style={styles.codeHint}>Seu rival digita esse código para entrar.</Text>
              </>
            ) : null}

            <Text style={styles.listTitle}>ARTISTAS NO PALCO ({players.length}/2)</Text>

            {players.map((player, index) => (
              <View key={player.jogador_id} style={styles.playerItem}>
                <Text style={styles.roomName}>
                  {index === 0 ? '🎩 ' : '🎭 '}
                  {player.apelido}
                  {player.jogador_id === userId ? ' (Você)' : ''}
                </Text>
                <Text style={styles.joinText}>
                  {index === 0 ? 'ANFITRIÃO' : 'RIVAL'}
                </Text>
              </View>
            ))}

            {players.length < 2 && (
              <ActivityIndicator
                size="large"
                color={COLORS.secondary}
                style={{ marginTop: 20 }}
              />
            )}

            {isHost && (
              <TouchableOpacity
                style={[styles.createBtn, players.length !== 2 && styles.disabledBtn]}
                onPress={handleStartMatch}
                disabled={players.length !== 2 || loading}
              >
                <Text style={styles.createText}>
                  {loading ? 'INICIANDO...' : 'INICIAR PARTIDA'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        <TouchableOpacity style={styles.cancelBtn} onPress={handleBack}>
          <Text style={styles.cancelText}>VOLTAR AOS CORREDORES</Text>
        </TouchableOpacity>
      </ScrollView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: S(20), paddingVertical: V(24), flexGrow: 1, ...(WIDE_CONTENT || {}) },
  title: { fontSize: S(24), color: COLORS.secondary, fontWeight: 'bold', fontFamily: 'serif', letterSpacing: 2, marginBottom: V(15), textAlign: 'center' },
  board: { backgroundColor: 'rgba(0,0,0,0.7)', padding: V(18), borderRadius: 10, borderWidth: 2, borderColor: COLORS.secondary, alignItems: 'center', flex: 1 },
  icon: { fontSize: S(50), marginBottom: V(14) },
  status: { color: COLORS.accent, fontSize: S(16), textAlign: 'center', fontStyle: 'italic', marginBottom: V(16) },
  createBtn: { backgroundColor: COLORS.primary, padding: V(14), borderRadius: 8, width: '100%', alignItems: 'center', marginVertical: V(16), borderWidth: 1, borderColor: COLORS.secondary },
  createText: { color: COLORS.secondary, fontWeight: 'bold', letterSpacing: 1 },
  listTitle: { color: COLORS.secondary, alignSelf: 'flex-start', fontWeight: 'bold', marginBottom: V(8), marginTop: V(12) },
  codeRow: { flexDirection: 'row', width: '100%', marginBottom: V(16), gap: S(8) },
  codeInput: { flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: COLORS.secondary, borderRadius: 8, padding: V(11), color: '#fff', fontWeight: 'bold', letterSpacing: 3, fontSize: S(16), textAlign: 'center' },
  joinCodeBtn: { backgroundColor: COLORS.primary, paddingHorizontal: S(14), borderRadius: 8, justifyContent: 'center', borderWidth: 1, borderColor: COLORS.secondary },
  codeLabel: { color: COLORS.textMuted, fontSize: S(12), letterSpacing: 1 },
  codeBox: { fontSize: S(42), fontWeight: 'bold', color: COLORS.accent, letterSpacing: 8, paddingVertical: V(8), paddingHorizontal: S(18), borderWidth: 2, borderColor: COLORS.accent, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.05)', marginVertical: 6 },
  codeHint: { color: '#888', fontStyle: 'italic', fontSize: S(12), marginBottom: 4 },
  playerItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.surfaceHighlight, width: '100%', padding: V(14), borderRadius: 5, marginBottom: V(8), borderWidth: 1, borderColor: COLORS.surface },
  roomName: { color: '#fff', fontWeight: 'bold', flexShrink: 1, marginRight: S(8) },
  joinText: { color: COLORS.secondary, fontWeight: 'bold' },
  disabledBtn: { opacity: 0.4 },
  cancelBtn: { marginTop: V(24), backgroundColor: COLORS.surfaceHighlight, padding: V(14), borderRadius: 8, borderWidth: 1, borderColor: COLORS.danger, alignItems: 'center' },
  cancelText: { color: COLORS.danger, fontWeight: 'bold' },
});

export default LobbyScreen;
