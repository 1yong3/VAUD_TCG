using Microsoft.AspNetCore.SignalR;
using Vaudevilla.Api.Services;

namespace Vaudevilla.Api.Hubs;

public class GameHub : Hub
{
    private readonly GameEngineService _engine;
    private readonly AiPlayerService _aiService;
    private readonly RoomManager _roomManager;
    private readonly ILogger<GameHub> _logger;

    public GameHub(GameEngineService engine, AiPlayerService aiService, RoomManager roomManager, ILogger<GameHub> logger)
    {
        _engine = engine;
        _aiService = aiService;
        _roomManager = roomManager;
        _logger = logger;
    }

    private async Task BroadcastStateAsync(GameState match, string matchId)
    {
        // Group broadcast: reliable, survives mobile reconnects (connectionId can
        // change when a phone drops and reconnects, which would break per-connection sends).
        await SafeGroupSendAsync(matchId, "StateUpdate", match.ToSerializable());
    }

    private async Task SafeGroupSendAsync(string matchId, string method, object payload)
    {
        try { await Clients.Group(matchId).SendAsync(method, payload); }
        catch (Exception ex) { _logger?.LogWarning(ex, "Erro ao enviar {Method} para grupo {MatchId}", method, matchId); }
    }

    private async Task SafeSendAsync(string connectionId, string method, object payload)
    {
        if (string.IsNullOrEmpty(connectionId)) return;
        try { await Clients.Client(connectionId).SendAsync(method, payload); }
        catch (Exception ex) { _logger?.LogWarning(ex, "Erro ao enviar {Method} para {ConnId}", method, connectionId); }
    }

    // ── Room / Lobby ──
    public async Task CreateRoom(string roomName)
    {
        var room = _roomManager.CreateRoom(roomName ?? "Palco Anônimo", Context.ConnectionId);
        await Groups.AddToGroupAsync(Context.ConnectionId, room.RoomId);
        await Clients.Caller.SendAsync("RoomCreated", room.RoomId, room.RoomCode);
        await Clients.All.SendAsync("RoomsUpdated", _roomManager.GetOpenRooms());
    }

    public async Task GetRooms()
    {
        await Clients.Caller.SendAsync("RoomsUpdated", _roomManager.GetOpenRooms());
    }

    public async Task JoinRoomByCode(string code)
    {
        var room = _roomManager.JoinRoomByCode(code, Context.ConnectionId);
        if (room == null)
        {
            await Clients.Caller.SendAsync("ReceiveAction", "ERROR", "Código inválido ou palco cheio.");
            return;
        }
        await Groups.AddToGroupAsync(Context.ConnectionId, room.RoomId);
        await Clients.Caller.SendAsync("JoinedRoom", room.RoomId);
        await Clients.Group(room.RoomId).SendAsync("PlayerJoined", Context.ConnectionId);
        await Clients.All.SendAsync("RoomsUpdated", _roomManager.GetOpenRooms());
    }

    public async Task JoinRoom(string roomId)
    {
        var room = _roomManager.JoinRoom(roomId, Context.ConnectionId);
        if (room == null)
        {
            await Clients.Caller.SendAsync("ReceiveAction", "ERROR", "Palco cheio ou inexistente.");
            return;
        }
        await Groups.AddToGroupAsync(Context.ConnectionId, room.RoomId);
        await Clients.Caller.SendAsync("JoinedRoom", room.RoomId);
        await Clients.Group(room.RoomId).SendAsync("PlayerJoined", Context.ConnectionId);
        await Clients.All.SendAsync("RoomsUpdated", _roomManager.GetOpenRooms());
    }

