
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Alert,
  ActivityIndicator, Image, ScrollView, useWindowDimensions
} from 'react-native';

import { COLORS } from '../theme/theme';
import { S, V } from '../utils/responsive';
import { signIn, signInAsGuest } from '../services/supabase/auth';

const LoginScreen = ({ navigation }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const { width, height } = useWindowDimensions();

  const portrait = height > width;
  const logoW = Math.max(200, width - S(40));
  const logoH = Math.round(logoW * 720 / 1280);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Erro', 'Preencha todos os campos!');
      return;
    }

    try {
      setLoading(true);

      const { data, error } = await signIn(email, password);
      if (error) throw error;

      const user = data.user;

      navigation.replace('Home', {
        userId: user.id,
        username: user.user_metadata?.username || email.split('@')[0],
        wins: 0,
        losses: 0,
      });

    } catch (err) {
      console.error('Erro no login:', err);
      Alert.alert('Acesso Negado', 'E-mail ou senha inválidos.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    try {
      setLoading(true);

      const username = `Convidado_${Math.floor(1000 + Math.random() * 9000)}`;

      const { user } = await signInAsGuest(username);

      if (!user) {
        throw new Error('Não foi possível criar a sessão de convidado.');
      }

      navigation.replace('Home', {
        userId: user.id,
        username,
        wins: 0,
        losses: 0,
        isGuest: true,
      });

    } catch (err) {
      console.error('Erro ao entrar como convidado:', err);

      Alert.alert(
        'Erro ao entrar como convidado',
        err.message || 'Não foi possível iniciar a sessão.'
      );
    } finally {
      setLoading(false);
    }
  };

  const formMaxWidth = width >= 1024 ? 480 : width >= 768 ? 440 : 420;
  const isDesktop = width >= 1024;

  return (
    <View style={styles.background}>
      {!portrait && (
        <Image
          source={require('../../assets/vaud_intro_2.png')}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      )}

      <View style={styles.overlay}>
        <ScrollView
          style={{ width: '100%' }}
          contentContainerStyle={[
            styles.scrollContent,
            { minHeight: '100%' },
            isDesktop && {
              justifyContent: 'center',
              paddingTop: V(180),
              paddingBottom: V(24)
            }
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {portrait && (
            <Image
              source={require('../../assets/vaud_intro_2.png')}
              style={[styles.mobileLogo, { width: logoW, height: logoH }]}
              resizeMode="contain"
            />
          )}

          <View style={[styles.formWrapper, { maxWidth: formMaxWidth }]}>
            <View style={styles.formContainer}>
              <Text style={styles.label}>E-MAIL</Text>

              <TextInput
                style={styles.input}
                placeholder="Seu e-mail cadastrado"
                placeholderTextColor="#888"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                autoCorrect={false}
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

              <TouchableOpacity
                style={styles.loginBtn}
                onPress={handleLogin}
                disabled={loading}
              >
                {loading
                  ? <ActivityIndicator color="#000" />
                  : <Text style={styles.loginBtnText}>ENTRAR NO TEATRO</Text>}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.loginBtn,
                  {
                    backgroundColor: '#333',
                    borderColor: COLORS.secondary,
                    borderWidth: 1,
                    marginTop: V(10)
                  }
                ]}
                onPress={handleGuestLogin}
                disabled={loading}
              >
                {loading
                  ? <ActivityIndicator color={COLORS.secondary} />
                  : (
                    <Text style={[
                      styles.loginBtnText,
                      { color: COLORS.secondary }
                    ]}>
                      ENTRAR COMO CONVIDADO
                    </Text>
                  )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigation.navigate('Register')}
                style={styles.registerLink}
                disabled={loading}
              >
                <Text style={styles.registerText}>
                  Novo na cidade?{' '}
                  <Text style={styles.registerTextBold}>
                    Compre seu Ingresso
                  </Text>
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  background: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#0d0a08'
  },

  mobileLogo: {
    alignSelf: 'center',
    marginBottom: V(14)
  },

  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    paddingHorizontal: S(20),
    paddingVertical: V(16),
  },

  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: V(24)
  },

  formWrapper: {
    width: '100%',
    alignSelf: 'center'
  },

  formContainer: {
    backgroundColor: 'rgba(0,0,0,0.72)',
    padding: V(22),
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.secondary,
    width: '100%',
  },

  label: {
    color: COLORS.secondary,
    fontSize: S(12),
    fontWeight: 'bold',
    marginBottom: 6,
    letterSpacing: 1
  },

  input: {
    backgroundColor: 'rgba(60,40,20,0.8)',
    color: '#fff',
    paddingVertical: V(12),
    paddingHorizontal: S(12),
    borderRadius: 5,
    marginBottom: V(16),
    borderWidth: 1,
    borderColor: COLORS.surface,
    fontSize: S(15)
  },

  loginBtn: {
    backgroundColor: COLORS.secondary,
    paddingVertical: V(13),
    paddingHorizontal: S(12),
    borderRadius: 5,
    alignItems: 'center',
    marginTop: 10,
    elevation: 5
  },

  loginBtnText: {
    color: '#000',
    fontWeight: 'bold',
    fontSize: S(15),
    letterSpacing: 1,
    textAlign: 'center'
  },

  registerLink: {
    marginTop: V(20),
    alignItems: 'center'
  },

  registerText: {
    color: '#ccc',
    fontSize: S(13),
    textAlign: 'center'
  },

  registerTextBold: {
    color: COLORS.primary,
    fontWeight: 'bold'
  }
});

export default LoginScreen;

