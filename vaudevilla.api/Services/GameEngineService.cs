using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;
using Vaudevilla.Api.Models;

namespace Vaudevilla.Api.Services
{
    // ──────────────────────────────────────────────
    // Enums
    // ──────────────────────────────────────────────
    public enum GamePhase
    {
        Init,
        Prep1A, Prep1B,
        Prep2A, Prep2B,
        Sabotage,
        PickA, PickB,
        Chain,
        GameOver
    }

    public enum ModalType
    {
        None,
        RmAud,
        PickAud,
        SwapAudFrom,
        SwapAudTo,
        CopyAudFrom,
        CopyAudTo,
        AudienceReplace,
        DeactivateAud
    }

    // ──────────────────────────────────────────────
    // Models
    // ──────────────────────────────────────────────
    public class PlayerState
    {
        public string ConnectionId { get; set; } = "";
        public string Pid { get; set; } = "";  // "a" or "b"
        public string Name { get; set; } = "";
        public List<string> Deck { get; set; } = new();
        public List<string> Hand { get; set; } = new();
        public List<string> Discard { get; set; } = new();
        public List<PerformerState?> Stage { get; set; } = new() { null, null };
        public int App { get; set; }
        public int Boo { get; set; }
        public int MaxDraw { get; set; }
        public int MaxAud { get; set; }
        public int MaxEv { get; set; }
        public int SabotagensSent { get; set; }
        public int BastidoresDraws { get; set; }
        public string? Sab { get; set; }
        public bool IsReady { get; set; }

        public PlayerState Clone()
        {
            return new PlayerState
            {
                ConnectionId = ConnectionId,
                Pid = Pid,
                Name = Name,
                Deck = new List<string>(Deck),
                Hand = new List<string>(Hand),
                Discard = new List<string>(Discard),
                Stage = Stage.Select(s => s?.Clone()).ToList(),
                App = App,
                Boo = Boo,
                MaxDraw = MaxDraw,
                MaxAud = MaxAud,
                MaxEv = MaxEv,
                SabotagensSent = SabotagensSent,
                BastidoresDraws = BastidoresDraws,
                Sab = Sab,
                IsReady = IsReady
            };
        }
    }

    public class PerformerState
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Cls { get; set; } = "";
        public string Clss { get; set; } = "";
        public int F { get; set; }
        public int C { get; set; }
        public int I { get; set; }
        public int T { get; set; }
        public List<AudienceAttach> Aud { get; set; } = new();
        // Bingo bonus
        public int BAudCount { get; set; }
        public int BFBonus { get; set; }
        // Contrato: how many confrontos a hero can take before leaving the stage
        public int Contrato { get; set; } = 2;
        public int Confrontos { get; set; }