    public async Task SubmitDeck(string matchId, string playerName, List<string> deckIds, List<string>? eventIds = null)
    {
        var pid = _engine.GetMatch(matchId)?.GetPidByConnection(Context.ConnectionId) ?? "";
        if (pid == "")
        {
            await Clients.Caller.SendAsync("ReceiveAction", "ERROR", "Jogador não atribuído a este palco.");
            return;
        }

        var err = _roomManager.SubmitDeck(matchId, pid, playerName, deckIds ?? new(), eventIds ?? new());
        if (err != null)
        {
            await Clients.Caller.SendAsync("ReceiveAction", "ERROR", err);
            return;
        }

        var room = _roomManager.GetRoom(matchId);
        if (room != null && room.BothDecksSubmitted)
        {
            var allEvents = new List<string>();
            allEvents.AddRange(room.P1Events);
            allEvents.AddRange(room.P2Events);
            _engine.StartMatch(matchId, room.P1Name, room.P2Name, room.P1Deck, room.P2Deck, allEvents);
            var match = _engine.GetMatch(matchId);
            if (match != null)
            {
                await BroadcastStateAsync(match, matchId);
                await Clients.Group(matchId).SendAsync("ReceiveAction", "MATCH_STARTED", "");
            }
        }
    }

    public async Task JoinMatch(string matchId)
    {
        var pid = _engine.AssignPlayer(matchId, Context.ConnectionId);
        var match = _engine.GetMatch(matchId);
        if (match == null) return;

        if (match.Phase == GamePhase.Init && !_roomManager.IsRoomMatch(matchId))
        {
            var defaultHeroes = new List<string> { "h1", "h2", "h3", "h4", "h5", "h6", "h7", "h8", "h9", "h10" };
            var defaultAudience = new List<string> { "a1", "a2", "a3", "a5", "a6", "a7", "a8", "a9", "a10", "a15" };
            var defaultDeck = new List<string>();
            defaultDeck.AddRange(defaultHeroes);
            defaultDeck.AddRange(defaultAudience);
            var defaultEvents = new List<string> { "e1","e2","e3","e4","e5","e6","e7","e8","e9","e10","eb1","eb2","eb5","eb6","em1","em8","eg4","eg7","ep1","ep4" };
            _engine.StartMatch(matchId, match.Player1.Name ?? "Artista", match.Player2.Name ?? "A Máquina", defaultDeck, defaultDeck, defaultEvents);
            _engine.AutoDraw(matchId);
            match = _engine.GetMatch(matchId);
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, matchId);
        // Confirm each player's identity directly to their connection (best-effort).
        // This guarantees both A and B know their pid even if group messages are delayed.
        if (match.Player1.ConnectionId != null)
            await SafeSendAsync(match.Player1.ConnectionId, "PlayerAssigned", match.Player1.Pid);
        if (match.Player2.ConnectionId != null)
            await SafeSendAsync(match.Player2.ConnectionId, "PlayerAssigned", match.Player2.Pid);
        await Clients.Group(matchId).SendAsync("PlayerJoined", Context.ConnectionId);
        await BroadcastStateAsync(match, matchId);
    }

    public async Task StartMatch(string matchId, string p1Name, string p2Name,
        List<string> p1Deck, List<string> p2Deck, List<string>? sharedEvents = null)
    {
        _engine.StartMatch(matchId, p1Name, p2Name, p1Deck, p2Deck, sharedEvents);
        var match = _engine.GetMatch(matchId);
        if (match == null) return;

        await BroadcastStateAsync(match, matchId);
        await Clients.Caller.SendAsync("ReceiveAction", "MATCH_STARTED", "");
    }

    // ── Preparation Phase ──
    public async Task DrawCard(string matchId)
    {
        var pid = _engine.GetMatch(matchId)?.GetPidByConnection(Context.ConnectionId) ?? "";
        var err = _engine.DrawCard(matchId, pid);
        var match = _engine.GetMatch(matchId);
        if (match != null)
            await BroadcastStateAsync(match, matchId);
        if (err != null)
            await Clients.Caller.SendAsync("ReceiveAction", "ERROR", err);
    }

    public async Task PlayHero(string matchId, int stageIdx, string cardId)
    {
        var pid = _engine.GetMatch(matchId)?.GetPidByConnection(Context.ConnectionId) ?? "";
        var err = _engine.PlayHero(matchId, pid, stageIdx, cardId);
        var match = _engine.GetMatch(matchId);
        if (match != null)
            await BroadcastStateAsync(match, matchId);
        if (err != null)
            await Clients.Caller.SendAsync("ReceiveAction", "ERROR", err);
    }

