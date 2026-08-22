using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Vaudevilla.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddDeckEquipped : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "Equipped",
                table: "Decks",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Equipped",
                table: "Decks");
        }
    }
}