        public PerformerState Clone()
        {
            return new PerformerState
            {
                Id = Id,
                Name = Name,
                Cls = Cls,
                Clss = Clss,
                F = F,
                C = C,
                I = I,
                T = T,
                Aud = Aud.Select(a => a.Clone()).ToList(),
                BAudCount = BAudCount,
                BFBonus = BFBonus,
                Contrato = Contrato,
                Confrontos = Confrontos
            };
        }
    }

    public class AudienceAttach
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public int BonusF { get; set; }
        public int BonusC { get; set; }
        public int BonusI { get; set; }
        public int BonusT { get; set; }
        public bool Inactive { get; set; }

        public AudienceAttach Clone()
        {
            return new AudienceAttach
            {
                Id = Id,
                Name = Name,
                BonusF = BonusF,
                BonusC = BonusC,
                BonusI = BonusI,
                BonusT = BonusT,
                Inactive = Inactive
            };
        }
    }

    public class ConfrontoState
    {
        public ConfrontoPerformer? A { get; set; }
        public ConfrontoPerformer? B { get; set; }
        public bool HasSwapTI { get; set; }
        public bool HasSwapCI { get; set; }
        // Sabotage processing queue
        public List<PendingSabotage> Queue { get; set; } = new();
        public int QueueIndex { get; set; }
        // Deferred audience actions
        public List<AudAction> RmAudQueue { get; set; } = new();
        public List<AudAction> PickAudQueue { get; set; } = new();
        public List<AudAction> SwapAudQueue { get; set; } = new();
        public List<AudAction> CopyAudQueue { get; set; } = new();
        public List<AudAction> DeactivateAudQueue { get; set; } = new();
        // Temporary logs for revert
        public List<SwapAudLog> SwapAudLog { get; set; } = new();
        public List<PickAudLog> PickAudLog { get; set; } = new();
        public List<CopyAudLog> CopyAudLog { get; set; } = new();
        // Dice
        public int D4Value { get; set; }
        public string? AttrKey { get; set; } // "_fA", "_cA", "_iA", "_tA"
        public string? AttrName { get; set; } // "Fama", "Carisma", "Improviso", "Técnica"
        public bool RerollPending { get; set; }
        public string? RerollFrom { get; set; }
        public string? RerollName { get; set; }
        // Dice animation state (for reroll)
        public bool DiceResolved { get; set; }

        public ConfrontoState Clone()
        {
            return new ConfrontoState
            {
                A = A?.Clone(),
                B = B?.Clone(),
                HasSwapTI = HasSwapTI,
                HasSwapCI = HasSwapCI,
                Queue = Queue.Select(q => q.Clone()).ToList(),
                QueueIndex = QueueIndex,
                RmAudQueue = RmAudQueue.Select(a => a.Clone()).ToList(),
                PickAudQueue = PickAudQueue.Select(a => a.Clone()).ToList(),
                SwapAudQueue = SwapAudQueue.Select(a => a.Clone()).ToList(),
                CopyAudQueue = CopyAudQueue.Select(a => a.Clone()).ToList(),
                DeactivateAudQueue = DeactivateAudQueue.Select(a => a.Clone()).ToList(),
                SwapAudLog = SwapAudLog.Select(s => s.Clone()).ToList(),
                PickAudLog = PickAudLog.Select(p => p.Clone()).ToList(),
                CopyAudLog = CopyAudLog.Select(c => c.Clone()).ToList(),
                D4Value = D4Value,
                AttrKey = AttrKey,
                AttrName = AttrName,
                RerollPending = RerollPending,
                RerollFrom = RerollFrom,
                RerollName = RerollName,
                DiceResolved = DiceResolved
            };
        }
    }

    public class ConfrontoPerformer
    {
        public string Pid { get; set; } = "";
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Clss { get; set; } = "";
        public string? Sab { get; set; }
        public int F { get; set; }
        public int C { get; set; }
        public int I { get; set; }
        public int T { get; set; }
        public List<AudienceAttach> Aud { get; set; } = new();

        // Computed
        public int AudF { get; set; }
        public int AudC { get; set; }
        public int AudI { get; set; }
        public int AudT { get; set; }
        public int FxF { get; set; }
        public int FxC { get; set; }
        public int FxI { get; set; }
        public int FxT { get; set; }
        public int FA { get; set; }
        public int CA { get; set; }
        public int IA { get; set; }
        public int TA { get; set; }

        public ConfrontoPerformer Clone()
        {
            return new ConfrontoPerformer
            {
                Pid = Pid,
                Id = Id,
                Name = Name,
                Clss = Clss,
                F = F,
                C = C,
                I = I,
                T = T,
                Aud = Aud.Select(a => a.Clone()).ToList(),
                AudF = AudF, AudC = AudC, AudI = AudI, AudT = AudT,
                FxF = FxF, FxC = FxC, FxI = FxI, FxT = FxT,
                FA = FA, CA = CA, IA = IA, TA = TA
            };
        }

        public void Recalc()
        {
            int af = 0, ac = 0, ai = 0, at = 0;
            foreach (var a in Aud)
                if (!a.Inactive) { af += a.BonusF; ac += a.BonusC; ai += a.BonusI; at += a.BonusT; }
            AudF = af; AudC = ac; AudI = ai; AudT = at;
            FA = F + AudF + FxF;
            CA = C + AudC + FxC;
            IA = I + AudI + FxI;
            TA = T + AudT + FxT;
        }

        public int GetAttr(string key) => key switch
        {
            "_fA" => FA,
            "_cA" => CA,
            "_iA" => IA,
            "_tA" => TA,
            _ => 0
        };
    }

    public class PendingSabotage
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Desc { get; set; } = "";
        public string Fx { get; set; } = "";
        public string Target { get; set; } = "";
        public string From { get; set; } = "";
        public string? Img { get; set; }
        public bool Negated { get; set; }

        public PendingSabotage Clone()
        {
            return new PendingSabotage
            {
                Id = Id, Name = Name, Desc = Desc, Fx = Fx,
                Target = Target, From = From, Img = Img, Negated = Negated
            };
        }
    }

    public class AudAction
    {
        public string Target { get; set; } = "";
        public string From { get; set; } = "";
        public string EvName { get; set; } = "";

        public AudAction Clone() => new() { Target = Target, From = From, EvName = EvName };
    }

    public class SwapAudLog
    {
        public string From { get; set; } = "";
        public string Target { get; set; } = "";
        public int FromIdx { get; set; }
        public int ToIdx { get; set; }

        public SwapAudLog Clone() => new() { From = From, Target = Target, FromIdx = FromIdx, ToIdx = ToIdx };
    }

    public class PickAudLog
    {
        public string Pid { get; set; } = "";
        public int Idx { get; set; }

        public PickAudLog Clone() => new() { Pid = Pid, Idx = Idx };
    }

    public class CopyAudLog
    {
        public string From { get; set; } = "";
        public string Target { get; set; } = "";
        public int FromIdx { get; set; }
        public int ToIdx { get; set; }

        public CopyAudLog Clone() => new() { From = From, Target = Target, FromIdx = FromIdx, ToIdx = ToIdx };
    }

    public class AppliedEffect
    {
        public string Type { get; set; } = ""; // "boo","applause","extraDraw","drawAud","winApp","fx","reroll","rmAud","pickAud","swapAud","copyAud"
        public string Target { get; set; } = "";
        public string From { get; set; } = "";
        public string Name { get; set; } = "";
        public string? CardId { get; set; }
        public int F { get; set; }
        public int C { get; set; }
        public int I { get; set; }
        public int T { get; set; }
        public bool SwapTI { get; set; }
        public bool SwapCI { get; set; }
        public bool WinApp { get; set; }

        public AppliedEffect Clone() => new()
        {
            Type = Type, Target = Target, From = From, Name = Name,
            CardId = CardId, F = F, C = C, I = I, T = T,
            SwapTI = SwapTI, SwapCI = SwapCI, WinApp = WinApp
        };
    }

    public class PendingChoice
    {
        public ModalType Type { get; set; }
        public string TargetPid { get; set; } = "";
        public string FromPid { get; set; } = "";
        public string Title { get; set; } = "";
        public string Body { get; set; } = "";
        public string HeroName { get; set; } = "";
        public string OwnerName { get; set; } = "";
        public List<AudienceAttach> Options { get; set; } = new();
        public bool IsSecondStep { get; set; }
        public int FirstChoiceIdx { get; set; }
        public int PendingHeroIdx { get; set; }
        public string PendingCardId { get; set; } = "";
    }

    public class ConfrontoResult
    {
        public string AttrName { get; set; } = "";
        public string AttrKey { get; set; } = "";
        public int VA { get; set; }
        public int VB { get; set; }
        public string? Winner { get; set; }
        public string? Loser { get; set; }
        public bool Tie { get; set; }
        public List<string> Log { get; set; } = new();
    }

    public class GameState
    {
        public string MatchId { get; set; } = "";
        public PlayerState Player1 { get; set; } = new();
        public PlayerState Player2 { get; set; } = new();
        public List<string> SharedSabotageDeck { get; set; } = new();
        public GamePhase Phase { get; set; } = GamePhase.Init;
        public string Turn { get; set; } = "a";
        public bool IsAI { get; set; }
        public int CurrentCycle { get; set; } = 1;
        public string? Winner { get; set; }
        // Confronto (null when not in chain)
        public ConfrontoState? Confronto { get; set; }
        // Pending modal choice
        public PendingChoice? PendingChoice { get; set; }
        public List<AppliedEffect> AppliedEffects { get; set; } = new();
        public List<object> LogEntries { get; set; } = new();

        public PlayerState GetPlayer(string pid) => pid == "a" ? Player1 : Player2;
        public PlayerState GetPlayerByConnection(string connId) =>
            Player1.ConnectionId == connId ? Player1 :
            Player2.ConnectionId == connId ? Player2 : null;
        public string GetPidByConnection(string connId) =>
            Player1.ConnectionId == connId ? "a" :
            Player2.ConnectionId == connId ? "b" : "";
        public PlayerState GetOpponent(string pid) => pid == "a" ? Player2 : Player1;

        public GameState Clone()
        {
            return new GameState
            {
                MatchId = MatchId,
                Player1 = Player1.Clone(),
                Player2 = Player2.Clone(),
                SharedSabotageDeck = new List<string>(SharedSabotageDeck),
                Phase = Phase,
                Turn = Turn,
                IsAI = IsAI,
                CurrentCycle = CurrentCycle,
                Winner = Winner,
                Confronto = Confronto?.Clone(),
                PendingChoice = PendingChoice != null ? new PendingChoice
                {
                    Type = PendingChoice.Type,
                    TargetPid = PendingChoice.TargetPid,
                    FromPid = PendingChoice.FromPid,
                    Title = PendingChoice.Title,
                    Body = PendingChoice.Body,
                    HeroName = PendingChoice.HeroName,
                    OwnerName = PendingChoice.OwnerName,
                    Options = PendingChoice.Options.Select(o => o.Clone()).ToList(),
                    IsSecondStep = PendingChoice.IsSecondStep,
                    FirstChoiceIdx = PendingChoice.FirstChoiceIdx
                } : null,
                AppliedEffects = AppliedEffects.Select(e => e.Clone()).ToList(),
                LogEntries = new List<object>(LogEntries)
            };
        }

        public object ToSerializable(string yourPid = null)
        {
            return new
            {
                matchId = MatchId,
                p = new {
                    a = SerializePlayer(Player1),
                    b = SerializePlayer(Player2)
                },
                sabotageDeckSize = SharedSabotageDeck.Count,
                phase = Phase.ToString(),
                turn = Turn,
                currentCycle = CurrentCycle,
                gameOver = Phase == GamePhase.GameOver,
                winner = Winner,
                yourPid = yourPid,
                pendingChoice = PendingChoice != null ? new
                {
                    type = PendingChoice.Type.ToString(),
                    targetPid = PendingChoice.TargetPid,
                    fromPid = PendingChoice.FromPid,
                    title = PendingChoice.Title,
                    body = PendingChoice.Body,
                    heroName = PendingChoice.HeroName,
                    ownerName = PendingChoice.OwnerName,
                    options = PendingChoice.Options.Select(o => new
                    {
                        id = o.Id, name = o.Name, f = o.BonusF, c = o.BonusC,
                        i = o.BonusI, t = o.BonusT, inactive = o.Inactive
                    }),
                    isSecondStep = PendingChoice.IsSecondStep,
                    firstChoiceIdx = PendingChoice.FirstChoiceIdx
                } : null,
                confronto = Confronto != null ? SerializeConfronto() : null,
                log = LogEntries
            };
        }

        private object SerializePlayer(PlayerState p)
        {
            return new
            {
                name = p.Name,
                deckSize = p.Deck.Count,
                hand = p.Hand,
                discard = p.Discard,
                discardSize = p.Discard.Count,
                stage = p.Stage.Select(s => s != null ? new
                {
                    id = s.Id,
                    name = s.Name,
                    cls = s.Cls,
                    clss = s.Clss,
                    f = s.F, c = s.C, i = s.I, t = s.T,
                    aud = s.Aud.Select(a => new
                    {
                        id = a.Id, name = a.Name,
                        f = a.BonusF, c = a.BonusC, i = a.BonusI, t = a.BonusT,
                        _deactivated = a.Inactive
                    }),
                    bAudCount = s.BAudCount,
                    bFBonus = s.BFBonus
                } : null),
                app = p.App,
                boo = p.Boo,
                maxDraw = p.MaxDraw,
                maxAud = p.MaxAud,
                maxEv = p.MaxEv,
                sabotagensSent = p.SabotagensSent,
                sab = p.Sab,
                isReady = p.IsReady
            };
        }

        private object SerializeConfronto()
        {
            if (Confronto == null) return null;
            var c = Confronto;
            return new
            {
                a = c.A != null ? new
                {
                    pid = c.A.Pid, id = c.A.Id, name = c.A.Name, clss = c.A.Clss, sab = c.A.Sab,
                    f = c.A.F, c = c.A.C, i = c.A.I, t = c.A.T,
                    aud = c.A.Aud.Select(a => new
                    {
                        id = a.Id, name = a.Name,
                        f = a.BonusF, c = a.BonusC, i = a.BonusI, t = a.BonusT,
                        _deactivated = a.Inactive
                    }),
                    _fA = c.A.FA, _cA = c.A.CA, _iA = c.A.IA, _tA = c.A.TA,
                    _audF = c.A.AudF, _audC = c.A.AudC, _audI = c.A.AudI, _audT = c.A.AudT,
                    _fxF = c.A.FxF, _fxC = c.A.FxC, _fxI = c.A.FxI, _fxT = c.A.FxT
                } : null,
                b = c.B != null ? new
                {
                    pid = c.B.Pid, id = c.B.Id, name = c.B.Name, clss = c.B.Clss, sab = c.B.Sab,
                    f = c.B.F, c = c.B.C, i = c.B.I, t = c.B.T,
                    aud = c.B.Aud.Select(a => new
                    {
                        id = a.Id, name = a.Name,
                        f = a.BonusF, c = a.BonusC, i = a.BonusI, t = a.BonusT,
                        _deactivated = a.Inactive
                    }),
                    _fA = c.B.FA, _cA = c.B.CA, _iA = c.B.IA, _tA = c.B.TA,
                    _audF = c.B.AudF, _audC = c.B.AudC, _audI = c.B.AudI, _audT = c.B.AudT,
                    _fxF = c.B.FxF, _fxC = c.B.FxC, _fxI = c.B.FxI, _fxT = c.B.FxT
                } : null,
                queueSize = c.Queue.Count,
                queueIndex = c.QueueIndex,
                queue = c.Queue.Select(e => new
                {
                    id = e.Id, name = e.Name, fx = e.Fx, desc = e.Desc,
                    target = e.Target, from = e.From, negated = e.Negated
                }),
                d4Value = c.D4Value,
                attrKey = c.AttrKey,
                attrName = c.AttrName,
                rerollPending = c.RerollPending,
                rerollFrom = c.RerollFrom,
                diceResolved = c.DiceResolved
            };
        }
    }

    // ──────────────────────────────────────────────
    // Game Engine Service
    // ──────────────────────────────────────────────
    public class GameEngineService
    {
        private readonly ConcurrentDictionary<string, GameState> _matches = new();
        private static readonly Random _rng = new();
        private static readonly string[] _allHeroIds = HeroData.AllHeroIds;
        private static readonly string[] _allAudienceIds = HeroData.AllAudienceIds;
        private static readonly string[] _allSabotageIds = HeroData.AllSabotageIds;

        public GameState GetOrCreateMatch(string matchId, bool isAi = false)
        {
            if (matchId != null && matchId.StartsWith("ai-", StringComparison.OrdinalIgnoreCase))
            {
                isAi = true;
            }
            var m = _matches.GetOrAdd(matchId, id => new GameState
            {
                MatchId = id,
                IsAI = isAi,
                Phase = GamePhase.Init
            });
            m.Player1.Pid = "a";
            m.Player2.Pid = "b";
            if (isAi)
            {
                m.IsAI = true;
            }
            return m;
        }

        public GameState? GetMatch(string matchId)
        {
            _matches.TryGetValue(matchId, out var match);
            return match;
        }

        public void RemoveMatch(string matchId)
        {
            _matches.TryRemove(matchId, out _);
        }

        // ── Player Assignment ──
        public string AssignPlayer(string matchId, string connectionId)
        {
            var m = GetOrCreateMatch(matchId);
            if (string.IsNullOrEmpty(m.Player1.ConnectionId))
            {
                m.Player1.ConnectionId = connectionId;
                m.Player1.Pid = "a";
                return "a";
            }
            if (m.Player1.ConnectionId == connectionId) return "a";
            if (string.IsNullOrEmpty(m.Player2.ConnectionId))
            {
                m.Player2.ConnectionId = connectionId;
                m.Player2.Pid = "b";
                return "b";
            }
            return m.Player2.Pid;
        }

        // ── Match Initialization ──
        public void StartMatch(string matchId, string p1Name, string p2Name,
            List<string> p1DeckIds, List<string> p2DeckIds, List<string>? sharedSabotages = null)
        {
            var m = GetOrCreateMatch(matchId);
            m.Player1.Name = p1Name;
            m.Player2.Name = p2Name;

            // Resolve decks
            var (deck1, sabotages1) = ResolveDeck(p1DeckIds);
            var (deck2, sabotages2) = ResolveDeck(p2DeckIds);
            Shuffle(deck1); Shuffle(deck2);
            m.Player1.Deck = deck1;
            m.Player2.Deck = deck2;

            // Shared sabotage deck: combine all sabotages from both decks + sharedSabotages + default pool if empty
            var allSabotages = new List<string>();
            allSabotages.AddRange(sabotages1);
            allSabotages.AddRange(sabotages2);
            if (sharedSabotages != null) allSabotages.AddRange(sharedSabotages);
            if (allSabotages.Count == 0)
            {
                allSabotages.AddRange(new[] { "e1", "e2", "e3", "e4", "e5", "e6", "e7", "e8", "e9", "e10", "eb1", "eb2", "eb5", "eb6", "em1", "em8", "eg4", "eg7", "ep1", "ep4" });
            }
            Shuffle(allSabotages);
            m.SharedSabotageDeck = allSabotages;

            // Deal initial hands: 4 cards from deck per player
            for (int i = 0; i < 4 && m.Player1.Deck.Count > 0; i++)
            {
                var c = m.Player1.Deck[^1];
                m.Player1.Deck.RemoveAt(m.Player1.Deck.Count - 1);
                m.Player1.Hand.Add(c);
            }
            for (int i = 0; i < 4 && m.Player2.Deck.Count > 0; i++)
            {
                var c = m.Player2.Deck[^1];
                m.Player2.Deck.RemoveAt(m.Player2.Deck.Count - 1);
                m.Player2.Hand.Add(c);
            }

            m.Phase = GamePhase.Prep1A;
            m.Turn = "a";
            m.CurrentCycle = 1;

            // AutoDraw for Prep1A (cycle 1) — draws 1 deck + 1 sabotage for player A
            AutoDraw(m.MatchId);
        }

        private (List<string> deck, List<string> sabotages) ResolveDeck(List<string> ids)
        {
            var deck = new List<string>();
            var sabotages = new List<string>();
            foreach (var id in ids)
            {
                var type = HeroData.GetCardType(id);
                if (type == "sabotage")
                    sabotages.Add(id);
                else
                    deck.Add(id);
            }
            return (deck, sabotages);
        }

        // ── Auto Draw ──
        public string? AutoDraw(string matchId)
        {
            var m = GetMatch(matchId);
            if (m == null) return "match not found";
            var pid = m.Turn;
            var p = m.GetPlayer(pid);

            if (m.Phase == GamePhase.Sabotage || m.Phase == GamePhase.PickA ||
                m.Phase == GamePhase.PickB || m.Phase == GamePhase.Chain)
                return null;

            // Always draw 1 card from personal deck
            if (p.Deck.Count > 0)
            {
                var card = p.Deck[^1];
                p.Deck.RemoveAt(p.Deck.Count - 1);
                p.Hand.Add(card);
                p.MaxDraw++;
                AddLog(m, $"{p.Name} comprou 1 carta do deck.");
            }

            // Always draw 1 sabotage card from shared pile in any prep phase
            if (m.SharedSabotageDeck.Count > 0)
            {
                var ev = m.SharedSabotageDeck[^1];
                m.SharedSabotageDeck.RemoveAt(m.SharedSabotageDeck.Count - 1);
                p.Hand.Add(ev);
                p.MaxEv++;
                AddLog(m, $"{p.Name} comprou um sabotagem do baralho compartilhado.");
            }

            return null;
        }

        // ── Game Actions ──
        public string? DrawCard(string matchId, string pid)
        {
            var m = GetMatch(matchId);
            if (m == null) return "match not found";
            var p = m.GetPlayer(pid);
            if (p.MaxDraw >= 1) return "Ja comprou 1 carta neste turno!";
            if (p.Deck.Count == 0) return "Deck vazio!";
            var card = p.Deck[^1];
            p.Deck.RemoveAt(p.Deck.Count - 1);
            p.Hand.Add(card);
            p.MaxDraw++;
            return null;
        }

        public string? PlayHero(string matchId, string pid, int stageIdx, string cardId)
        {
            var m = GetMatch(matchId);
            if (m == null) return "match not found";
            var p = m.GetPlayer(pid);
            if (stageIdx < 0 || stageIdx > 1) return "Slot invalido";
            var resolvedCardId = HeroData.ResolveId(cardId);
            var idx = p.Hand.FindIndex(id => HeroData.ResolveId(id).Equals(resolvedCardId, StringComparison.OrdinalIgnoreCase));
            if (idx == -1) return "Carta nao encontrada na mao";
            var cardType = HeroData.GetCardType(resolvedCardId);
            if (cardType != "hero") return "Nao e uma carta de heroi";
            var heroData = HeroData.GetHero(resolvedCardId);
            if (heroData == null) return "Heroi nao encontrado";

            // If slot is occupied, discard its audience cards and replace hero
            if (p.Stage[stageIdx] != null)
            {
                var oldHero = p.Stage[stageIdx];
                if (oldHero != null)
                {
                    p.Discard.Add(oldHero.Id);
                    if (oldHero.Aud != null)
                    {
                        foreach (var aud in oldHero.Aud)
                        {
                            p.Discard.Add(aud.Id);
                        }
                    }
                    AddLog(m, $"{p.Name} substituiu {oldHero.Name} por {heroData.Value.name}.");
                }
            }

            p.Hand.RemoveAt(idx);
            p.Stage[stageIdx] = new PerformerState
            {
                Id = resolvedCardId,
                Name = heroData.Value.name,
                Cls = heroData.Value.cls,
                Clss = heroData.Value.clss,
                F = heroData.Value.f,
                C = heroData.Value.c,
                I = heroData.Value.i,
                T = heroData.Value.t,
                Aud = new List<AudienceAttach>(),
                BAudCount = 0,
                BFBonus = 0,
                Contrato = heroData.Value.contrato,
                Confrontos = 0
            };
            return null;
        }

        private int FindCardInHand(PlayerState p, string cardId)
        {
            if (string.IsNullOrEmpty(cardId)) return -1;
            var resolvedCardId = HeroData.ResolveId(cardId);

            // Exact ID or resolved canonical ID match
            var idx = p.Hand.FindIndex(id => 
                id.Equals(cardId, StringComparison.OrdinalIgnoreCase) ||
                HeroData.ResolveId(id).Equals(resolvedCardId, StringComparison.OrdinalIgnoreCase)
            );

            return idx;
        }

        public string? AttachAudience(string matchId, string pid, int heroIdx, string cardId)
        {
            var m = GetMatch(matchId);
            if (m == null) return "match not found";
            var p = m.GetPlayer(pid);
            if (p.MaxAud >= 2) return "Maximo de 2 anexos por fase";
            if (heroIdx < 0 || heroIdx > 1) return "Slot invalido";
            var hero = p.Stage[heroIdx];
            if (hero == null) return "Nenhum heroi neste slot";

            var idx = FindCardInHand(p, cardId);
            if (idx == -1) return "Carta nao encontrada na mao";

            var actualCardId = p.Hand[idx];
            var canonicalId = HeroData.ResolveId(actualCardId);
            var audData = HeroData.GetAudience(canonicalId) ?? HeroData.GetAudience("a1");

            p.Hand.RemoveAt(idx);

            if (hero.Aud.Count >= 5)
            {
                var replaced = hero.Aud[0];
                p.Discard.Add(replaced.Id);
                hero.Aud.RemoveAt(0);
            }

            hero.Aud.Add(new AudienceAttach
            {
                Id = canonicalId,
                Name = audData.Value.name,
                BonusF = audData.Value.f,
                BonusC = audData.Value.c,
                BonusI = audData.Value.i,
                BonusT = audData.Value.t
            });
            p.MaxAud++;

            if (hero.Id == "hb1" || hero.Name.Equals("Bingo", StringComparison.OrdinalIgnoreCase))
            {
                hero.BAudCount++;
                if (hero.BAudCount % 2 == 0)
                {
                    hero.BFBonus++;
                    AddLog(m, $"{hero.Name} ganhou +1 Fama (Bingo)!");
                }
            }

            AddLog(m, $"{p.Name} equipou \"{audData.Value.name}\" em {hero.Name}.");
            return null;
        }

        public string? ReplaceAudience(string matchId, string pid, int heroIdx, int oldAudIdx, string newCardId)
        {
            var m = GetMatch(matchId);
            if (m == null) return "match not found";
            var p = m.GetPlayer(pid);
            if (p.MaxAud >= 2) return "Maximo de 2 anexos por fase";
            var hero = p.Stage[heroIdx];
            if (hero == null) return "Sem heroi";
            if (oldAudIdx < 0 || oldAudIdx >= hero.Aud.Count) return "Indice invalido";

            var cardIdx = FindCardInHand(p, newCardId);
            if (cardIdx == -1) return "Carta nao encontrada";

            var actualCardId = p.Hand[cardIdx];
            var canonicalId = HeroData.ResolveId(actualCardId);
            var audData = HeroData.GetAudience(canonicalId) ?? HeroData.GetAudience("a1");
            var replaced = hero.Aud[oldAudIdx];

            hero.Aud[oldAudIdx] = new AudienceAttach
            {
                Id = canonicalId,
                Name = audData.Value.name,
                BonusF = audData.Value.f,
                BonusC = audData.Value.c,
                BonusI = audData.Value.i,
                BonusT = audData.Value.t
            };
            p.Hand.RemoveAt(cardIdx);
            p.Discard.Add(replaced.Id);
            p.MaxAud++;
            AddLog(m, $"{p.Name} substituiu \"{replaced.Name}\" por \"{audData.Value.name}\".");
            return null;
        }

        public string? DrawSabotage(string matchId, string pid)
        {
            var m = GetMatch(matchId);
            if (m == null) return "match not found";
            var p = m.GetPlayer(pid);
            if (p.MaxEv >= 1) return "Ja comprou 1 sabotagem neste turno!";
            if (m.SharedSabotageDeck.Count == 0) return "Deck de sabotagens vazio!";
            var ev = m.SharedSabotageDeck[^1];
            m.SharedSabotageDeck.RemoveAt(m.SharedSabotageDeck.Count - 1);
            p.Hand.Add(ev);
            p.MaxEv++;
            return null;
        }

        public string? SendToSabotagens(string matchId, string pid, string cardId)
        {
            var m = GetMatch(matchId);
            if (m == null) return "match not found";
            var p = m.GetPlayer(pid);
            bool isPrep = m.Phase == GamePhase.Prep1A || m.Phase == GamePhase.Prep1B ||
                         m.Phase == GamePhase.Prep2A || m.Phase == GamePhase.Prep2B;
            if (!isPrep) return "Ação permitida apenas nas fases de preparação!";
            if (p.SabotagensSent >= 2) return "Você já enviou 2 sabotagens para os bastidores!";
            if (string.IsNullOrEmpty(cardId) || !p.Hand.Contains(cardId)) return "Carta não encontrada na mão!";

            p.Hand.Remove(cardId);
            // Vai para os bastidores (descarte do jogador)...
            p.Discard.Add(cardId);
            p.SabotagensSent++;
            // ...e compra 1 do PRÓPRIO deck (máx. 3 por turno; nunca da pilha de sabotagens).
            if (p.BastidoresDraws < 3 && p.Deck.Count > 0)
            {
                var c = p.Deck[^1];
                p.Deck.RemoveAt(p.Deck.Count - 1);
                p.Hand.Add(c);
                p.BastidoresDraws++;
            }
            return null;
        }

        // ── Phase Transitions ──
        public string? AdvancePhase(string matchId, string pid)
        {
            var m = GetMatch(matchId);
            if (m == null) return "match not found";
            if (m.Turn != pid) return "Nao e seu turno";
            var p = m.GetPlayer(pid);
            p.IsReady = true;

            // Wait for both players in sabotage
            if (m.Phase == GamePhase.Sabotage)
            {
                var other = m.GetOpponent(pid);
                if (!other.IsReady && !(m.IsAI && other.Pid == "b"))
                    return "WAITING";
            }
            if (m.Phase == GamePhase.PickA || m.Phase == GamePhase.PickB)
            {
                // Pick phase handled separately
                return "use PickPerformer";
            }

            DoAdvancePhase(m);
            return null;
        }

        private void DoAdvancePhase(GameState m)
        {
            m.Player1.IsReady = false;
            m.Player2.IsReady = false;

            switch (m.Phase)
            {
                case GamePhase.Prep1A:
                    m.Phase = GamePhase.Prep1B;
                    m.Turn = "b";
                    m.Player1.MaxAud = 0;
                    m.Player2.MaxAud = 0;
                    AutoDraw(m.MatchId);
                    break;
                case GamePhase.Prep1B:
                    m.Phase = GamePhase.Prep2A;
                    m.Turn = "a";
                    m.Player1.MaxAud = 0;
                    m.Player2.MaxAud = 0;
                    AutoDraw(m.MatchId);
                    break;
                case GamePhase.Prep2A:
                    m.Phase = GamePhase.Prep2B;
                    m.Turn = "b";
                    m.Player1.MaxAud = 0;
                    m.Player2.MaxAud = 0;
                    AutoDraw(m.MatchId);
                    break;
                case GamePhase.Prep2B:
                    m.Phase = GamePhase.Sabotage;
                    m.Turn = "a";
                    m.Player1.IsReady = false;
                    m.Player2.IsReady = false;
                    break;
                case GamePhase.Sabotage:
                    // Both have set sab or passed
                    ApplySabotage(m);
                    m.Phase = GamePhase.PickA;
                    m.Turn = "a";
                    break;
                case GamePhase.PickA:
                    m.Phase = GamePhase.PickB;
                    m.Turn = "b";
                    break;
                case GamePhase.PickB:
                    m.Phase = GamePhase.Chain;
                    StartConfronto(m);
                    break;
                case GamePhase.Chain:
                    // Handled separately (close confronto)
                    break;
            }
        }

        private void ApplySabotage(GameState m)
        {
            void ProcessPlayerSab(PlayerState p)
            {
                if (p.Sab != null)
                {
                    var target = p.Pid == "a" ? "b" : "a";
                    var evData = HeroData.GetSabotage(p.Sab);
                    if (evData != null)
                    {
                        var fx = evData.Value.fx;
                        var targetP = m.GetPlayer(target);

                        // Immediate effects
                        switch (fx)
                        {
                            case "boo":
                                targetP.Boo++;
                                AddLog(m, $"{targetP.Name} +1 Vaia!");
                                break;
                            case "applause":
                                p.App++;
                                AddLog(m, $"{p.Name} +1 Aplauso!");
                                break;
                            case "extraDraw":
                                p.MaxDraw--;
                                AddLog(m, $"{p.Name}: comprara 1 carta extra na proxima preparacao.");
                                break;
                            case "drawAud":
                                var audIds = HeroData.AllAudienceIds
                                    .Except(p.Hand)
                                    .Except(p.Stage.Where(s => s != null).SelectMany(s => s.Aud.Select(a => a.Id)))
                                    .ToArray();
                                if (audIds.Length > 0)
                                {
                                    var drawn = audIds[_rng.Next(audIds.Length)];
                                    p.Hand.Add(drawn);
                                    var audN = HeroData.GetAudience(drawn);
                                    AddLog(m, $"{p.Name} comprou publico \"{audN?.name ?? drawn}\".");
                                }
                                break;
                            case "winApp":
                                AddLog(m, $"{p.Name}: Se vencer ganha +1 Aplauso.");
                                m.AppliedEffects.Add(new AppliedEffect { Type = "winApp", Target = target, From = p.Pid, Name = evData.Value.name, WinApp = true });
                                break;
                        }

                        // Queue for chain processing
                        if (fx == "rmAud" || fx == "pickAud" || fx == "swapAud" || fx == "copyAud" ||
                            fx == "negate" || fx.StartsWith("buff") || fx.StartsWith("nerf") ||
                            fx == "swapTI" || fx == "swapCI" || fx == "reroll" || fx == "winApp" || fx == "deactivateAud")
                        {
                            if (m.Confronto == null) m.Confronto = new ConfrontoState();
                            m.Confronto.Queue.Add(new PendingSabotage
                            {
                                Id = evData.Value.id,
                                Name = evData.Value.name,
                                Desc = evData.Value.desc,
                                Fx = fx,
                                Target = target,
                                From = p.Pid,
                                Negated = false
                            });
                        }
                    }
                }
            }

            ProcessPlayerSab(m.Player1);
            ProcessPlayerSab(m.Player2);
        }

        // ── Sabotage Selection ──
        public string? SelectSabotage(string matchId, string pid, string cardId)
        {
            var m = GetMatch(matchId);
            if (m == null) return "match not found";
            if (m.Phase != GamePhase.Sabotage) return "Nao esta na fase de sabotagem";
            var p = m.GetPlayer(pid);
            var idx = p.Hand.IndexOf(cardId);
            if (idx == -1) return "Carta nao encontrada";
            var cardType = HeroData.GetCardType(cardId);
            if (cardType != "sabotage") return "Nao e um sabotagem";
            p.Hand.RemoveAt(idx);
            p.Discard.Add(cardId);
            p.Sab = cardId;
            p.IsReady = true;
            AddLog(m, $"{p.Name} escolheu sabotagem.");
            return null;
        }

        public string? PassSabotage(string matchId, string pid)
        {
            var m = GetMatch(matchId);
            if (m == null) return "match not found";
            var p = m.GetPlayer(pid);
            p.IsReady = true;
            AddLog(m, $"{p.Name} passou a sabotagem.");
            return null;
        }

        // ── Phase Advance Helpers (for Hub-controlled flows) ──
        public void ForceAdvance(string matchId)
        {
            var m = GetMatch(matchId);
            if (m == null) return;
            DoAdvancePhase(m);
        }

        public void AdvancePickPhase(string matchId)
        {
            var m = GetMatch(matchId);
            if (m == null) return;
            if (m.Phase == GamePhase.PickA)
            {
                m.Phase = GamePhase.PickB;
                m.Turn = "b";
                m.Player1.IsReady = false;
                m.Player2.IsReady = false;
            }
            else if (m.Phase == GamePhase.PickB)
            {
                m.Phase = GamePhase.Chain;
                m.GetPlayer("a").IsReady = false;
                m.GetPlayer("b").IsReady = false;
                StartConfronto(m);
            }
        }

        // ── Performer Selection ──
        public string? PickPerformer(string matchId, string pid, int heroIdx)
        {
            var m = GetMatch(matchId);
            if (m == null) return "match not found";
            if (m.Turn != pid) return "Nao e seu turno";
            var expectedPhase = pid == "a" ? GamePhase.PickA : GamePhase.PickB;
            if (m.Phase != expectedPhase) return "Fase errada";
            var p = m.GetPlayer(pid);
            if (heroIdx < 0 || heroIdx > 1) return "Slot invalido";
            var hero = p.Stage[heroIdx];
            if (hero == null) return "Nenhum heroi neste slot";
            if (m.Confronto == null) m.Confronto = new ConfrontoState();
            var cp = new ConfrontoPerformer
            {
                Pid = pid,
                Id = hero.Id,
                Name = hero.Name,
                Clss = hero.Clss,
                F = hero.F,
                C = hero.C,
                I = hero.I,
                T = hero.T,
                Aud = hero.Aud.Select(a => a.Clone()).ToList()
            };
            cp.Recalc();
            if (pid == "a") m.Confronto.A = cp;
            else m.Confronto.B = cp;
            p.IsReady = true;
            AddLog(m, $"{p.Name} escolheu \"{hero.Name}\".");
            return null;
        }

        public string? PickNone(string matchId, string pid)
        {
            var m = GetMatch(matchId);
            if (m == null) return "match not found";
            if (m.Confronto == null) m.Confronto = new ConfrontoState();
            // Create a placeholder performer with 0 attributes when player has no hero
            var placeholder = new ConfrontoPerformer
            {
                Pid = pid,
                Id = "none",
                Name = "-",
                Clss = "Sem Performer",
                F = 0, C = 0, I = 0, T = 0
            };
            placeholder.Recalc();
            if (pid == "a") m.Confronto.A = placeholder;
            else m.Confronto.B = placeholder;
            m.GetPlayer(pid).IsReady = true;
            AddLog(m, $"{m.GetPlayer(pid).Name} não tem performer. Entrando com placeholder (0 atributos).");
            return null;
        }

        // ── Confronto Start ──
        private void StartConfronto(GameState m)
        {
            var c = m.Confronto;
            if (c == null) return;

            // Both null → cancel
            if (c.A == null && c.B == null)
            {
                m.Player1.Sab = null; m.Player2.Sab = null;
                AddLog(m, "Nenhum performer! Ciclo cancelado.");
                EndCycle(m);
                return;
            }

            // One null → WO
            if (c.A == null || c.B == null)
            {
                var winner = c.A != null ? "a" : "b";
                var loser = c.A != null ? "b" : "a";
                m.Player1.Sab = null; m.Player2.Sab = null;
                m.GetPlayer(winner).App++;
                m.GetPlayer(loser).Boo++;
                AddLog(m, $"{m.GetPlayer(winner).Name} venceu por WO! +1 Aplauso.");
                AddLog(m, $"{m.GetPlayer(loser).Name} perdeu por WO! +1 Vaia.");
                EndCycle(m);
                return;
            }

            if (c.A != null) { c.A.Sab = m.Player1.Sab; m.Player1.Sab = null; }
            if (c.B != null) { c.B.Sab = m.Player2.Sab; m.Player2.Sab = null; }

            // Both present → compute base stats
            c.A.Recalc();
            c.B.Recalc();
            m.Phase = GamePhase.Chain;
        }

        // ── Confronto Sabotage Processing ──
        public void ProcessNextSabotage(GameState m)
        {
            var c = m.Confronto;
            if (c == null || c.QueueIndex >= c.Queue.Count)
            {
                // All sabotages processed, handle deferred queues
                if (c.RmAudQueue.Count > 0 || c.PickAudQueue.Count > 0 ||
                    c.SwapAudQueue.Count > 0 || c.CopyAudQueue.Count > 0 || c.DeactivateAudQueue.Count > 0)
                {
                    ProcessDeferredQueues(m);
                    return;
                }

                // Finalize: apply swapTI
                if (c.HasSwapTI)
                {
                    (c.A.IA, c.A.TA) = (c.A.TA, c.A.IA);
                    (c.B.IA, c.B.TA) = (c.B.TA, c.B.IA);
                }

                // Finalize: apply swapCI
                if (c.HasSwapCI)
                {
                    (c.A.IA, c.A.CA) = (c.A.CA, c.A.IA);
                    (c.B.IA, c.B.CA) = (c.B.CA, c.B.IA);
                }

                // Ready for dice
                c.DiceResolved = false;
                return;
            }

            var ev = c.Queue[c.QueueIndex];
            c.QueueIndex++;

            if (ev.Negated)
            {
                AddLog(m, $"\"{ev.Name}\" foi anulado!");
                ProcessNextSabotage(m);
                return;
            }

            var target = m.GetPlayer(ev.Target);
            var from = m.GetPlayer(ev.From);
            var targetP = c.A.Pid == ev.Target ? c.A : c.B;
            var fromP = c.A.Pid == ev.From ? c.A : c.B;

            // Determine target stat (buff → from, nerf → target)
            var statTarget = ev.Fx.StartsWith("buff") ? fromP : targetP;
            var statOwnerPid = ev.Fx.StartsWith("buff") ? ev.From : ev.Target;

            switch (ev.Fx)
            {
                case "boo":
                    target.Boo++;
                    m.AppliedEffects.Add(new AppliedEffect { Type = "boo", Target = ev.Target, From = ev.From, Name = ev.Name });
                    AddLog(m, $"{target.Name} +1 Vaia!");
                    break;
                case "applause":
                    from.App++;
                    m.AppliedEffects.Add(new AppliedEffect { Type = "applause", Target = ev.Target, From = ev.From, Name = ev.Name });
                    AddLog(m, $"{from.Name} +1 Aplauso!");
                    break;
                case "rmAud":
                    c.RmAudQueue.Add(new AudAction { Target = ev.Target, From = ev.From, EvName = ev.Name });
                    m.AppliedEffects.Add(new AppliedEffect { Type = "rmAud", Target = ev.Target, From = ev.From, Name = ev.Name });
                    break;
                case "pickAud":
                    c.PickAudQueue.Add(new AudAction { Target = ev.Target, From = ev.From, EvName = ev.Name });
                    m.AppliedEffects.Add(new AppliedEffect { Type = "pickAud", Target = ev.Target, From = ev.From, Name = ev.Name });
                    break;
                case "swapAud":
                    c.SwapAudQueue.Add(new AudAction { Target = ev.Target, From = ev.From, EvName = ev.Name });
                    m.AppliedEffects.Add(new AppliedEffect { Type = "swapAud", Target = ev.Target, From = ev.From, Name = ev.Name });
                    break;
                case "copyAud":
                    c.CopyAudQueue.Add(new AudAction { Target = ev.Target, From = ev.From, EvName = ev.Name });
                    m.AppliedEffects.Add(new AppliedEffect { Type = "copyAud", Target = ev.Target, From = ev.From, Name = ev.Name });
                    break;
                case "drawAud":
                {
                    var available = HeroData.AllAudienceIds
                        .Except(from.Hand)
                        .Except(from.Stage.Where(s => s != null).SelectMany(s => s.Aud.Select(a => a.Id)))
                        .ToArray();
                    if (available.Length > 0)
                    {
                        var chosen = available[_rng.Next(available.Length)];
                        from.Hand.Add(chosen);
                        var audN = HeroData.GetAudience(chosen);
                        m.AppliedEffects.Add(new AppliedEffect { Type = "drawAud", Target = ev.Target, From = ev.From, Name = ev.Name, CardId = chosen });
                        AddLog(m, $"{from.Name} comprou publico \"{audN?.name ?? chosen}\".");
                    }
                    break;
                }
                case "winApp":
                    m.AppliedEffects.Add(new AppliedEffect { Type = "winApp", Target = ev.Target, From = ev.From, Name = ev.Name, WinApp = true });
                    AddLog(m, $"{from.Name}: Se vencer ganha +1 Aplauso.");
                    break;
                case "negate":
                {
                    // Find opponent's sabotage in remaining queue
                    var otherIdx = c.Queue.FindIndex(c.QueueIndex, e => e.From != ev.From && !e.Negated);
                    if (otherIdx >= 0)
                    {
                        c.Queue[otherIdx].Negated = true;
                        AddLog(m, $"💫 {from.Name} anulou \"{c.Queue[otherIdx].Name}\"!");
                    }
                    else
                    {
                        // Try to revert last applied effect from opponent
                        var lastOther = m.AppliedEffects.AsEnumerable().Reverse()
                            .FirstOrDefault(e => e.From != ev.From && e.Type != "reroll");
                        if (lastOther != null)
                        {
                            RevertEffect(m, lastOther);
                            AddLog(m, $"💫 {from.Name} desfez \"{lastOther.Name}\"!");
                        }
                        else
                            AddLog(m, $"{from.Name} usou negacao mas nada foi encontrado.");
                    }
                    break;
                }
                case "deactivateAud":
                {
                    c.DeactivateAudQueue.Add(new AudAction { Target = ev.Target, From = ev.From, EvName = ev.Name });
                    m.AppliedEffects.Add(new AppliedEffect { Type = "deactivateAud", Target = ev.Target, From = ev.From, Name = ev.Name });
                    break;
                }
                case "reroll":
                    c.RerollPending = true;
                    c.RerollFrom = ev.From;
                    c.RerollName = ev.Name;
                    m.AppliedEffects.Add(new AppliedEffect { Type = "reroll", Target = ev.Target, From = ev.From, Name = ev.Name });
                    break;
                case "extraDraw":
                    from.MaxDraw--;
                    m.AppliedEffects.Add(new AppliedEffect { Type = "extraDraw", Target = ev.Target, From = ev.From, Name = ev.Name });
                    AddLog(m, $"{from.Name}: comprara 1 carta extra na proxima preparacao.");
                    break;
                case "swapTI":
                    c.HasSwapTI = true;
                    m.AppliedEffects.Add(new AppliedEffect { Type = "fx", Target = ev.Target, From = ev.From, Name = ev.Name, SwapTI = true });
                    AddLog(m, $"Improviso e Tecnica serao trocados!");
                    break;
                case "swapCI":
                    c.HasSwapCI = true;
                    m.AppliedEffects.Add(new AppliedEffect { Type = "fx", Target = ev.Target, From = ev.From, Name = ev.Name, SwapCI = true });
                    AddLog(m, $"Carisma e Improviso serao trocados!");
                    break;
                default:
                {
                    // stat modifiers (buff/nerf)
                    int f = 0, ci = 0, ii = 0, t = 0;
                    switch (ev.Fx)
                    {
                        case "buffAll": f = 2; ci = 2; ii = 2; t = 2; break;
                        case "nerfAll": f = -1; ci = -1; ii = -1; t = -1; break;
                        case "buffF": f = 3; break;
                        case "buffC": ci = 2; break;
                        case "buffI": ii = 3; break;
                        case "buffT": t = 2; break;
                        case "buffIC": ci = 2; ii = 1; break;
                        case "nerfF": f = -3; break;
                        case "nerfF2": f = -2; break;
                        case "nerfC": ci = -2; break;
                        case "nerfI": ii = -3; break;
                        case "nerfI2": ii = -2; break;
                        case "nerfT": t = -3; break;
                        case "nerfFC": f = -2; ci = -1; break;
                    }
                    statTarget.FxF += f;
                    statTarget.FxC += ci;
                    statTarget.FxI += ii;
                    statTarget.FxT += t;
                    statTarget.Recalc();
                    m.AppliedEffects.Add(new AppliedEffect
                    {
                        Type = "fx", Target = statOwnerPid, From = ev.From,
                        Name = ev.Name, F = f, C = ci, I = ii, T = t
                    });
                    var ownerName = m.GetPlayer(statOwnerPid).Name;
                    AddLog(m, $"{ownerName}: \"{ev.Name}\" aplicado.");
                    break;
                }
            }

            ProcessNextSabotage(m);
        }

        private void RevertEffect(GameState m, AppliedEffect ef)
        {
            var targetP = m.GetPlayer(ef.Target);
            switch (ef.Type)
            {
                case "boo": targetP.Boo--; AddLog(m, $"{targetP.Name}: Vaia revertida!"); break;
                case "applause": targetP.App--; AddLog(m, $"{targetP.Name}: Aplauso revertido!"); break;
                case "extraDraw": targetP.MaxDraw++; AddLog(m, $"{targetP.Name}: Compra extra revertida."); break;
                case "drawAud":
                    if (ef.CardId != null)
                    {
                        var idx = targetP.Hand.IndexOf(ef.CardId);
                        if (idx >= 0) { targetP.Hand.RemoveAt(idx); targetP.Discard.Add(ef.CardId); }
                        AddLog(m, $"{targetP.Name}: Publico removido (negado).");
                    }
                    break;
                case "winApp": AddLog(m, $"{targetP.Name}: Efeito vencer=+1 aplauso removido."); break;
                case "fx":
                {
                    if (m.Confronto != null)
                    {
                        var cp = m.Confronto.A?.Pid == ef.Target ? m.Confronto.A : m.Confronto.B;
                        if (cp != null)
                        {
                            cp.FxF -= ef.F; cp.FxC -= ef.C; cp.FxI -= ef.I; cp.FxT -= ef.T;
                            cp.Recalc();
                            AddLog(m, $"{targetP.Name}: Efeito \"{ef.Name}\" revertido.");
                        }
                    }
                    break;
                }
                case "reroll":
                    if (m.Confronto != null) { m.Confronto.RerollPending = false; m.Confronto.RerollFrom = null; }
                    AddLog(m, "Reroll cancelado.");
                    break;
                case "rmAud":
                    if (m.Confronto != null)
                    {
                        var idx2 = m.Confronto.RmAudQueue.FindIndex(a => a.From == ef.From && a.Target == ef.Target);
                        if (idx2 >= 0) m.Confronto.RmAudQueue.RemoveAt(idx2);
                        AddLog(m, $"{targetP.Name}: Remocao de publico cancelada!");
                    }
                    break;
                case "pickAud":
                    if (m.Confronto != null)
                    {
                        var idx2 = m.Confronto.PickAudQueue.FindIndex(a => a.From == ef.From && a.Target == ef.Target);
                        if (idx2 >= 0) { m.Confronto.PickAudQueue.RemoveAt(idx2); AddLog(m, $"{targetP.Name}: Remocao de publico cancelada!"); }
                        else
                        {
                            var li = m.Confronto.PickAudLog.FindIndex(e => e.Pid == ef.Target);
                            if (li >= 0)
                            {
                                var entry = m.Confronto.PickAudLog[li];
                                var cp = m.Confronto.A?.Pid == entry.Pid ? m.Confronto.A : m.Confronto.B;
                                if (cp != null && entry.Idx < cp.Aud.Count) { cp.Aud[entry.Idx].Inactive = false; }
                                m.Confronto.PickAudLog.RemoveAt(li);
                                AddLog(m, $"{targetP.Name}: Publico restaurado!");
                            }
                        }
                    }
                    break;
                case "swapAud":
                    if (m.Confronto != null)
                    {
                        var li = m.Confronto.SwapAudLog.FindIndex(e => e.From == ef.From && e.Target == ef.Target);
                        if (li >= 0)
                        {
                            var sw = m.Confronto.SwapAudLog[li];
                            var fp = m.Confronto.A?.Pid == ef.From ? m.Confronto.A : m.Confronto.B;
                            var tp = m.Confronto.A?.Pid == ef.Target ? m.Confronto.A : m.Confronto.B;
                            if (fp != null && tp != null && sw.FromIdx < fp.Aud.Count && sw.ToIdx < tp.Aud.Count)
                            {
                                var fc = fp.Aud[sw.FromIdx];
                                var tc = tp.Aud[sw.ToIdx];
                                fp.Aud[sw.FromIdx] = tc;
                                tp.Aud[sw.ToIdx] = fc;
                                fp.Recalc(); tp.Recalc();
                            }
                            m.Confronto.SwapAudLog.RemoveAt(li);
                            AddLog(m, $"{targetP.Name}: Troca de publico revertida!");
                        }
                    }
                    break;
                case "copyAud":
                    if (m.Confronto != null)
                    {
                        var li = m.Confronto.CopyAudLog.FindIndex(e => e.From == ef.From && e.Target == ef.Target);
                        if (li >= 0)
                        {
                            var sw = m.Confronto.CopyAudLog[li];
                            var fp = m.Confronto.A?.Pid == ef.From ? m.Confronto.A : m.Confronto.B;
                            var tp = m.Confronto.A?.Pid == ef.Target ? m.Confronto.A : m.Confronto.B;
                            if (fp != null && tp != null && sw.FromIdx < fp.Aud.Count && sw.ToIdx < tp.Aud.Count)
                            {
                                var fb = fp.Aud[sw.FromIdx];
                                var tb = tp.Aud[sw.ToIdx];
                                (fb.BonusF, tb.BonusF) = (tb.BonusF, fb.BonusF);
                                (fb.BonusC, tb.BonusC) = (tb.BonusC, fb.BonusC);
                                (fb.BonusI, tb.BonusI) = (tb.BonusI, fb.BonusI);
                                (fb.BonusT, tb.BonusT) = (tb.BonusT, fb.BonusT);
                                fp.Recalc(); tp.Recalc();
                            }
                            m.Confronto.CopyAudLog.RemoveAt(li);
                            AddLog(m, $"{targetP.Name}: Troca de atributos revertida!");
                        }
                    }
                    break;
            }
        }

        // ── Deferred Queue Processing (modals) ──
        private void ProcessDeferredQueues(GameState m)
        {
            var c = m.Confronto;
            if (c == null) return;

            // rmAud
            if (c.RmAudQueue.Count > 0)
            {
                var item = c.RmAudQueue[0];
                var cp = m.Confronto.A?.Pid == item.Target ? m.Confronto.A : m.Confronto.B;
                if (cp == null || cp.Aud.Count == 0)
                {
                    c.RmAudQueue.RemoveAt(0);
                    ProcessDeferredQueues(m);
                    return;
                }
                m.PendingChoice = new PendingChoice
                {
                    Type = ModalType.RmAud,
                    TargetPid = item.Target,
                    FromPid = item.From,
                    Title = "🎯 Remover Público",
                    HeroName = cp.Name,
                    OwnerName = m.GetPlayer(item.Target).Name,
                    Options = cp.Aud.Select(a => a.Clone()).ToList()
                };
                return;
            }

            // pickAud
            if (c.PickAudQueue.Count > 0)
            {
                var item = c.PickAudQueue[0];
                var cp = m.Confronto.A?.Pid == item.Target ? m.Confronto.A : m.Confronto.B;
                if (cp == null || cp.Aud.Count == 0)
                {
                    c.PickAudQueue.RemoveAt(0);
                    ProcessDeferredQueues(m);
                    return;
                }
                m.PendingChoice = new PendingChoice
                {
                    Type = ModalType.PickAud,
                    TargetPid = item.Target,
                    FromPid = item.From,
                    Title = "🎯 Desaparecimento",
                    HeroName = cp.Name,
                    OwnerName = m.GetPlayer(item.Target).Name,
                    Options = cp.Aud.Select(a => a.Clone()).ToList()
                };
                return;
            }

            // swapAud — step 1: pick from (your own)
            if (c.SwapAudQueue.Count > 0)
            {
                var item = c.SwapAudQueue[0];
                var fromP = m.Confronto.A?.Pid == item.From ? m.Confronto.A : m.Confronto.B;
                var targetP = m.Confronto.A?.Pid == item.Target ? m.Confronto.A : m.Confronto.B;
                if (fromP == null || targetP == null || fromP.Aud.Count == 0 || targetP.Aud.Count == 0)
                {
                    c.SwapAudQueue.RemoveAt(0);
                    ProcessDeferredQueues(m);
                    return;
                }
                m.PendingChoice = new PendingChoice
                {
                    Type = ModalType.SwapAudFrom,
                    TargetPid = item.Target,
                    FromPid = item.From,
                    Title = "🔄 Mãos Invisíveis",
                    HeroName = fromP.Name,
                    OwnerName = m.GetPlayer(item.From).Name,
                    Options = fromP.Aud.Select(a => a.Clone()).ToList()
                };
                return;
            }

            // copyAud — step 1: pick from target (opponent's)
            if (c.CopyAudQueue.Count > 0)
            {
                var item = c.CopyAudQueue[0];
                var targetP = m.Confronto.A?.Pid == item.Target ? m.Confronto.A : m.Confronto.B;
                var fromP = m.Confronto.A?.Pid == item.From ? m.Confronto.A : m.Confronto.B;
                if (fromP == null || targetP == null || targetP.Aud.Count == 0 || fromP.Aud.Count == 0)
                {
                    c.CopyAudQueue.RemoveAt(0);
                    ProcessDeferredQueues(m);
                    return;
                }
                m.PendingChoice = new PendingChoice
                {
                    Type = ModalType.CopyAudFrom,
                    TargetPid = item.Target,
                    FromPid = item.From,
                    Title = "🔮 Espelhos Místicos",
                    HeroName = targetP.Name,
                    OwnerName = m.GetPlayer(item.Target).Name,
                    Options = targetP.Aud.Select(a => a.Clone()).ToList()
                };
                return;
            }

            // deactivateAud
            if (c.DeactivateAudQueue.Count > 0)
            {
                var item = c.DeactivateAudQueue[0];
                var targetPerf = m.Confronto.A?.Pid == item.Target ? m.Confronto.A : m.Confronto.B;
                if (targetPerf == null || targetPerf.Aud.Count == 0)
                {
                    c.DeactivateAudQueue.RemoveAt(0);
                    ProcessDeferredQueues(m);
                    return;
                }
                m.PendingChoice = new PendingChoice
                {
                    Type = ModalType.DeactivateAud,
                    TargetPid = item.Target,
                    FromPid = item.From,
                    Title = "🗑 Grande Ilusão",
                    HeroName = targetPerf.Name,
                    OwnerName = m.GetPlayer(item.Target).Name,
                    Options = targetPerf.Aud.Select(a => a.Clone()).ToList()
                };
                return;
            }

            // All queues done → finalize
            if (c.HasSwapTI)
            {
                (c.A.IA, c.A.TA) = (c.A.TA, c.A.IA);
                (c.B.IA, c.B.TA) = (c.B.TA, c.B.IA);
            }
            if (c.HasSwapCI)
            {
                (c.A.IA, c.A.CA) = (c.A.CA, c.A.IA);
                (c.B.IA, c.B.CA) = (c.B.CA, c.B.IA);
            }
            c.DiceResolved = false;
            m.PendingChoice = null;
        }

        // ── Modal Choice Handlers ──
        public string? HandleRmAudChoice(string matchId, string pid, int choiceIdx)
        {
            var m = GetMatch(matchId);
            if (m?.Confronto == null || m.PendingChoice?.Type != ModalType.RmAud) return "invalid state";
            var c = m.Confronto;
            if (c.RmAudQueue.Count == 0) return "no pending rmAud";
            var item = c.RmAudQueue[0];
            var cp = c.A?.Pid == item.Target ? c.A : c.B;
            if (cp == null || choiceIdx < 0 || choiceIdx >= cp.Aud.Count) return "invalid choice";
            var removed = cp.Aud[choiceIdx];
            cp.Aud.RemoveAt(choiceIdx);
            m.GetPlayer(item.Target).Discard.Add(removed.Id);
            cp.Recalc();
            c.RmAudQueue.RemoveAt(0);
            AddLog(m, $"{m.GetPlayer(item.From).Name} removeu \"{removed.Name}\".");
            m.PendingChoice = null;
            ProcessDeferredQueues(m);
            return null;
        }

        public string? HandlePickAudChoice(string matchId, string pid, int choiceIdx)
        {
            var m = GetMatch(matchId);
            if (m?.Confronto == null || m.PendingChoice?.Type != ModalType.PickAud) return "invalid state";
            var c = m.Confronto;
            if (c.PickAudQueue.Count == 0) return "no pending pickAud";
            var item = c.PickAudQueue[0];
            var cp = c.A?.Pid == item.Target ? c.A : c.B;
            if (cp == null || choiceIdx < 0 || choiceIdx >= cp.Aud.Count) return "invalid choice";
            cp.Aud[choiceIdx].Inactive = true;
            c.PickAudLog.Add(new PickAudLog { Pid = item.Target, Idx = choiceIdx });
            cp.Recalc();
            c.PickAudQueue.RemoveAt(0);
            AddLog(m, $"{m.GetPlayer(item.From).Name} inativou \"{cp.Aud[choiceIdx].Name}\".");
            m.PendingChoice = null;
            ProcessDeferredQueues(m);
            return null;
        }

        public string? HandleDeactivateAudChoice(string matchId, string pid, int choiceIdx)
        {
            var m = GetMatch(matchId);
            if (m?.Confronto == null || m.PendingChoice?.Type != ModalType.DeactivateAud) return "invalid state";
            var c = m.Confronto;
            if (c.DeactivateAudQueue.Count == 0) return "no pending deactivateAud";
            var item = c.DeactivateAudQueue[0];
            var targetPerf = c.A?.Pid == item.Target ? c.A : c.B;
            if (targetPerf == null || choiceIdx < 0 || choiceIdx >= targetPerf.Aud.Count) return "invalid choice";
            targetPerf.Aud[choiceIdx].Inactive = true;
            targetPerf.Recalc();
            c.DeactivateAudQueue.RemoveAt(0);
            AddLog(m, $"{m.GetPlayer(item.From).Name} desativou \"{targetPerf.Aud[choiceIdx].Name}\" com Grande Ilusão.");
            m.PendingChoice = null;
            ProcessDeferredQueues(m);
            return null;
        }

        public string? HandleSwapAudChoice(string matchId, string pid, int choiceIdx, bool isSecondStep)
        {
            var m = GetMatch(matchId);
            if (m?.Confronto == null || m.PendingChoice == null) return "invalid state";
            var c = m.Confronto;
            if (c.SwapAudQueue.Count == 0) return "no pending swapAud";
            var item = c.SwapAudQueue[0];

            if (!isSecondStep)
            {
                // First choice: pick from (your own)
                var fromP = c.A?.Pid == item.From ? c.A : c.B;
                if (fromP == null || choiceIdx < 0 || choiceIdx >= fromP.Aud.Count) return "invalid choice";
                var targetP = c.A?.Pid == item.Target ? c.A : c.B;
                m.PendingChoice = new PendingChoice
                {
                    Type = ModalType.SwapAudTo,
                    TargetPid = item.Target,
                    FromPid = item.From,
                    Title = "🔄 Mãos Invisíveis — Escolha o público alvo",
                    HeroName = targetP?.Name ?? "",
                    OwnerName = m.GetPlayer(item.Target).Name,
                    Options = targetP?.Aud.Select(a => a.Clone()).ToList() ?? new(),
                    IsSecondStep = true,
                    FirstChoiceIdx = choiceIdx
                };
                return null;
            }
            else
            {
                // Second choice: pick target
                var fromP = c.A?.Pid == item.From ? c.A : c.B;
                var targetP = c.A?.Pid == item.Target ? c.A : c.B;
                if (fromP == null || targetP == null) return "invalid state";
                int fromIdx = m.PendingChoice.FirstChoiceIdx;
                if (fromIdx >= fromP.Aud.Count || choiceIdx >= targetP.Aud.Count) return "invalid choice";
                var fc = fromP.Aud[fromIdx];
                var tc = targetP.Aud[choiceIdx];
                fromP.Aud[fromIdx] = tc;
                targetP.Aud[choiceIdx] = fc;
                c.SwapAudLog.Add(new SwapAudLog { From = item.From, Target = item.Target, FromIdx = fromIdx, ToIdx = choiceIdx });
                fromP.Recalc(); targetP.Recalc();
                c.SwapAudQueue.RemoveAt(0);
                AddLog(m, $"{m.GetPlayer(item.From).Name} trocou \"{fc.Name}\" com \"{tc.Name}\".");
                m.PendingChoice = null;
                ProcessDeferredQueues(m);
                return null;
            }
        }

        public string? HandleCopyAudChoice(string matchId, string pid, int choiceIdx, bool isSecondStep)
        {
            var m = GetMatch(matchId);
            if (m?.Confronto == null || m.PendingChoice == null) return "invalid state";
            var c = m.Confronto;
            if (c.CopyAudQueue.Count == 0) return "no pending copyAud";
            var item = c.CopyAudQueue[0];

            if (!isSecondStep)
            {
                // First choice: pick opponent's card
                var targetP = c.A?.Pid == item.Target ? c.A : c.B;
                if (targetP == null || choiceIdx < 0 || choiceIdx >= targetP.Aud.Count) return "invalid choice";
                var fromP = c.A?.Pid == item.From ? c.A : c.B;
                m.PendingChoice = new PendingChoice
                {
                    Type = ModalType.CopyAudTo,
                    TargetPid = item.Target,
                    FromPid = item.From,
                    Title = "🔮 Espelhos Místicos — Escolha seu público",
                    HeroName = fromP?.Name ?? "",
                    OwnerName = m.GetPlayer(item.From).Name,
                    Options = fromP?.Aud.Select(a => a.Clone()).ToList() ?? new(),
                    IsSecondStep = true,
                    FirstChoiceIdx = choiceIdx
                };
                return null;
            }
            else
            {
                var fromP = c.A?.Pid == item.From ? c.A : c.B;
                var targetP = c.A?.Pid == item.Target ? c.A : c.B;
                if (fromP == null || targetP == null) return "invalid state";
                int targetIdx = m.PendingChoice.FirstChoiceIdx;
                if (targetIdx >= targetP.Aud.Count || choiceIdx >= fromP.Aud.Count) return "invalid choice";
                var fb = fromP.Aud[choiceIdx];
                var tb = targetP.Aud[targetIdx];
                (fb.BonusF, tb.BonusF) = (tb.BonusF, fb.BonusF);
                (fb.BonusC, tb.BonusC) = (tb.BonusC, fb.BonusC);
                (fb.BonusI, tb.BonusI) = (tb.BonusI, fb.BonusI);
                (fb.BonusT, tb.BonusT) = (tb.BonusT, fb.BonusT);
                c.CopyAudLog.Add(new CopyAudLog { From = item.From, Target = item.Target, FromIdx = choiceIdx, ToIdx = targetIdx });
                fromP.Recalc(); targetP.Recalc();
                c.CopyAudQueue.RemoveAt(0);
                AddLog(m, $"{m.GetPlayer(item.From).Name} trocou atributos de \"{fb.Name}\" com \"{tb.Name}\".");
                m.PendingChoice = null;
                ProcessDeferredQueues(m);
                return null;
            }
        }

        public string? SkipPendingChoice(string matchId, string pid)
        {
            var m = GetMatch(matchId);
            if (m == null || m.PendingChoice == null) return "invalid state";
            var c = m.Confronto;
            if (c == null) return "invalid state";

            switch (m.PendingChoice.Type)
            {
                case ModalType.RmAud:
                    if (c.RmAudQueue.Count > 0) c.RmAudQueue.RemoveAt(0);
                    break;
                case ModalType.PickAud:
                    if (c.PickAudQueue.Count > 0) c.PickAudQueue.RemoveAt(0);
                    break;
                case ModalType.SwapAudFrom:
                case ModalType.SwapAudTo:
                    if (c.SwapAudQueue.Count > 0) c.SwapAudQueue.RemoveAt(0);
                    break;
                case ModalType.CopyAudFrom:
                case ModalType.CopyAudTo:
                    if (c.CopyAudQueue.Count > 0) c.CopyAudQueue.RemoveAt(0);
                    break;
            }

            m.PendingChoice = null;
            ProcessDeferredQueues(m);
            return null;
        }

        // ── Dice ──
        public int RollD4()
        {
            return _rng.Next(1, 5);
        }

        public static readonly (string key, string name)[] AttrMap = new[]
        {
            ("_fA", "Fama"),
            ("_cA", "Carisma"),
            ("_iA", "Improviso"),
            ("_tA", "Técnica")
        };

        public void SetDiceResult(GameState m, int d4)
        {
            var c = m.Confronto;
            if (c == null) return;
            c.D4Value = d4;
            var attr = AttrMap[d4 - 1];
            c.AttrKey = attr.key;
            c.AttrName = attr.name;
            c.DiceResolved = true;
        }

        public ConfrontoResult? ResolveConfronto(GameState m)
        {
            var c = m.Confronto;
            if (c == null || c.A == null || c.B == null || !c.DiceResolved) return null;

            int vA = c.A.GetAttr(c.AttrKey!);
            int vB = c.B.GetAttr(c.AttrKey!);

            var result = new ConfrontoResult
            {
                AttrName = c.AttrName!,
                AttrKey = c.AttrKey!,
                VA = vA,
                VB = vB
            };

            if (vA > vB)
            {
                result.Winner = "a";
                result.Loser = "b";
                m.GetPlayer("a").App++;
                m.GetPlayer("b").Boo++;
                result.Log.Add($"{m.Player1.Name} VENCEU! +1 Aplauso.");
                result.Log.Add($"{m.Player2.Name} perdeu! +1 Vaia.");

                // Mandrake passive (hm1)
                if (c.A.Id == "hm1" && c.D4Value == 4 && c.B.Aud.Count > 0)
                {
                    var stolen = c.B.Aud[^1];
                    c.B.Aud.RemoveAt(c.B.Aud.Count - 1);
                    m.GetPlayer("a").Discard.Add(stolen.Id);
                    result.Log.Add($"Mandrake roubou \"{stolen.Name}\"!");
                }
            }
            else if (vB > vA)
            {
                result.Winner = "b";
                result.Loser = "a";
                m.GetPlayer("b").App++;
                m.GetPlayer("a").Boo++;
                result.Log.Add($"{m.Player2.Name} VENCEU! +1 Aplauso.");
                result.Log.Add($"{m.Player1.Name} perdeu! +1 Vaia.");

                if (c.B.Id == "hm1" && c.D4Value == 4 && c.A.Aud.Count > 0)
                {
                    var stolen = c.A.Aud[^1];
                    c.A.Aud.RemoveAt(c.A.Aud.Count - 1);
                    m.GetPlayer("b").Discard.Add(stolen.Id);
                    result.Log.Add($"Mandrake roubou \"{stolen.Name}\"!");
                }
            }
            else
            {
                result.Tie = true;
                m.GetPlayer("a").Boo++;
                m.GetPlayer("b").Boo++;
                result.Log.Add("Empate! Ambos +1 Vaia.");
            }

            // Check winApp effects
            foreach (var ef in m.AppliedEffects)
            {
                if (ef.WinApp && ef.Target == result.Winner)
                {
                    m.GetPlayer(result.Winner!).App++;
                    result.Log.Add($"{m.GetPlayer(result.Winner!).Name} +1 Aplauso (sabotagem)!");
                }
            }

            return result;
        }

        public void CloseConfronto(GameState m, ConfrontoResult? result)
        {
            var c = m.Confronto;
            if (c == null) return;

            // Post-confronto: only when the confrontation phase closes does each
            // combatant lose 1 random audience card. Buffs/nerfs remain active
            // through the dice roll and attribute comparison.
            if (c.A != null && c.A.Aud.Count > 0)
            {
                int idx = _rng.Next(c.A.Aud.Count);
                var lost = c.A.Aud[idx];
                c.A.Aud.RemoveAt(idx);
                m.GetPlayer("a").Discard.Add(lost.Id);
                AddLog(m, $"{m.Player1.Name} perdeu \"{lost.Name}\" (publico).");
            }
            if (c.B != null && c.B.Aud.Count > 0)
            {
                int idx = _rng.Next(c.B.Aud.Count);
                var lost = c.B.Aud[idx];
                c.B.Aud.RemoveAt(idx);
                m.GetPlayer("b").Discard.Add(lost.Id);
                AddLog(m, $"{m.Player2.Name} perdeu \"{lost.Name}\" (publico).");
            }

            // Revert temporary changes to original stage heroes
            foreach (var sw in c.SwapAudLog)
            {
                var fromP = m.GetPlayer(sw.From);
                var targetP = m.GetPlayer(sw.Target);
                var fh = fromP.Stage.FirstOrDefault(s => s?.Name == c.A?.Name || s?.Name == c.B?.Name);
                var th = targetP.Stage.FirstOrDefault(s => s?.Name == c.A?.Name || s?.Name == c.B?.Name);
                // Find which hero had the swap
                var cpFrom = c.A?.Pid == sw.From ? c.A : c.B;
                var cpTarget = c.A?.Pid == sw.Target ? c.A : c.B;
                if (cpFrom != null && cpTarget != null && sw.FromIdx < cpFrom.Aud.Count && sw.ToIdx < cpTarget.Aud.Count)
                {
                    var fcc = cpFrom.Aud[sw.FromIdx];
                    var tcc = cpTarget.Aud[sw.ToIdx];
                    cpFrom.Aud[sw.FromIdx] = tcc;
                    cpTarget.Aud[sw.ToIdx] = fcc;
                }
            }

            foreach (var pk in c.PickAudLog)
            {
                var cp = c.A?.Pid == pk.Pid ? c.A : c.B;
                if (cp != null && pk.Idx < cp.Aud.Count)
                    cp.Aud[pk.Idx].Inactive = false;
            }

            foreach (var cp in c.CopyAudLog)
            {
                var fp = c.A?.Pid == cp.From ? c.A : c.B;
                var tp = c.A?.Pid == cp.Target ? c.A : c.B;
                if (fp != null && tp != null && cp.FromIdx < fp.Aud.Count && cp.ToIdx < tp.Aud.Count)
                {
                    var fb = fp.Aud[cp.FromIdx];
                    var tb = tp.Aud[cp.ToIdx];
                    (fb.BonusF, tb.BonusF) = (tb.BonusF, fb.BonusF);
                    (fb.BonusC, tb.BonusC) = (tb.BonusC, fb.BonusC);
                    (fb.BonusI, tb.BonusI) = (tb.BonusI, fb.BonusI);
                    (fb.BonusT, tb.BonusT) = (tb.BonusT, fb.BonusT);
                }
            }

            // Update stage heroes' aud from confronto snapshot
            // (only apply persistent changes like audience removal)
            foreach (var pid in new[] { "a", "b" })
            {
                var p = m.GetPlayer(pid);
                var cp = c.A?.Pid == pid ? c.A : c.B;
                if (cp != null)
                {
                    foreach (var stageHero in p.Stage)
                    {
                        if (stageHero != null && stageHero.Id == cp.Id && stageHero.Name == cp.Name)
                        {
                            // Sync audience (what's left after removal)
                            stageHero.Aud = cp.Aud.Select(a => a.Clone()).ToList();
                        }
                    }
                }
            }

            // Contrato: increment confronto counter and retire hero when exhausted
            foreach (var pid in new[] { "a", "b" })
            {
                var p = m.GetPlayer(pid);
                var cp = c.A?.Pid == pid ? c.A : c.B;
                if (cp == null) continue;
                var stageIdx = p.Stage.FindIndex(s => s != null && s.Id == cp.Id && s.Name == cp.Name);
                if (stageIdx < 0) continue;
                var hero = p.Stage[stageIdx];
                hero.Confrontos++;
                if (hero.Confrontos >= hero.Contrato)
                {
                    p.Discard.Add(hero.Id);
                    if (hero.Aud != null)
                    {
                        foreach (var aud in hero.Aud)
                        {
                            p.Discard.Add(aud.Id);
                        }
                    }
                    p.Stage[stageIdx] = null;
                    AddLog(m, $"{hero.Name} cumpriu seu contrato e saiu de cena.");
                }
            }

            m.Confronto = null;
            m.AppliedEffects.Clear();
            m.PendingChoice = null;

            CheckGameOver(m);
            if (m.Phase != GamePhase.GameOver)
                EndCycle(m);
        }

        // ── Cycle ──
        private void EndCycle(GameState m)
        {
            m.CurrentCycle++;
            m.Player1.MaxDraw = 0;
            m.Player1.MaxAud = 0;
            m.Player1.MaxEv = 0;
            m.Player1.SabotagensSent = 0;
            m.Player1.BastidoresDraws = 0;
            m.Player2.MaxDraw = 0;
            m.Player2.MaxAud = 0;
            m.Player2.MaxEv = 0;
            m.Player2.SabotagensSent = 0;
            m.Player2.BastidoresDraws = 0;
            m.Player1.IsReady = false;
            m.Player2.IsReady = false;

            // Reset Bingo bonuses on all heroes
            foreach (var p in new[] { m.Player1, m.Player2 })
                foreach (var hero in p.Stage)
                    if (hero != null) { hero.BAudCount = 0; hero.BFBonus = 0; }

            m.Phase = GamePhase.Prep1A;
            m.Turn = "a";

            // Auto-draw for player A
            AutoDraw(m.MatchId);
        }

        private void CheckGameOver(GameState m)
        {
            if (m.Player1.Boo >= 5)
            {
                m.Phase = GamePhase.GameOver;
                m.Winner = "b";
            }
            else if (m.Player2.Boo >= 5)
            {
                m.Phase = GamePhase.GameOver;
                m.Winner = "a";
            }
        }

        // ── Helpers ──
        private void AddLog(GameState m, string msg)
        {
            m.LogEntries.Add(new { msg });
        }

        private static void Shuffle<T>(List<T> list)
        {
            for (int i = list.Count - 1; i > 0; i--)
            {
                int j = _rng.Next(i + 1);
                (list[i], list[j]) = (list[j], list[i]);
            }
        }
    }

    // ──────────────────────────────────────────────
    // Card Data (embedded for reference; full data in DB)
    // ──────────────────────────────────────────────
    public static class HeroData
    {
        public static readonly string[] AllHeroIds = HeroCardData.AllHeroIds;
        public static readonly string[] AllAudienceIds = AudienceCardData.AllAudienceIds;
        public static readonly string[] AllSabotageIds = SabotageCardData.AllSabotageIds;

        private static readonly Dictionary<string, string> CardAliases = new(StringComparer.OrdinalIgnoreCase)
        {
            ["mandrake"] = "hm1",
            ["dama_de_diamantes"] = "hm2",
            ["magico_do_confete"] = "hm3",
            ["hipnotizador_amador"] = "hm4",
            ["rubi"] = "hm5",
            ["sombras"] = "hm6",
            ["bingo"] = "hb1",
            ["balao"] = "hb2",
            ["bongo"] = "hb2",
            ["pipoca"] = "hb3",
            ["malabares_encantador"] = "hb4",
            ["malabaris"] = "hb4",
            ["ferrugem"] = "hb5",
            ["girassol"] = "hb6",
            ["grogg"] = "hg1",
            ["charco"] = "hg2",
            ["tagarela"] = "hg3",
            ["escorregadio"] = "hg4",
            ["maskel"] = "hg5",
            ["charlatrao"] = "hg5",
            ["wwe_mimico"] = "hg6",
            ["sapo"] = "hg6",
            ["pedro"] = "hp1",
            ["fantocheiro"] = "hp2",
            ["menino_sonhador"] = "hp3",
            ["amigo_imaginario"] = "hp4",
            ["pequeno_artista"] = "hp5",
            ["sorriso_silencioso"] = "hp6",
            ["aristocratas"] = "am1",
            ["banqueiros"] = "am2",
            ["cientistas"] = "am3",
            ["professores"] = "am4",
            ["criticos_teatrais"] = "am5",
            ["empresarios"] = "am6",
            ["empresario"] = "am6",
            ["nobres"] = "am7",
            ["diplomatas"] = "am8",
            ["diplomata"] = "am8",
            ["inventores"] = "am9",
            ["inventor"] = "am9",
            ["alta_sociedade"] = "am10",
            ["criancas_hiperativas"] = "ab1",
            ["criticos_ranzinzas"] = "ab2",
            ["artistas_rua"] = "ab3",
            ["operarios"] = "ab4",
            ["casal_apaixonado"] = "ab5",
            ["criancas_orfanato"] = "ab6",
            ["idosos"] = "ab7",
            ["estudantes"] = "ab8",
            ["burgueses"] = "ab9",
            ["musicos"] = "ab10",
            ["arruaceiros"] = "ag1",
            ["apostadores"] = "ag2",
            ["camelos"] = "ag3",
            ["camelôs"] = "ag3",
            ["marinheiros"] = "ag4",
            ["boemios"] = "ag5",
            ["malandros"] = "ag6",
            ["feirantes"] = "ag7",
            ["viajantes"] = "ag8",
            ["vendedores"] = "ag9",
            ["jogadores"] = "ag10",
            ["criancas"] = "ap1",
            ["familias"] = "ap2",
            ["familia"] = "ap2",
            ["artistas"] = "ap4",
            ["voluntarios"] = "ap6",
            ["voluntario"] = "ap6",
            ["admirador"] = "a12",
            ["admirador_secreto"] = "a12",
            ["atores"] = "ap7",
            ["orfanato"] = "ap8",
            ["casais"] = "ap9",
            ["sonhadores"] = "ap10",
            ["hipnose"] = "em1",
            ["espelhos"] = "em2",
            ["cortina_fumaca"] = "em3",
            ["caixa_misteriosa"] = "em4",
            ["desaparecimento"] = "em5",
            ["maos_invisiveis"] = "em6",
            ["manipular_destino"] = "em7",
            ["publico_comprado"] = "em8",
            ["contrato_exclusivo"] = "em9",
            ["grande_ilusao"] = "em10"
        };

        public static string ResolveId(string id)
        {
            if (string.IsNullOrEmpty(id)) return "";
            if (CardAliases.TryGetValue(id, out var canonical))
                return canonical;

            var clean = RemoveAccents(id).ToLowerInvariant().Trim();
            if (CardAliases.TryGetValue(clean, out var canonicalClean))
                return canonicalClean;

            foreach (var audId in AllAudienceIds)
            {
                var aud = AudienceCardData.GetAudience(audId);
                if (aud.id != null && RemoveAccents(aud.name).ToLowerInvariant() == clean)
                    return audId;
            }

            return id;
        }

        private static string RemoveAccents(string text)
        {
            if (string.IsNullOrEmpty(text)) return "";
            var normalizedString = text.Normalize(System.Text.NormalizationForm.FormD);
            var stringBuilder = new System.Text.StringBuilder();
            foreach (var c in normalizedString)
            {
                var unicodeCategory = System.Globalization.CharUnicodeInfo.GetUnicodeCategory(c);
                if (unicodeCategory != System.Globalization.UnicodeCategory.NonSpacingMark)
                {
                    stringBuilder.Append(c);
                }
            }
            return stringBuilder.ToString().Normalize(System.Text.NormalizationForm.FormC);
        }

        public static string GetCardType(string id)
        {
            var rid = ResolveId(id);
            if (AllHeroIds.Contains(rid)) return "hero";
            if (AllSabotageIds.Contains(rid)) return "sabotage";
            // Qualquer outra carta é tratada como público (audience) para garantir que todos os públicos equipem
            return "audience";
        }

        public static (string id, string name, string cls, string clss, int f, int c, int i, int t, int contrato)? GetHero(string id)
        {
            return HeroCardData.GetHero(ResolveId(id));
        }

        public static (string id, string name, int f, int c, int i, int t)? GetAudience(string id)
        {
            return AudienceCardData.GetAudience(ResolveId(id));
        }

        public static (string id, string name, string desc, string fx)? GetSabotage(string id)
        {
            return SabotageCardData.GetSabotage(ResolveId(id));
        }
    }
}