    public async Task AttachAudience(string matchId, int heroIdx, string cardId)
    {
        var pid = _engine.GetMatch(matchId)?.GetPidByConnection(Context.ConnectionId) ?? "";
        var err = _engine.AttachAudience(matchId, pid, heroIdx, cardId);
        var match = _engine.GetMatch(matchId);
        if (match != null)
        {
            if (err != null && err.Contains("5 publicos"))
            {
                var hero = match.GetPlayer(pid).Stage[heroIdx];
                if (hero != null)
                {
                    match.PendingChoice = new PendingChoice
                    {
                        Type = ModalType.AudienceReplace,
                        TargetPid = pid,
                        Title = "Substituir Público",
                        HeroName = hero.Name,
                        PendingHeroIdx = heroIdx,
                        PendingCardId = cardId,
                        Options = hero.Aud.Select(a => a.Clone()).ToList()
                    };
                    await Clients.Caller.SendAsync("StateUpdate", match.ToSerializable(pid));
                    return;
                }
            }
            await BroadcastStateAsync(match, matchId);
        }
        if (err != null)
            await Clients.Caller.SendAsync("ReceiveAction", "ERROR", err);
    }

    public async Task DrawEvent(string matchId)
    {
        var pid = _engine.GetMatch(matchId)?.GetPidByConnection(Context.ConnectionId) ?? "";
        var err = _engine.DrawEvent(matchId, pid);
        var match = _engine.GetMatch(matchId);
        if (match != null)
            await BroadcastStateAsync(match, matchId);
        if (err != null)
            await Clients.Caller.SendAsync("ReceiveAction", "ERROR", err);
    }

    public async Task SendToEventos(string matchId, string cardId)
    {
        var pid = _engine.GetMatch(matchId)?.GetPidByConnection(Context.ConnectionId) ?? "";
        var err = _engine.SendToEventos(matchId, pid, cardId);
        var match = _engine.GetMatch(matchId);
        if (match != null)
            await BroadcastStateAsync(match, matchId);
        if (err != null)
            await Clients.Caller.SendAsync("ReceiveAction", "ERROR", err);
    }

    public async Task PassPhase(string matchId)
    {
        var pid = _engine.GetMatch(matchId)?.GetPidByConnection(Context.ConnectionId) ?? "";
        var err = _engine.AdvancePhase(matchId, pid);
        var match = _engine.GetMatch(matchId);
        if (match != null)
            await BroadcastStateAsync(match, matchId);
        if (err == "WAITING")
            await Clients.Caller.SendAsync("ReceiveAction", "WAITING_OPPONENT", "");
        else if (err != null)
            await Clients.Caller.SendAsync("ReceiveAction", "ERROR", err);

        _logger.LogInformation("PassPhase: match={MatchId}, phase={Phase}, turn={Turn}, err={Err}, isAI={IsAI}",
            matchId, match?.Phase, match?.Turn, err, match?.IsAI);

        // AI auto-plays when a Prep phase advances to the AI's turn
        if (match != null && match.IsAI && err == null)
        {
            bool aiTurn = (match.Phase == GamePhase.Prep1B || match.Phase == GamePhase.Prep2B);
            if (aiTurn)
            {
                _logger.LogInformation("Triggering AI for prep phase");
                await _aiService.ExecuteAiTurnAsync(matchId, match);
            }
        }
    }

    // ── Sabotage Phase ──
    public async Task SelectSabotage(string matchId, string cardId)
    {
        var pid = _engine.GetMatch(matchId)?.GetPidByConnection(Context.ConnectionId) ?? "";
        var err = _engine.SelectSabotage(matchId, pid, cardId);
        var match = _engine.GetMatch(matchId);
        if (match != null)
            await BroadcastStateAsync(match, matchId);
        if (err != null)
        {
            await Clients.Caller.SendAsync("ReceiveAction", "ERROR", err);
            return;
        }

        // Trigger AI if it hasn't acted yet
        if (match != null && match.IsAI && !match.Player2.IsReady)
        {
            await _aiService.ExecuteAiTurnAsync(matchId, match);
        }

        // Both ready → advance to PickA
        if (match != null && match.Player1.IsReady && match.Player2.IsReady)
        {
            _engine.ForceAdvance(matchId);
            match = _engine.GetMatch(matchId);
            if (match != null)
                await BroadcastStateAsync(match, matchId);
        }
    }

