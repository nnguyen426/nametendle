using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace NameTendle.Api.Migrations
{
    /// <inheritdoc />
    public partial class InitialChallengeSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "challenges",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    prompt = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_challenges", x => x.id);
                    table.CheckConstraint("ck_challenges_prompt_not_empty", "btrim(prompt) <> ''");
                });

            migrationBuilder.CreateTable(
                name: "answers",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    challenge_id = table.Column<int>(type: "integer", nullable: false),
                    display_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_answers", x => x.id);
                    table.UniqueConstraint("AK_answers_challenge_id_id", x => new { x.challenge_id, x.id });
                    table.CheckConstraint("ck_answers_display_name_not_empty", "btrim(display_name) <> ''");
                    table.ForeignKey(
                        name: "FK_answers_challenges_challenge_id",
                        column: x => x.challenge_id,
                        principalTable: "challenges",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "daily_challenges",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    challenge_id = table.Column<int>(type: "integer", nullable: false),
                    number = table.Column<int>(type: "integer", nullable: false),
                    scheduled_date = table.Column<DateOnly>(type: "date", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_daily_challenges", x => x.id);
                    table.CheckConstraint("ck_daily_challenges_number_positive", "number > 0");
                    table.ForeignKey(
                        name: "FK_daily_challenges_challenges_challenge_id",
                        column: x => x.challenge_id,
                        principalTable: "challenges",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "answer_names",
                columns: table => new
                {
                    challenge_id = table.Column<int>(type: "integer", nullable: false),
                    normalized_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    answer_id = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_answer_names", x => new { x.challenge_id, x.normalized_name });
                    table.CheckConstraint("ck_answer_names_normalized_name_not_empty", "btrim(normalized_name) <> ''");
                    table.ForeignKey(
                        name: "FK_answer_names_answers_challenge_id_answer_id",
                        columns: x => new { x.challenge_id, x.answer_id },
                        principalTable: "answers",
                        principalColumns: new[] { "challenge_id", "id" },
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_answer_names_challenge_id_answer_id",
                table: "answer_names",
                columns: new[] { "challenge_id", "answer_id" });

            migrationBuilder.CreateIndex(
                name: "IX_daily_challenges_challenge_id",
                table: "daily_challenges",
                column: "challenge_id");

            migrationBuilder.CreateIndex(
                name: "IX_daily_challenges_number",
                table: "daily_challenges",
                column: "number",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_daily_challenges_scheduled_date",
                table: "daily_challenges",
                column: "scheduled_date",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "answer_names");

            migrationBuilder.DropTable(
                name: "daily_challenges");

            migrationBuilder.DropTable(
                name: "answers");

            migrationBuilder.DropTable(
                name: "challenges");
        }
    }
}
