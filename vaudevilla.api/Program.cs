using Microsoft.EntityFrameworkCore;
using Vaudevilla.Api.Data;
using Vaudevilla.Api.Hubs;
using Vaudevilla.Api.Models;
using Vaudevilla.Api.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddSingleton<Vaudevilla.Api.Services.GameEngineService>();
builder.Services.AddSingleton<Vaudevilla.Api.Services.AiPlayerService>();
builder.Services.AddSingleton<Vaudevilla.Api.Services.RoomManager>();
builder.Services.AddSignalR();

// Adicionando CORS para permitir requisições do App Mobile
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", builder =>
    {
        builder.AllowAnyMethod()
               .AllowAnyHeader()
               .SetIsOriginAllowed(_ => true)
               .AllowCredentials();
    });
});

var app = builder.Build();

// Configure the HTTP request pipeline.
app.UseCors("AllowAll");
// app.UseHttpsRedirection();

using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    var context = services.GetRequiredService<ApplicationDbContext>();
    var logger = services.GetRequiredService<ILogger<Program>>();
    try
    {
        DataSeeder.Initialize(context);
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "An error occurred seeding the database.");
    }
}

app.MapHub<GameHub>("/gameHub");

app.MapPost("/auth/register", async (User user, ApplicationDbContext db) =>
{
    if (string.IsNullOrEmpty(user.Username) || string.IsNullOrEmpty(user.Password))
        return Results.BadRequest("Username and Password are required.");

    if (await db.Users.AnyAsync(u => u.Username == user.Username))
        return Results.Conflict("Username already exists.");

    db.Users.Add(user);
    await db.SaveChangesAsync();
    return Results.Ok(new { user.Id, user.Username, user.Wins, user.Losses });
});

app.MapPost("/auth/login", async (User loginDto, ApplicationDbContext db) =>
{
    var user = await db.Users.FirstOrDefaultAsync(u => u.Username == loginDto.Username && u.Password == loginDto.Password);
    if (user == null)
        return Results.Unauthorized();

    return Results.Ok(new { user.Id, user.Username, user.Wins, user.Losses });
});

app.MapGet("/api/cards", () =>
{
    var heroes = HeroCardData.AllHeroIds
        .Select(id => HeroCardData.GetHero(id))
        .Where(h => h != null)
        .Select(h => new { id = h.Value.id, name = h.Value.name, @class = h.Value.cls, classDisplay = h.Value.clss, fame = h.Value.f, charisma = h.Value.c, improv = h.Value.i, technique = h.Value.t, type = "Hero" });

    var publics = AudienceCardData.AllAudienceIds
        .Select(id => AudienceCardData.GetAudience(id))
        .Where(a => !string.IsNullOrEmpty(a.name))
        .Select(a => new { id = a.id, name = a.name, bonusF = a.f, bonusC = a.c, bonusI = a.i, bonusT = a.t, type = "Public" });

    var events = EventCardData.AllEventIds
        .Select(id => EventCardData.GetEvent(id))
        .Where(e => e != null)
        .Select(e => new { id = e.Value.id, name = e.Value.name, description = e.Value.desc, fx = e.Value.fx, type = "Event" });

    return Results.Ok(new { Heroes = heroes, Publics = publics, Events = events });
});

app.MapGet("/api/decks/{userId}", async (Guid userId, ApplicationDbContext db) =>
{
    var decks = await db.Decks
        .Include(d => d.DeckCards)
        .ThenInclude(dc => dc.Card)
        .Where(d => d.UserId == userId)
        .ToListAsync();

    var result = decks.Select(d => new {
        id = d.Id,
        name = d.Name,
        equipped = d.Equipped,
        deckCards = d.DeckCards.Select(dc => new {
            quantity = dc.Quantity,
            cardId = dc.CardId,
            card = dc.Card
        })
    });
    return Results.Ok(result);
});

app.MapGet("/api/decks/equipped/{userId}", async (Guid userId, ApplicationDbContext db) =>
{
    var deck = await db.Decks
        .Include(d => d.DeckCards)
        .ThenInclude(dc => dc.Card)
        .FirstOrDefaultAsync(d => d.UserId == userId && d.Equipped);
    if (deck == null) return Results.NotFound();

    var cardIds = new List<string>();
    foreach (var dc in deck.DeckCards)
    {
        for (int i = 0; i < dc.Quantity; i++)
            cardIds.Add(dc.CardId);
    }

    return Results.Ok(new {
        id = deck.Id,
        name = deck.Name,
        cards = deck.DeckCards.SelectMany(dc => Enumerable.Repeat(dc.Card, dc.Quantity))
    });
});

app.MapPost("/api/decks", async (DeckDto dto, ApplicationDbContext db) =>
{
    var user = await db.Users.FindAsync(dto.UserId);
    if (user == null) return Results.NotFound("User not found");

    var deck = await db.Decks.Include(d => d.DeckCards).FirstOrDefaultAsync(d => d.Id == dto.DeckId);
    if (deck == null)
    {
        deck = new Deck { UserId = dto.UserId, Name = dto.Name ?? "Meu Espetáculo" };
        db.Decks.Add(deck);
    }
    else
    {
        db.DeckCards.RemoveRange(deck.DeckCards);
        deck.Name = dto.Name ?? deck.Name;
    }

    var cardGroups = dto.CardIds.GroupBy(id => id);
    foreach (var group in cardGroups)
    {
        deck.DeckCards.Add(new DeckCard { DeckId = deck.Id, CardId = group.Key, Quantity = group.Count() });
    }

    await db.SaveChangesAsync();
    return Results.Ok(new { success = true, message = "Deck saved", deckId = deck.Id });
});

app.MapPost("/api/decks/equip", async (EquipDto dto, ApplicationDbContext db) =>
{
    var user = await db.Users.FindAsync(dto.UserId);
    if (user == null) return Results.NotFound("User not found");

    var decks = await db.Decks.Where(d => d.UserId == dto.UserId).ToListAsync();
    foreach (var d in decks)
        d.Equipped = d.Id == dto.DeckId;

    await db.SaveChangesAsync();
    return Results.Ok(new { success = true });
});

app.MapDelete("/api/decks/{deckId}", async (Guid deckId, ApplicationDbContext db) =>
{
    var deck = await db.Decks.Include(d => d.DeckCards).FirstOrDefaultAsync(d => d.Id == deckId);
    if (deck == null) return Results.NotFound();
    db.DeckCards.RemoveRange(deck.DeckCards);
    db.Decks.Remove(deck);
    await db.SaveChangesAsync();
    return Results.Ok(new { success = true });
});

app.Run();

public class DeckDto {
    public Guid UserId { get; set; }
    public Guid? DeckId { get; set; }
    public string? Name { get; set; }
    public List<string> CardIds { get; set; } = new();
}

public class EquipDto {
    public Guid UserId { get; set; }
    public Guid DeckId { get; set; }
}
