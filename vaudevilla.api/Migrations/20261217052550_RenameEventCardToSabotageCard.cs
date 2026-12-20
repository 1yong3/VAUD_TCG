using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Vaudevilla.Api.Migrations
{
    /// <inheritdoc />
    public partial class RenameEventCardToSabotageCard : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "HeroCard_Image",
                table: "Cards",
                newName: "SabotageCard_Image");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "SabotageCard_Image",
                table: "Cards",
                newName: "HeroCard_Image");
        }
    }
}
