import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, FlatList, Alert, TextInput, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS } from '../theme/theme';
import { signalRService } from '../services/SignalRService';
import { WS_URL } from '../config';
import { S, V, WIDE_CONTENT } from '../utils/responsive';

const EQUIPPED_DECK_KEY = '@vaudevilla:equipped_deck';

const LobbyScreen = ({ navigation, route }) => {
  const [rooms, setRooms] = useState([]);
  const [status, setStatus] = useState('Conectando ao Teatro...');
  const [inRoom, setInRoom] = useState(false);
  const [myRoomId, setMyRoomId] = useState(null);
  const [myRoomCode, setMyRoomCode] = useState(null);
  const [joinCode, setJoinCode] = useState('');
  const [deckCards, setDeckCards] = useState([]);
  const inRoomRef = useRef(false);
  const myRoomIdRef = useRef(null);
  const navigatedRef = useRef(false);
  const isHostRef = useRef(false);

  const { userId } = route.params || {};

  const navigateToPreGame = () => {
    if (navigatedRef.current || !myRoomIdRef.current) return;
    navigatedRef.current = true;
    navigation.replace('PreGame', {
      mode: 'Multiplayer', matchId: myRoomIdRef.current, opponent: 'Rival', userId, deckCards,
      playerIdx: isHostRef.current ? 0 : 1
    });
  };

  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(EQUIPPED_DECK_KEY);
        if (saved) {
          const eq = JSON.parse(saved);
          const typeMap = { 0: 'Hero', 1: 'Public', 2: 'Event' };
          const normalized = (eq.cards || []).map(c => ({
            ...c, _type: typeMap[c.type] || c._type || c.type || 'Hero'
          }));
          setDeckCards(normalized);
        }
      } catch (e) {}
    })();
  }, []);

  useEffect(() => {
    signalRService.onStatusChange((s) => {
      if (!inRoomRef.current) setStatus(s);
    });

    signalRService.startConnection(WS_URL);

    const timer = setTimeout(() => {
      setStatus('Buscando Palcos Disponíveis...');
      signalRService.getRooms().catch(() => {});
    }, 1500);

    signalRService.connection.on("RoomsUpdated", (availableRooms) => {
      setRooms(availableRooms);
      if (!inRoomRef.current) setStatus('Selecione ou Crie um Espetáculo');
    });

    signalRService.connection.on("RoomCreated", (roomId, roomCode) => {
      inRoomRef.current = true;
      isHostRef.current = true;
      myRoomIdRef.current = roomId;
      setInRoom(true);
      setMyRoomId(roomId);
      setMyRoomCode(roomCode);
      setStatus('Aguardando um rival ter coragem...');
    });

    signalRService.connection.on("ReceiveAction", (action, payload) => {
      if (action === 'ERROR') Alert.alert('Erro', payload);
    });

    signalRService.connection.on("JoinedRoom", (roomId) => {
      myRoomIdRef.current = roomId;
      setMyRoomId(roomId);
      navigateToPreGame();
    });

    signalRService.onPlayerJoined(() => {
      if (inRoomRef.current && myRoomIdRef.current) {
        navigateToPreGame();
      }
    });

    return () => {
      clearTimeout(timer);
      signalRService.connection.off("RoomsUpdated");
      signalRService.connection.off("RoomCreated");
      signalRService.connection.off("JoinedRoom");
      signalRService.connection.off("ReceiveAction");
      signalRService.off('PlayerJoined');
    };
  }, []);

  const handleCreateRoom = async () => {
    const roomName = `Palco de ${userId?.substring(0, 4) || 'Artista'}`;
    try {
      await signalRService.createRoom(roomName);
    } catch (err) {
      Alert.alert('Falha na conexão', 'Não foi possível falar com o servidor. Verifique se a API está rodando na porta 5000 e tente novamente.');
    }
  };

  const handleJoinRoom = async (roomId) => {
    inRoomRef.current = true;
    isHostRef.current = false;
    myRoomIdRef.current = roomId;
    setInRoom(true);
    setMyRoomId(roomId);
    setStatus('Entrando no palco do rival...');
    try {
      await signalRService.joinRoom(roomId);
    } catch (err) {
      inRoomRef.current = false;
      myRoomIdRef.current = null;
      setInRoom(false);
      setMyRoomId(null);
      setStatus('Selecione ou Crie um Espetáculo');
      Alert.alert('Falha na conexão', 'Não foi possível falar com o servidor. Verifique se a API está rodando na porta 5000 e tente novamente.');
    }
  };

  const handleJoinByCode = async () => {
    const code = (joinCode || '').trim().toUpperCase();
    if (!code) {
      Alert.alert('Código vazio', 'Digite o código do palco do seu rival.');
      return;
    }
    inRoomRef.current = true;
    isHostRef.current = false;
    myRoomIdRef.current = null;
    setInRoom(true);
    setMyRoomId(null);
    setStatus('Entrando no palco do rival...');
    try {
      await signalRService.joinRoomByCode(code);
    } catch (err) {
      inRoomRef.current = false;
      myRoomIdRef.current = null;
      setInRoom(false);
      setMyRoomId(null);
      setStatus('Selecione ou Crie um Espetáculo');
      Alert.alert('Falha na conexão', 'Não foi possível falar com o servidor. Verifique se a API está rodando na porta 5000 e tente novamente.');
    }
  };

  return (
    <LinearGradient colors={[COLORS.background, COLORS.surface]} style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>BILHETERIA MULTIPLAYER</Text>

      {!inRoom ? (
        <View style={styles.board}>
          <Text style={styles.status}>{status}</Text>
          {status.includes('Conectando') && <ActivityIndicator size="small" color={COLORS.secondary} style={{ marginVertical: 10 }} />}

          <TouchableOpacity style={styles.createBtn} onPress={handleCreateRoom}>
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
            <TouchableOpacity style={styles.joinCodeBtn} onPress={handleJoinByCode}>
              <Text style={styles.joinText}>ENTRAR</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.listTitle}>PALCOS ABERTOS:</Text>
          {rooms.length === 0 ? (
            <Text style={styles.emptyText}>Nenhum palco aberto no momento.</Text>
          ) : (
            <FlatList
              data={rooms}
              keyExtractor={item => item.roomId}
              style={{ width: '100%' }}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.roomItem} onPress={() => handleJoinRoom(item.roomId)}>
                  <Text style={styles.roomName}>{item.roomName}</Text>
                  <Text style={styles.joinText}>ENTRAR 🤺</Text>
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      ) : (
        <View style={styles.board}>
          <Text style={styles.icon}>🎭</Text>
          <Text style={styles.title}>SALA CRIADA</Text>
          <Text style={styles.status}>{status}</Text>
          {myRoomCode ? (
            <>
              <Text style={styles.codeLabel}>COMPARTILHE O CÓDIGO:</Text>
              <Text style={styles.codeBox}>{myRoomCode}</Text>
              <Text style={styles.codeHint}>Seu rival digita esse código para entrar.</Text>
            </>
          ) : null}
          <ActivityIndicator size="large" color={COLORS.secondary} style={{ marginTop: 20 }} />
        </View>
      )}

      <TouchableOpacity style={styles.cancelBtn} onPress={() => navigation.goBack()}>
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
  board: { backgroundColor: 'rgba(0,0,0,0.7)', padding: V(18), borderRadius: 10, borderWidth: 2, borderColor: COLORS.secondary, alignItems: 'center', flex: 1, maxHeight: V(420) },
  icon: { fontSize: S(50), marginBottom: V(14) },
  status: { color: COLORS.accent, fontSize: S(16), textAlign: 'center', fontStyle: 'italic', marginBottom: V(16) },

  createBtn: { backgroundColor: COLORS.primary, padding: V(14), borderRadius: 8, width: '100%', alignItems: 'center', marginBottom: V(16), borderWidth: 1, borderColor: COLORS.secondary },
  createText: { color: COLORS.secondary, fontWeight: 'bold', letterSpacing: 1 },

  listTitle: { color: COLORS.secondary, alignSelf: 'flex-start', fontWeight: 'bold', marginBottom: V(8) },
  emptyText: { color: '#888', fontStyle: 'italic' },

  codeRow: { flexDirection: 'row', width: '100%', marginBottom: V(16), gap: S(8) },
  codeInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: COLORS.secondary,
    borderRadius: 8,
    padding: V(11),
    color: '#fff',
    fontWeight: 'bold',
    letterSpacing: 3,
    fontSize: S(16),
    textAlign: 'center',
  },
  joinCodeBtn: { backgroundColor: COLORS.primary, paddingHorizontal: S(14), borderRadius: 8, justifyContent: 'center', borderWidth: 1, borderColor: COLORS.secondary },
  codeLabel: { color: COLORS.textMuted, fontSize: S(12), letterSpacing: 1 },
  codeBox: {
    fontSize: S(42),
    fontWeight: 'bold',
    color: COLORS.accent,
    letterSpacing: 8,
    paddingVertical: V(8),
    paddingHorizontal: S(18),
    borderWidth: 2,
    borderColor: COLORS.accent,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginVertical: 6,
  },
  codeHint: { color: '#888', fontStyle: 'italic', fontSize: S(12), marginBottom: 4 },

  roomItem: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: COLORS.surfaceHighlight, width: '100%', padding: V(14), borderRadius: 5, marginBottom: V(8), borderWidth: 1, borderColor: COLORS.surface },
  roomName: { color: '#fff', fontWeight: 'bold', flexShrink: 1, marginRight: S(8) },
  joinText: { color: COLORS.secondary, fontWeight: 'bold' },

  cancelBtn: { marginTop: V(24), backgroundColor: COLORS.surfaceHighlight, padding: V(14), borderRadius: 8, borderWidth: 1, borderColor: COLORS.danger, alignItems: 'center' },
  cancelText: { color: COLORS.danger, fontWeight: 'bold' }
});

export default LobbyScreen;
