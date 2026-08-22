import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, ImageBackground, ScrollView } from 'react-native';
import { COLORS } from '../theme/theme';
import { API_AUTH_URL as API_URL } from '../config';
import { useWindowDimensions } from 'react-native';
import { S, V } from '../utils/responsive';

const LoginScreen = ({ navigation }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { width, height } = useWindowDimensions();

  const handleLogin = async () => {
    if (!username || !password) {
       Alert.alert('Erro', 'Preencha todos os campos!');
       return;
    }
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (res.ok) {
        const data = await res.json();
        navigation.replace('Home', { userId: data.id, username: data.username, wins: data.wins, losses: data.losses });
      } else {
        Alert.alert('Acesso Negado', 'Credenciais inválidas nas bilheterias.');
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Erro de Conexão', 'Não foi possível contatar as bilheterias.');
    } finally {
      setLoading(false);
    }
  };

  const isLandscape = width > height;

  return (
    <ImageBackground
      source={require('../../assets/vaud_intro_2.png')}
      style={styles.background}
      resizeMode="cover"
    >
      <View style={styles.overlay}>
        <ScrollView
          contentContainerStyle={[styles.formWrapper, isLandscape && { maxWidth: '50%' }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.formContainer}>
            <Text style={styles.label}>NOME ARTÍSTICO</Text>
            <TextInput
              style={styles.input}
              placeholder="Nome Artístico"
              placeholderTextColor="#888"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
            />

            <Text style={styles.label}>SENHA DE ACESSO</Text>
            <TextInput
              style={styles.input}
              placeholder="Senha"
              placeholderTextColor="#888"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />

            <TouchableOpacity style={styles.loginBtn} onPress={handleLogin} disabled={loading}>
              {loading ? <ActivityIndicator color="#000" /> : <Text style={styles.loginBtnText}>ENTRAR NO TEATRO</Text>}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.loginBtn, { backgroundColor: '#333', borderColor: COLORS.secondary, borderWidth: 1, marginTop: V(10) }]}
              onPress={() => navigation.replace('Home', { userId: 'Convidado_' + Math.floor(Math.random() * 1000), username: 'Convidado', wins: 0, losses: 0 })}
              disabled={loading}
            >
              <Text style={[styles.loginBtnText, { color: COLORS.secondary }]}>ENTRAR COMO CONVIDADO (OFFLINE)</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => navigation.navigate('Register')} style={styles.registerLink}>
              <Text style={styles.registerText}>Novo na cidade? <Text style={styles.registerTextBold}>Compre seu Ingresso</Text></Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  background: { flex: 1, width: '100%', height: '100%', backgroundColor: '#0d0a08' },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-start',
    paddingTop: '12%',
    alignItems: 'center',
    paddingHorizontal: S(20),
  },
  formWrapper: { width: '100%', maxWidth: 420, flexGrow: 1, justifyContent: 'center', paddingBottom: V(24) },
  formContainer: {
    backgroundColor: 'rgba(0,0,0,0.7)',
    padding: V(18),
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.secondary,
  },
  label: { color: COLORS.secondary, fontSize: S(12), fontWeight: 'bold', marginBottom: 5, letterSpacing: 1 },
  input: { backgroundColor: 'rgba(60,40,20,0.8)', color: '#fff', padding: V(13), borderRadius: 5, marginBottom: V(16), borderWidth: 1, borderColor: COLORS.surface, fontSize: S(15) },
  loginBtn: { backgroundColor: COLORS.secondary, padding: V(13), borderRadius: 5, alignItems: 'center', marginTop: 10, elevation: 5 },
  loginBtnText: { color: '#000', fontWeight: 'bold', fontSize: S(15), letterSpacing: 1, textAlign: 'center' },
  registerLink: { marginTop: V(20), alignItems: 'center' },
  registerText: { color: '#ccc', fontSize: S(13), textAlign: 'center' },
  registerTextBold: { color: COLORS.primary, fontWeight: 'bold' }
});

export default LoginScreen;