    public async Task PassSabotage(string matchId)
    {
        var pid = _engine.GetMatch(matchId)?.GetPidByConnection(Context.ConnectionId) ?? "";
        var err = _engine.PassSabotage(matchId, pid);
        var match = _engine.GetMatch(matchId);
        if (match != null)
            await BroadcastStateAsync(match, matchId);

        // Trigger AI if it hasn't acted yet
        if (match != null && match.IsAI && !match.Player2.IsReady)
        {
            await _aiService.ExecuteAiTurnAsync(matchId, match);
        }

        // Both ready → advance to PickA
        if (match != null && match.Player1.IsReady && match.Player2.IsReady)
        {
            _engine.ForceAdvance(matchId);
            match = _engine.GetMatch(matchId);
            if (match != null)
                await BroadcastStateAsync(match, matchId);
        }
    }

    // ── Pick Phase ──
    public async Task PickPerformer(string matchId, int heroIdx)
    {
        var pid = _engine.GetMatch(matchId)?.GetPidByConnection(Context.ConnectionId) ?? "";
        var err = _engine.PickPerformer(matchId, pid, heroIdx);
        var match = _engine.GetMatch(matchId);
        if (match != null)
            await BroadcastStateAsync(match, matchId);
        if (err != null)
        {
            await Clients.Caller.SendAsync("ReceiveAction", "ERROR", err);
            return;
        }

        // Player A picked → advance to PickB and trigger AI
        if (match.Phase == GamePhase.PickA && pid == "a")
        {
            _engine.AdvancePickPhase(matchId);
            match = _engine.GetMatch(matchId);
            await BroadcastStateAsync(match, matchId);

            if (match.IsAI)
            {
                await _aiService.ExecuteAiTurnAsync(matchId, match);
                match = _engine.GetMatch(matchId);
            }
        }

        // Both ready in PickB → advance to Chain (only Player B needs to be ready in PickB)
        if (match != null && match.Phase == GamePhase.PickB && match.Player2.IsReady)
        {
            _engine.AdvancePickPhase(matchId);
            match = _engine.GetMatch(matchId);
            await BroadcastStateAsync(match, matchId);

            // If confrontation started
            if (match.Phase == GamePhase.Chain)
            {
                await ProcessChainEvents(match);
            }
        }
    }

    public async Task PickNone(string matchId)
    {
        var pid = _engine.GetMatch(matchId)?.GetPidByConnection(Context.ConnectionId) ?? "";
        _engine.PickNone(matchId, pid);
        var match = _engine.GetMatch(matchId);
        if (match != null)
            await BroadcastStateAsync(match, matchId);

        // Same advance logic as PickPerformer
        if (match.Phase == GamePhase.PickA && pid == "a")
        {
            _engine.AdvancePickPhase(matchId);
            match = _engine.GetMatch(matchId);
            await BroadcastStateAsync(match, matchId);

            if (match.IsAI)
            {
                await _aiService.ExecuteAiTurnAsync(matchId, match);
                match = _engine.GetMatch(matchId);
            }
        }

if (match != null && match.Phase == GamePhase.PickB && match.Player2.IsReady)
        {
            _engine.AdvancePickPhase(matchId);
            match = _engine.GetMatch(matchId);
            await BroadcastStateAsync(match, matchId);

            if (match.Phase == GamePhase.Chain)
            {
                await ProcessChainEvents(match);
            }
        }
    }

