using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;

namespace Vaudevilla.Api.Services;

public class AiPlayerService
{
    private readonly IHubContext<Hubs.GameHub> _hubContext;
    private readonly GameEngineService _engine;
    private readonly ILogger<AiPlayerService> _logger;
    private static readonly Random _rng = new();

    public AiPlayerService(IHubContext<Hubs.GameHub> hubContext, GameEngineService engine, ILogger<AiPlayerService> logger)
    {
        _hubContext = hubContext;
        _engine = engine;
        _logger = logger;
    }

    public async Task ExecuteAiTurnAsync(string matchId, GameState match)
    {
        _logger.LogInformation("AI turn: match={Mid}, phase={Phase}, turn={Turn}", matchId, match.Phase, match.Turn);

        await Task.Delay(700);

        try
        {
            switch (match.Phase)
            {
                case GamePhase.Prep1A:
                case GamePhase.Prep1B:
                case GamePhase.Prep2A:
                case GamePhase.Prep2B:
                    await AiPrep(matchId, match);
                    break;
                case GamePhase.Sabotage:
                    await AiSab(matchId, match);
                    break;
                case GamePhase.PickA:
                case GamePhase.PickB:
                    await AiPick(matchId, match);
                    break;
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "AI turn error: match={Mid}", matchId);
        }
    }

    private async Task AiPrep(string matchId, GameState match)
    {
        var pid = match.Turn;
        var p = match.GetPlayer(pid);
        _logger.LogInformation("AiPrep: pid={Pid}, hand={HandCount}, stage0={S0}, stage1={S1}",
            pid, p.Hand.Count, p.Stage[0] != null ? p.Stage[0].Name : "null", p.Stage[1] != null ? p.Stage[1].Name : "null");

        for (int i = 0; i < 2; i++)
        {
            if (p.Stage[i] == null)
            {
                var heroInHand = p.Hand.FirstOrDefault(id => HeroData.GetCardType(id) == "hero");
                if (heroInHand != null)
                {
                    _engine.PlayHero(matchId, pid, i, heroInHand);
                    var m2 = _engine.GetMatch(matchId);
                    if (m2 != null)
                        await _hubContext.Clients.Group(matchId).SendAsync("StateUpdate", m2.ToSerializable());
                    await Task.Delay(400);
                }
            }
        }

        if (p.MaxAud < 2)
        {
            var audInHand = p.Hand.FirstOrDefault(id => HeroData.GetCardType(id) == "audience");
            if (audInHand != null)
            {
                int minAud = int.MaxValue;
                int bestIdx = 0;
                for (int i = 0; i < 2; i++)
                {
                    if (p.Stage[i] != null && p.Stage[i].Aud.Count < minAud)
                    {
                        minAud = p.Stage[i].Aud.Count;
                        bestIdx = i;
                    }
                }
                if (p.Stage[bestIdx] != null && p.Stage[bestIdx].Aud.Count < 5)
                {
                    _engine.AttachAudience(matchId, pid, bestIdx, audInHand);
                    var m2 = _engine.GetMatch(matchId);
                    if (m2 != null)
                        await _hubContext.Clients.Group(matchId).SendAsync("StateUpdate", m2.ToSerializable());
                    await Task.Delay(400);
                }
            }
        }

        if ((match.Phase == GamePhase.Prep1A || match.Phase == GamePhase.Prep1B) && p.MaxEv < 1)
        {
            _engine.DrawSabotage(matchId, pid);
            var m2 = _engine.GetMatch(matchId);
            if (m2 != null)
                await _hubContext.Clients.Group(matchId).SendAsync("StateUpdate", m2.ToSerializable());
            await Task.Delay(400);
        }

        _engine.AdvancePhase(matchId, pid);
        var m3 = _engine.GetMatch(matchId);
        if (m3 != null)
            await _hubContext.Clients.Group(matchId).SendAsync("StateUpdate", m3.ToSerializable());
    }

    private async Task AiSab(string matchId, GameState match)
    {
        // AI is always player B; match.Turn is "a" during sabotage
        var pid = "b";
        var p = match.GetPlayer(pid);

        var evInHand = p.Hand.FirstOrDefault(id => HeroData.GetCardType(id) == "sabotage");
        if (evInHand != null)
        {
            _engine.SelectSabotage(matchId, pid, evInHand);
        }
        else
        {
            _engine.PassSabotage(matchId, pid);
        }

        var m2 = _engine.GetMatch(matchId);
        if (m2 != null)
            await _hubContext.Clients.Group(matchId).SendAsync("StateUpdate", m2.ToSerializable());
    }

    private async Task AiPick(string matchId, GameState match)
    {
        // AI is always player B
        var pid = "b";
        var p = match.GetPlayer(pid);

        var heroOnStage = p.Stage.Select((s, i) => new { s, i }).FirstOrDefault(x => x.s != null);
        if (heroOnStage != null)
            _engine.PickPerformer(matchId, pid, heroOnStage.i);
        else
            _engine.PickNone(matchId, pid);

        var m2 = _engine.GetMatch(matchId);
        if (m2 != null)
            await _hubContext.Clients.Group(matchId).SendAsync("StateUpdate", m2.ToSerializable());
    }
}
