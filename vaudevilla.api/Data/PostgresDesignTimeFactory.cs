using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Vaudevilla.Api.Data
{
    public class PostgresDesignTimeFactory
        : IDesignTimeDbContextFactory<PostgresApplicationDbContext>
    {
        public PostgresApplicationDbContext CreateDbContext(string[] args)
        {
            var connectionString =
                Environment.GetEnvironmentVariable("SUPABASE_CONNECTION_STRING");

            if (string.IsNullOrWhiteSpace(connectionString))
            {
                throw new InvalidOperationException(
                    "SUPABASE_CONNECTION_STRING não configurada.");
            }

            var options = new DbContextOptionsBuilder<ApplicationDbContext>()
                .UseNpgsql(connectionString)
                .Options;

            return new PostgresApplicationDbContext(options);
        }
    }
}
