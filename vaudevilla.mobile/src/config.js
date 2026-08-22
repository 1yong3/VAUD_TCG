// Detecta automaticamente: 
// - Expo Go no celular físico: usa IP da máquina (configure abaixo)
// - Emulador Android: 10.0.2.2
// - iOS Simulator / Web: localhost
// Altere MANUAL_IP para o IP da sua máquina na rede local se testar no celular físico
const MANUAL_IP = '192.168.0.21'; // ex: '192.168.0.21'

// Para testar com um amigo em OUTRA rede WiFi, exponha a API com um túnel
// (ex.: `ngrok http 5000` ou `cloudflared tunnel --url http://localhost:5000`)
// e cole aqui a URL pública (sem barra no final). Ex.: 'https://abc-123.ngrok-free.app'
const EXTERNAL_URL = 'https://plug-much-karma.ngrok-free.dev'; // ex: 'https://meu-tunel.ngrok-free.app'

let BASE_URL;
if (EXTERNAL_URL) {
  BASE_URL = EXTERNAL_URL;
} else if (__DEV__) {
  // Emulador Android usa 10.0.2.2 para acessar localhost da máquina host
  // iOS Simulator e Web usam localhost
  // Para celular físico, defina MANUAL_IP acima
  if (MANUAL_IP) {
    BASE_URL = `http://${MANUAL_IP}:5000`;
  } else if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
    BASE_URL = 'http://10.0.2.2:5000'; // Emulador Android
  } else {
    BASE_URL = 'http://localhost:5000'; // Web / iOS Simulator
  }
} else {
  BASE_URL = 'http://192.168.0.21:5000'; // Produção
}

export const API_URL = BASE_URL;
export const API_AUTH_URL = BASE_URL;
export const WS_URL = `${BASE_URL}/gameHub`;
export const API_CARDS_URL = `${BASE_URL}/api/cards`;
export const API_DECKS_URL = `${BASE_URL}/api/decks`;
