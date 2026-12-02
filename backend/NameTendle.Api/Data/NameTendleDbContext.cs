using Microsoft.EntityFrameworkCore;

namespace NameTendle.Api.Data;

public class NameTendleDbContext : DbContext
{
    public NameTendleDbContext(
        DbContextOptions<NameTendleDbContext> options)
        : base(options)
    {
    }
}