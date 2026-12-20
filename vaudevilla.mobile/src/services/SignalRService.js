import * as signalR from '@microsoft/signalr';

class SignalRService {  constructor() {
    this.connection = null;
    this.handlers = {};
    this.statusListeners = [];
  }

  onStatusChange(callback) {
    this.statusListeners.push(callback);
  }

  emitStatus(status) {
    this.statusListeners.forEach(cb => cb(status));
  }

  async startConnection(url) {
    if (this.connection) {
      if (this.connection.state === signalR.HubConnectionState.Connected) {
        this.emitStatus('Conectado');
        return;
      }
      if (this.connection.state !== signalR.HubConnectionState.Disconnected) {
        return;
      }
      this.connection.stop().catch(() => {});
    }
    this.connection = new signalR.HubConnectionBuilder()
      .withUrl(url)
      .withAutomaticReconnect()
      .build();

    this.connection.onreconnecting(() => this.emitStatus('Reconectando ao Teatro...'));
    this.connection.onreconnected(() => this.emitStatus('Conectado'));
    this.connection.onclose(() => this.emitStatus('Conexão perdida com o servidor'));

    this.emitStatus('Conectando ao Teatro...');
    try {
      await this.connection.start();
      console.log('SignalR Connected!');
      this.emitStatus('Conectado');
    } catch (err) {
      console.error('SignalR Connection Error: ', err);
      this.emitStatus('Falha na conexão com o servidor');
    }
  }

  async waitConnection() {
    if (!this.connection) return false;
    let attempts = 0;
    while (this.connection.state !== signalR.HubConnectionState.Connected && attempts < 15) {
      await new Promise(r => setTimeout(r, 200));
      attempts++;
    }
    return this.connection.state === signalR.HubConnectionState.Connected;
  }

  // ── Generic hub listeners ──
  on(hubMessage, callback) {
    if (this.connection) {
      this.connection.off(hubMessage, callback);
      this.connection.on(hubMessage, callback);
    }
    this.handlers[hubMessage] = callback;
  }

  off(hubMessage) {
    if (this.connection) {
      this.connection.off(hubMessage, this.handlers[hubMessage]);
    }
    delete this.handlers[hubMessage];
  }

  onPlayerJoined(callback) {
    this.on('PlayerJoined', callback);
  }

  onReconnected(callback) {
    if (this.connection) {
      this.connection.onreconnected(callback);
    }
    this.reconnectHandlers = this.reconnectHandlers || [];
    this.reconnectHandlers.push(callback);
  }

  // ── Hub methods ──
  async invoke(method, ...args) {
    if (!this.connection) throw new Error('Sem conexão');
    const connected = await this.waitConnection();
    if (!connected) throw new Error('Sem conexão com o servidor');
    return this.connection.invoke(method, ...args);
  }

  createRoom(roomName) {
    return this.invoke('CreateRoom', roomName);
  }

  getRooms() {
    return this.invoke('GetRooms');
  }

  joinRoom(roomId) {
    return this.invoke('JoinRoom', roomId);
  }

  joinRoomByCode(code) {
    return this.invoke('JoinRoomByCode', code);
  }

  submitDeck(matchId, playerName, deckIds, sabotageIds = null) {
    return this.invoke('SubmitDeck', matchId, playerName, deckIds, sabotageIds);
  }

  joinMatch(matchId) {
    return this.invoke('JoinMatch', matchId);
  }

  startMatch(matchId, p1Name, p2Name, p1Deck, p2Deck, sharedSabotages = null) {
    return this.invoke('StartMatch', matchId, p1Name, p2Name, p1Deck, p2Deck, sharedSabotages);
  }

  drawCard(matchId) {
    return this.invoke('DrawCard', matchId);
  }

  playHero(matchId, stageIdx, cardId) {
    return this.invoke('PlayHero', matchId, stageIdx, cardId);
  }

  attachAudience(matchId, heroIdx, cardId) {
    return this.invoke('AttachAudience', matchId, heroIdx, cardId);
  }

  drawSabotage(matchId) {
    return this.invoke('DrawSabotage', matchId);
  }

  sendToSabotagens(matchId, cardId) {
    return this.invoke('SendToSabotagens', matchId, cardId);
  }

  passPhase(matchId) {
    return this.invoke('PassPhase', matchId);
  }

  selectSabotage(matchId, cardId) {
    return this.invoke('SelectSabotage', matchId, cardId);
  }

  passSabotage(matchId) {
    return this.invoke('PassSabotage', matchId);
  }

  pickPerformer(matchId, heroIdx) {
    return this.invoke('PickPerformer', matchId, heroIdx);
  }

  pickNone(matchId) {
    return this.invoke('PickNone', matchId);
  }

  handleModalChoice(matchId, choiceIdx, isSecondStep = false) {
    return this.invoke('HandleModalChoice', matchId, choiceIdx, isSecondStep);
  }

  skipModal(matchId) {
    return this.invoke('SkipModal', matchId);
  }

  rollDice(matchId) {
    return this.invoke('RollDice', matchId);
  }

  acceptReroll(matchId) {
    return this.invoke('AcceptReroll', matchId);
  }

  rerollDice(matchId) {
    return this.invoke('RerollDice', matchId);
  }

  closeConfronto(matchId) {
    return this.invoke('CloseConfronto', matchId);
  }
}

export const signalRService = new SignalRService();
export const signalRService2 = new SignalRService();
