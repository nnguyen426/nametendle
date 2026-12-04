using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace NameTendle.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddChallengeImportKey : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "import_key",
                table: "challenges",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ux_challenges_import_key",
                table: "challenges",
                column: "import_key",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ux_challenges_import_key",
                table: "challenges");

            migrationBuilder.DropColumn(
                name: "import_key",
                table: "challenges");
        }
    }
}
