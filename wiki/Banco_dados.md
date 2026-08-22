🔌 String de Conexão
A string de conexão com o banco de dados PostgreSQL pode ser encontrada no arquivo appsettings.json:

json


"DefaultConnection": "Host=localhost;Port=5432;Database=vaudevilla;Username=postgres;Password=password"
🗄️ Tabelas do Projeto
As tabelas mapeadas pelo Entity Framework Core, conforme definido no 
ApplicationDbContext.cs
, são:

Users: Armazena as informações dos jogadores (incluindo autenticação e estatísticas de vitórias/derrotas).
Decks: Representa os baralhos criados/possuídos pelos jogadores.
DeckCards: Tabela de relacionamento (junção) que mapeia quais cartas pertencem a quais decks.
Cards: Tabela principal para armazenar todas as cartas do jogo.