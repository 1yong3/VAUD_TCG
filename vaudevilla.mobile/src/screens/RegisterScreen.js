import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, ScrollView
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../theme/theme';
import { S, V, WIDE_CONTENT } from '../utils/responsive';
import { signUp } from '../services/supabase/auth';

const RegisterScreen = ({ navigation }) => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  // Mensagem na tela: { tipo: 'erro' | 'sucesso', texto }
  const [feedback, setFeedback] = useState(null);

  const handleRegister = async () => {
    setFeedback(null);

    if (!username.trim() || !email.trim() || !password) {
      setFeedback({ tipo: 'erro', texto: 'Preencha todos os campos: nome artístico, e-mail e senha.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFeedback({ tipo: 'erro', texto: 'E-mail inválido. Confira o endereço digitado.' });
      return;
    }
    if (password.length < 6) {
      setFeedback({ tipo: 'erro', texto: 'Senha inválida: use pelo menos 6 caracteres.' });
      return;
    }

    try {
      setLoading(true);

      const { data, error } = await signUp(email.trim(), password, username.trim());
      if (error) throw error;

      if (data.session) {
        setFeedback({ tipo: 'sucesso', texto: 'Conta criada com sucesso! Entrando no teatro...' });
        setTimeout(() => navigation.goBack(), 1200);
      } else {
        setFeedback({
          tipo: 'sucesso',
          texto: 'Conta criada! Enviamos um link de confirmação para o seu e-mail. Confirme antes de entrar.',
        });
      }
    } catch (err) {
      console.error('Erro no cadastro:', err);
      const m = (err.message || '').toLowerCase();
      const texto =
        m.includes('already') || m.includes('registered') || m.includes('exists')
          ? 'Este e-mail já está cadastrado. Tente entrar em vez de assinar de novo.'
          : m.includes('invalid email')
            ? 'E-mail inválido. Confira o endereço digitado.'
            : m.includes('password')
              ? 'Senha fraca: use pelo menos 6 caracteres.'
              : m.includes('rate limit')
                ? 'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.'
                : m.includes('network') || m.includes('fetch')
                  ? 'Sem conexão com o servidor. Verifique sua internet.'
                  : (err.message || 'Não foi possível criar sua conta.');
      setFeedback({ tipo: 'erro', texto });
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient colors={[COLORS.background, COLORS.surface]} style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.formContainer}>
          <Text style={styles.title}>NOVA TRUPE</Text>

          <Text style={styles.label}>NOME ARTÍSTICO</Text>
          <TextInput
            style={styles.input}
            placeholder="Como o público chamará você?"
            placeholderTextColor="#888"
            value={username}
            onChangeText={setUsername}
          />

          <Text style={styles.label}>E-MAIL</Text>
          <TextInput
            style={styles.input}
            placeholder="Contato"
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
            placeholder="Sua senha secreta"
            placeholderTextColor="#888"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          {feedback && (
            <View style={[styles.feedbackBox, feedback.tipo === 'erro' ? styles.feedbackErro : styles.feedbackSucesso]}>
              <Text style={[styles.feedbackText, { color: feedback.tipo === 'erro' ? '#ff8a8a' : '#7ef0a2' }]}>
                {feedback.tipo === 'erro' ? '✖ ' : '✔ '}{feedback.texto}
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={[styles.registerBtn, loading && { opacity: 0.7 }]}
            onPress={handleRegister}
            disabled={loading}
          >
            {loading
              ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <ActivityIndicator color="#fff" />
                  <Text style={styles.registerBtnText}>ASSINANDO...</Text>
                </View>
              )
              : <Text style={styles.registerBtnText}>ASSINAR CONTRATO</Text>}
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backLink}>
            <Text style={styles.backText}>
              Já possui uma trupe? <Text style={styles.backTextBold}>Voltar à Entrada</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: S(20) },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: V(20), ...(WIDE_CONTENT || {}) },
  formContainer: { backgroundColor: 'rgba(0,0,0,0.6)', padding: V(18), borderRadius: 10, borderWidth: 2, borderColor: COLORS.secondary },
  feedbackBox: { borderRadius: 8, borderWidth: 1, paddingVertical: V(8), paddingHorizontal: S(10), marginBottom: V(10) },
  feedbackErro: { backgroundColor: 'rgba(231,76,60,0.15)', borderColor: '#e74c3c' },
  feedbackSucesso: { backgroundColor: 'rgba(74,222,128,0.12)', borderColor: '#4ade80' },
  feedbackText: { fontSize: S(12), fontWeight: '600', textAlign: 'center', lineHeight: Math.round(S(12) * 1.5) },
  title: { fontSize: S(26), color: COLORS.secondary, fontWeight: 'bold', textAlign: 'center', marginBottom: V(24), fontFamily: 'serif' },
  label: { color: COLORS.secondary, fontSize: S(12), fontWeight: 'bold', marginBottom: 5, letterSpacing: 1 },
  input: { backgroundColor: COLORS.surfaceHighlight, color: '#fff', padding: V(13), borderRadius: 5, marginBottom: V(16), borderWidth: 1, borderColor: COLORS.surface, fontSize: S(15) },
  registerBtn: { backgroundColor: COLORS.primary, padding: V(13), borderRadius: 5, alignItems: 'center', marginTop: 10, elevation: 5, borderWidth: 1, borderColor: COLORS.secondary },
  registerBtnText: { color: COLORS.secondary, fontWeight: 'bold', fontSize: S(15), letterSpacing: 1 },
  backLink: { marginTop: V(20), alignItems: 'center' },
  backText: { color: '#ccc', textAlign: 'center' },
  backTextBold: { color: COLORS.secondary, fontWeight: 'bold' }
});

export default RegisterScreen;
