import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../theme/theme';
import { API_AUTH_URL as API_URL } from '../config';
import { S, V, WIDE_CONTENT } from '../utils/responsive';

const RegisterScreen = ({ navigation }) => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!username || !email || !password) {
       Alert.alert('Erro', 'Todos os campos são obrigatórios.');
       return;
    }
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password })
      });
      if (res.ok) {
        Alert.alert('Contrato Assinado!', 'Sua trupe está pronta para as bilheterias.');
        navigation.goBack();
      } else {
        Alert.alert('Erro', 'Este nome artístico ou e-mail já existe.');
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Erro de Conexão', 'Não foi possível contatar as bilheterias.');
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
          <TextInput style={styles.input} placeholder="Como o público chamará você?" placeholderTextColor="#888" value={username} onChangeText={setUsername} />

          <Text style={styles.label}>E-MAIL</Text>
          <TextInput style={styles.input} placeholder="Contato" placeholderTextColor="#888" value={email} onChangeText={setEmail} autoCapitalize="none" />

          <Text style={styles.label}>SENHA DE ACESSO</Text>
          <TextInput style={styles.input} placeholder="Sua senha secreta" placeholderTextColor="#888" value={password} onChangeText={setPassword} secureTextEntry />

          <TouchableOpacity style={styles.registerBtn} onPress={handleRegister} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.registerBtnText}>ASSINAR CONTRATO</Text>}
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backLink}>
            <Text style={styles.backText}>Já possui uma trupe? <Text style={styles.backTextBold}>Voltar à Entrada</Text></Text>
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