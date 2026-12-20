import React, { useEffect } from 'react';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { COLORS } from './src/theme/theme';

import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import HomeScreen from './src/screens/HomeScreen';
import ModeSelectionScreen from './src/screens/ModeSelectionScreen';
import LocalModeScreen from './src/screens/LocalModeScreen';
import LobbyScreen from './src/screens/LobbyScreen';
import PreGameScreen from './src/screens/PreGameScreen';
import StageScreen from './src/screens/StageScreen';
import ReportScreen from './src/screens/ReportScreen';
import DeckBuilderScreen from './src/screens/DeckBuilderScreen';
import InstructionsScreen from './src/screens/InstructionsScreen';

const Stack = createNativeStackNavigator();

const premiumTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: COLORS.background,
    card: COLORS.surface,
    text: COLORS.secondary,
    border: COLORS.primary,
    notification: COLORS.primary,
    primary: COLORS.primary,
  },
  dark: true,
};

export default function App() {
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.background = COLORS.background;
      document.body.style.background = COLORS.background;
      document.body.style.margin = '0';
      const root = document.getElementById('root');
      if (root) root.style.background = COLORS.background;
    }
  }, []);
  return (
    <SafeAreaProvider>
      <NavigationContainer theme={premiumTheme}>
        <Stack.Navigator 
          initialRouteName="Login"
          screenOptions={{
            headerStyle: { backgroundColor: COLORS.surface },
            headerTintColor: COLORS.secondary,
            headerTitleStyle: { fontWeight: 'bold', fontSize: 24, fontFamily: 'serif' },
            contentStyle: { backgroundColor: COLORS.background }
          }}
        >
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'BILHETERIA' }} />
          <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Instructions" component={InstructionsScreen} options={{ title: 'INSTRUÇÕES' }} />
            <Stack.Screen name="ModeSelection" component={ModeSelectionScreen} options={{ title: 'CORREDORES' }} />
          <Stack.Screen name="LocalMode" component={LocalModeScreen} options={{ title: 'MODO LOCAL' }} />
          <Stack.Screen name="Lobby" component={LobbyScreen} options={{ title: 'SALA DE ESPERA' }} />
          <Stack.Screen name="PreGame" component={PreGameScreen} options={{ title: 'CAMARIM' }} />
          <Stack.Screen name="Stage" component={StageScreen} options={{ headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="Report" component={ReportScreen} options={{ headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="DeckBuilder" component={DeckBuilderScreen} options={{ title: 'BASTIDORES' }} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
