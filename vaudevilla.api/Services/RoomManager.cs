using System.Collections.Concurrent;

namespace Vaudevilla.Api.Services;

public class RoomManager
{
    public class Room
    {
        public string RoomId { get; set; } = "";
        public string RoomCode { get; set; } = "";
        public string RoomName { get; set; } = "";
        public string HostConnectionId { get; set; } = "";
        public string? GuestConnectionId { get; set; }
        public string P1Name { get; set; } = "";
        public string P2Name { get; set; } = "";
        public List<string> P1Deck { get; set; } = new();
        public List<string> P2Deck { get; set; } = new();
        public List<string> P1Sabotages { get; set; } = new();
        public List<string> P2Sabotages { get; set; } = new();

        public bool IsOpen => GuestConnectionId == null;
        public bool BothDecksSubmitted => P1Deck.Count > 0 && P2Deck.Count > 0;
    }

    private readonly ConcurrentDictionary<string, Room> _rooms = new();
    private readonly GameEngineService _engine;

    public RoomManager(GameEngineService engine)
    {
        _engine = engine;
    }

    public Room CreateRoom(string roomName, string connectionId)
    {
        var roomId = $"match-{Guid.NewGuid():N}";
        var room = new Room
        {
            RoomId = roomId,
            RoomCode = GenerateCode(),
            RoomName = string.IsNullOrWhiteSpace(roomName) ? "Palco Anônimo" : roomName,
            HostConnectionId = connectionId
        };
        _rooms[roomId] = room;
        _engine.AssignPlayer(roomId, connectionId);
        return room;
    }

    public List<object> GetOpenRooms()
    {
        return _rooms.Values
            .Where(r => r.IsOpen)
            .Select(r => (object)new { roomId = r.RoomId, roomName = r.RoomName })
            .ToList();
    }

    public Room? GetRoom(string roomId)
    {
        return _rooms.TryGetValue(roomId, out var room) ? room : null;
    }

    private static readonly string _codeChars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static readonly Random _codeRng = new();

    private string GenerateCode()
    {
        while (true)
        {
            var code = new string(Enumerable.Range(0, 6).Select(_ => _codeChars[_codeRng.Next(_codeChars.Length)]).ToArray());
            if (!_rooms.Values.Any(r => r.RoomCode == code)) return code;
        }
    }

    public Room? GetRoomByCode(string code)
    {
        var normalized = code?.Trim().ToUpperInvariant() ?? "";
        return _rooms.Values.FirstOrDefault(r => r.RoomCode == normalized);
    }

    public Room? JoinRoomByCode(string code, string connectionId)
    {
        var room = GetRoomByCode(code);
        if (room == null || !room.IsOpen) return null;
        room.GuestConnectionId = connectionId;
        _engine.AssignPlayer(room.RoomId, connectionId);
        return room;
    }

    public bool IsRoomMatch(string matchId) => _rooms.ContainsKey(matchId);

    public Room? JoinRoom(string roomId, string connectionId)
    {
        var room = GetRoom(roomId);
        if (room == null || !room.IsOpen) return null;
        room.GuestConnectionId = connectionId;
        _engine.AssignPlayer(roomId, connectionId);
        return room;
    }

    public string SubmitDeck(string roomId, string pid, string playerName, List<string> deckIds, List<string> sabotageIds)
    {
        var room = GetRoom(roomId);
        if (room == null) return "Sala não encontrada";
        if (pid == "a")
        {
            room.P1Name = playerName;
            room.P1Deck = deckIds;
            room.P1Sabotages = sabotageIds;
        }
        else if (pid == "b")
        {
            room.P2Name = playerName;
            room.P2Deck = deckIds;
            room.P2Sabotages = sabotageIds;
        }
        else
        {
            return "Jogador não atribuído";
        }
        return null;
    }

    public void RemoveRoom(string roomId) => _rooms.TryRemove(roomId, out _);

    public void RemoveRoomsByConnection(string connectionId)
    {
        var toRemove = _rooms.Values
            .Where(r => r.HostConnectionId == connectionId || r.GuestConnectionId == connectionId)
            .Select(r => r.RoomId)
            .ToList();
        foreach (var roomId in toRemove)
        {
            _rooms.TryRemove(roomId, out _);
        }
    }
}
