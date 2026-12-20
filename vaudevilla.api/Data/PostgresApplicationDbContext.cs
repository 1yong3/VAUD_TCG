using Microsoft.EntityFrameworkCore;

namespace Vaudevilla.Api.Data
{
    public class PostgresApplicationDbContext : ApplicationDbContext
    {
        public PostgresApplicationDbContext(
            DbContextOptions<ApplicationDbContext> options)
            : base(options)
        {
        }
    }
}
