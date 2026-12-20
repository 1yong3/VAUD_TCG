import AsyncStorage from '@react-native-async-storage/async-storage';

// Configuração do servidor (API .NET + SignalR).
// - No MESMO WIFI: coloque o IP do dispositivo/PC que está rodando a API na porta 5000.
//   Ex.: http://192.168.0.10:5000
// - Fora da mesma rede: use um túnel público (ngrok/cloudflared) apontando para a API.
// O valor pode ser alterado na tela de Lobby (salvo no aparelho).
const SERVER_URL_KEY = '@vaudevilla:server_url';
const DEFAULT_SERVER_URL = ''; // vazio = precisa configurar / detectar

const normalizeBaseUrl = (url) => {
  if (!url) return '';
  let v = String(url).trim();
  if (!v) return '';
  // permite digitar só IP:porta
  if (!/^https?:\/\//i.test(v)) v = `http://${v}`;
  return v.replace(/\/+$/, '');
};

const guessDefaultBaseUrl = () => {
  // Web: se o app web estiver sendo servido pelo mesmo host da API/rede, usa o hostname.
  try {
    if (typeof window !== 'undefined' && window.location?.hostname) {
      const host = window.location.hostname;
      if (host && host !== 'localhost' && host !== '127.0.0.1') {
        return `http://${host}:5000`;
      }
      if (host === 'localhost' || host === '127.0.0.1') {
        return 'http://localhost:5000';
      }
    }
  } catch (e) {}
  // Sem valor seguro padrão (evita IP/túnel hardcoded que quebra em outro Wi-Fi).
  return DEFAULT_SERVER_URL;
};

let _baseUrl = normalizeBaseUrl(guessDefaultBaseUrl());
const _listeners = new Set();

export const getBaseUrl = () => _baseUrl;

export const setBaseUrl = async (url) => {
  _baseUrl = normalizeBaseUrl(url);
  try {
    if (_baseUrl) await AsyncStorage.setItem(SERVER_URL_KEY, _baseUrl);
    else await AsyncStorage.removeItem(SERVER_URL_KEY);
  } catch (e) {}
  _listeners.forEach((cb) => { try { cb(_baseUrl); } catch (e) {} });
  return _baseUrl;
};

export const loadSavedBaseUrl = async () => {
  try {
    const saved = await AsyncStorage.getItem(SERVER_URL_KEY);
    if (saved) _baseUrl = normalizeBaseUrl(saved);
  } catch (e) {}
  return _baseUrl;
};

export const onBaseUrlChange = (cb) => {
  _listeners.add(cb);
  return () => _listeners.delete(cb);
};

export const getApiUrl = () => getBaseUrl();
export const getWsUrl = () => (_baseUrl ? `${_baseUrl}/gameHub` : '');
export const getCardsUrl = () => (_baseUrl ? `${_baseUrl}/api/cards` : '');
export const getDecksUrl = () => (_baseUrl ? `${_baseUrl}/api/decks` : '');

// Compatibilidade com imports antigos (valores estáticos no momento do import).
export const API_URL = _baseUrl;
export const API_AUTH_URL = _baseUrl;
export const WS_URL = _baseUrl ? `${_baseUrl}/gameHub` : '';
export const API_CARDS_URL = _baseUrl ? `${_baseUrl}/api/cards` : '';
export const API_DECKS_URL = _baseUrl ? `${_baseUrl}/api/decks` : '';