    // ── Chain Event Processing ──
    private async Task ProcessChainEvents(GameState match)
    {
        var matchId = match.MatchId;

        _engine.ProcessNextEvent(match);
        await BroadcastStateAsync(match, matchId);

        // Handle all pending choices (modals)
        if (match.PendingChoice != null)
        {
            if (match.IsAI)
            {
                await ResolveAiModals(matchId);
            }
            else
            {
                await Clients.Caller.SendAsync("ShowModal", match.PendingChoice);
                return; // Wait for human input
            }
        }

        // All events processed, dice ready → auto-resolve for AI
        if (match.IsAI && match.Confronto != null && !match.Confronto.DiceResolved)
        {
            await ResolveAiChain(matchId);
        }
    }

    private async Task ResolveAiModals(string matchId)
    {
        while (true)
        {
            var match = _engine.GetMatch(matchId);
            if (match?.PendingChoice == null) break;

            switch (match.PendingChoice.Type)
            {
                case ModalType.RmAud:
                    _engine.HandleRmAudChoice(matchId, "b", 0);
                    break;
                case ModalType.PickAud:
                    _engine.HandlePickAudChoice(matchId, "b", 0);
                    break;
                case ModalType.SwapAudFrom:
                    _engine.HandleSwapAudChoice(matchId, "b", 0, false);
                    break;
                case ModalType.SwapAudTo:
                    _engine.HandleSwapAudChoice(matchId, "b", 0, true);
                    break;
                case ModalType.CopyAudFrom:
                    _engine.HandleCopyAudChoice(matchId, "b", 0, false);
                    break;
                case ModalType.CopyAudTo:
                    _engine.HandleCopyAudChoice(matchId, "b", 0, true);
                    break;
            }

            match = _engine.GetMatch(matchId);
            if (match != null)
                await BroadcastStateAsync(match, matchId);
        }
    }

    private async Task ResolveAiChain(string matchId)
    {
        var match = _engine.GetMatch(matchId);
        if (match?.Confronto == null) return;

        await Task.Delay(1000);

        // Auto-roll dice
        var d4 = _engine.RollD4();
        _engine.SetDiceResult(match, d4);

        // Handle reroll (AI always accepts)
        if (match.Confronto.RerollPending)
        {
            match.Confronto.RerollPending = false;
            match.Confronto.RerollFrom = null;
        }

        var result = _engine.ResolveConfronto(match);
        if (result != null)
        {
            foreach (var log in result.Log)
                await Clients.Group(matchId).SendAsync("ReceiveAction", "LOG", log);
            await Clients.Group(matchId).SendAsync("ReceiveAction", "CONFRONTO_RESULT", result);
        }

        await BroadcastStateAsync(match, matchId);
        await Task.Delay(1500);

        // Auto-close confronto
        _engine.CloseConfronto(match, result);
        match = _engine.GetMatch(matchId);
        if (match != null)
        {
            await BroadcastStateAsync(match, matchId);
            if (match.Phase == GamePhase.GameOver)
            {
                var winner = match.Winner == "a" ? match.Player1.Name : match.Player2.Name;
                await Clients.Group(matchId).SendAsync("ReceiveAction", "GAME_OVER", winner);
            }
        }
    }

    // ── Confronto Modal Choices ──
    public async Task HandleModalChoice(string matchId, int choiceIdx, bool isSecondStep = false)
    {
        var pid = _engine.GetMatch(matchId)?.GetPidByConnection(Context.ConnectionId) ?? "";
        var match = _engine.GetMatch(matchId);
        if (match?.PendingChoice == null) return;

        string? err = null;
        switch (match.PendingChoice.Type)
        {
            case ModalType.AudienceReplace:
                err = _engine.ReplaceAudience(matchId, pid, match.PendingChoice.PendingHeroIdx, choiceIdx, match.PendingChoice.PendingCardId);
                match.PendingChoice = null;
                break;
            case ModalType.RmAud:
                err = _engine.HandleRmAudChoice(matchId, pid, choiceIdx);
                break;
            case ModalType.PickAud:
                err = _engine.HandlePickAudChoice(matchId, pid, choiceIdx);
                break;
            case ModalType.DeactivateAud:
                err = _engine.HandleDeactivateAudChoice(matchId, pid, choiceIdx);
                break;
            case ModalType.SwapAudFrom:
            case ModalType.SwapAudTo:
                err = _engine.HandleSwapAudChoice(matchId, pid, choiceIdx, isSecondStep);
                break;
            case ModalType.CopyAudFrom:
            case ModalType.CopyAudTo:
                err = _engine.HandleCopyAudChoice(matchId, pid, choiceIdx, isSecondStep);
                break;
        }

        if (match != null)
        {
            await BroadcastStateAsync(match, matchId);

            if (match.PendingChoice != null)
            {
                if (match.IsAI)
                    await ResolveAiModals(matchId);
                else
                    await Clients.Caller.SendAsync("ShowModal", match.PendingChoice);
            }
        }
    }

