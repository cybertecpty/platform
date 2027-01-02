using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GamingCollectionInfra.Migrations
{
    /// <inheritdoc />
    public partial class CreateGames : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Games",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Title = table.Column<string>(type: "text", nullable: false),
                    FirstReleased = table.Column<DateOnly>(type: "date", nullable: true),
                    WikidataId = table.Column<string>(type: "text", nullable: true),
                    IgdbId = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Games", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Games_WikidataId",
                table: "Games",
                column: "WikidataId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Games");
        }
    }
}
