using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace NameTendle.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddGameSessions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_daily_challenges_challenge_id",
                table: "daily_challenges");

            migrationBuilder.AddUniqueConstraint(
                name: "AK_daily_challenges_challenge_id_id",
                table: "daily_challenges",
                columns: new[] { "challenge_id", "id" });

            migrationBuilder.CreateTable(
                name: "game_sessions",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    daily_challenge_id = table.Column<int>(type: "integer", nullable: false),
                    challenge_id = table.Column<int>(type: "integer", nullable: false),
                    target_count = table.Column<short>(type: "smallint", nullable: false),
                    status = table.Column<short>(type: "smallint", nullable: false),
                    started_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    finished_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    normal_completion_ms = table.Column<long>(type: "bigint", nullable: true),
                    hard_completion_ms = table.Column<long>(type: "bigint", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_game_sessions", x => x.id);
                    table.UniqueConstraint("AK_game_sessions_challenge_id_id", x => new { x.challenge_id, x.id });
                    table.CheckConstraint("ck_game_sessions_completion_status", "(\r\n    status = 1\r\n    AND normal_completion_ms IS NOT NULL\r\n    AND (\r\n        target_count = 10\r\n        OR hard_completion_ms IS NOT NULL\r\n    )\r\n)\r\nOR\r\n(\r\n    status <> 1\r\n    AND hard_completion_ms IS NULL\r\n    AND (\r\n        target_count = 20\r\n        OR normal_completion_ms IS NULL\r\n    )\r\n)");
                    table.CheckConstraint("ck_game_sessions_expiration", "expires_at > started_at");
                    table.CheckConstraint("ck_game_sessions_finish_status", "(status = 0 AND finished_at IS NULL)\r\nOR\r\n(status <> 0 AND finished_at IS NOT NULL)");
                    table.CheckConstraint("ck_game_sessions_finish_time", "finished_at IS NULL OR finished_at >= started_at");
                    table.CheckConstraint("ck_game_sessions_hard_time", "hard_completion_ms IS NULL\r\nOR\r\n(\r\n    target_count = 20\r\n    AND normal_completion_ms IS NOT NULL\r\n    AND hard_completion_ms >= normal_completion_ms\r\n)");
                    table.CheckConstraint("ck_game_sessions_normal_time", "normal_completion_ms >= 0");
                    table.CheckConstraint("ck_game_sessions_status", "status IN (0, 1, 2, 3)");
                    table.CheckConstraint("ck_game_sessions_target_count", "target_count IN (10, 20)");
                    table.ForeignKey(
                        name: "FK_game_sessions_daily_challenges_challenge_id_daily_challenge~",
                        columns: x => new { x.challenge_id, x.daily_challenge_id },
                        principalTable: "daily_challenges",
                        principalColumns: new[] { "challenge_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "session_answers",
                columns: table => new
                {
                    session_id = table.Column<Guid>(type: "uuid", nullable: false),
                    answer_id = table.Column<int>(type: "integer", nullable: false),
                    challenge_id = table.Column<int>(type: "integer", nullable: false),
                    position = table.Column<short>(type: "smallint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_session_answers", x => new { x.session_id, x.answer_id });
                    table.CheckConstraint("ck_session_answers_position", "position BETWEEN 1 AND 20");
                    table.ForeignKey(
                        name: "FK_session_answers_answers_challenge_id_answer_id",
                        columns: x => new { x.challenge_id, x.answer_id },
                        principalTable: "answers",
                        principalColumns: new[] { "challenge_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_session_answers_game_sessions_challenge_id_session_id",
                        columns: x => new { x.challenge_id, x.session_id },
                        principalTable: "game_sessions",
                        principalColumns: new[] { "challenge_id", "id" },
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_game_sessions_challenge_id_daily_challenge_id",
                table: "game_sessions",
                columns: new[] { "challenge_id", "daily_challenge_id" });

            migrationBuilder.CreateIndex(
                name: "IX_game_sessions_expires_at",
                table: "game_sessions",
                column: "expires_at");

            migrationBuilder.CreateIndex(
                name: "IX_session_answers_challenge_id_answer_id",
                table: "session_answers",
                columns: new[] { "challenge_id", "answer_id" });

            migrationBuilder.CreateIndex(
                name: "IX_session_answers_challenge_id_session_id",
                table: "session_answers",
                columns: new[] { "challenge_id", "session_id" });

            migrationBuilder.CreateIndex(
                name: "IX_session_answers_session_id_position",
                table: "session_answers",
                columns: new[] { "session_id", "position" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "session_answers");

            migrationBuilder.DropTable(
                name: "game_sessions");

            migrationBuilder.DropUniqueConstraint(
                name: "AK_daily_challenges_challenge_id_id",
                table: "daily_challenges");

            migrationBuilder.CreateIndex(
                name: "IX_daily_challenges_challenge_id",
                table: "daily_challenges",
                column: "challenge_id");
        }
    }
}