    public async Task SkipModal(string matchId)
    {
        var pid = _engine.GetMatch(matchId)?.GetPidByConnection(Context.ConnectionId) ?? "";
        _engine.SkipPendingChoice(matchId, pid);
        var match = _engine.GetMatch(matchId);
        if (match != null)
        {
            await BroadcastStateAsync(match, matchId);
            if (match.PendingChoice != null)
            {
                if (match.IsAI)
                    await ResolveAiModals(matchId);
                else
                    await Clients.Caller.SendAsync("ShowModal", match.PendingChoice);
            }
        }
    }

    // ── Dice ──
    public async Task RollDice(string matchId)
    {
        var match = _engine.GetMatch(matchId);
        if (match?.Confronto == null) return;

        if (match.Confronto.RerollPending)
        {
            await Clients.Caller.SendAsync("ReceiveAction", "REROLL_CHOICE", "");
            return;
        }

        var d4 = _engine.RollD4();
        _engine.SetDiceResult(match, d4);

        var result = _engine.ResolveConfronto(match);
        if (result != null)
        {
            foreach (var log in result.Log)
                await Clients.Group(matchId).SendAsync("ReceiveAction", "LOG", log);
            await Clients.Group(matchId).SendAsync("ReceiveAction", "CONFRONTO_RESULT", result);
        }

        await BroadcastStateAsync(match, matchId);
    }

    public async Task AcceptReroll(string matchId)
    {
        var match = _engine.GetMatch(matchId);
        if (match?.Confronto == null) return;
        match.Confronto.RerollPending = false;
        match.Confronto.RerollFrom = null;

        var result = _engine.ResolveConfronto(match);
        if (result != null)
        {
            foreach (var log in result.Log)
                await Clients.Group(matchId).SendAsync("ReceiveAction", "LOG", log);
            await Clients.Group(matchId).SendAsync("ReceiveAction", "CONFRONTO_RESULT", result);
        }
        await BroadcastStateAsync(match, matchId);
    }

    public async Task RerollDice(string matchId)
    {
        var match = _engine.GetMatch(matchId);
        if (match?.Confronto == null) return;
        match.Confronto.RerollPending = false;
        match.Confronto.RerollFrom = null;

        var d4 = _engine.RollD4();
        _engine.SetDiceResult(match, d4);

        var result = _engine.ResolveConfronto(match);
        if (result != null)
        {
            foreach (var log in result.Log)
                await Clients.Group(matchId).SendAsync("ReceiveAction", "LOG", log);
            await Clients.Group(matchId).SendAsync("ReceiveAction", "CONFRONTO_RESULT", result);
        }
        await BroadcastStateAsync(match, matchId);
    }

    public async Task CloseConfronto(string matchId)
    {
        var match = _engine.GetMatch(matchId);
        if (match?.Confronto == null) return;
        _engine.CloseConfronto(match, null);
        await BroadcastStateAsync(match, matchId);
        if (match.Phase == GamePhase.GameOver)
        {
            var winner = match.Winner == "a" ? match.Player1.Name : match.Player2.Name;
            await Clients.Group(matchId).SendAsync("ReceiveAction", "GAME_OVER", winner);
        }
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var connectionId = Context.ConnectionId;
        _roomManager.RemoveRoomsByConnection(connectionId);
        await Clients.All.SendAsync("RoomsUpdated", _roomManager.GetOpenRooms());
        await base.OnDisconnectedAsync(exception);
    }
}
