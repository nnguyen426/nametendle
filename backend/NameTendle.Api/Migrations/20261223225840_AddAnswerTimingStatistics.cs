using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace NameTendle.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddAnswerTimingStatistics : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "answer_timing_statistics",
                columns: table => new
                {
                    daily_challenge_id = table.Column<int>(type: "integer", nullable: false),
                    position = table.Column<short>(type: "smallint", nullable: false),
                    total_interval_ms = table.Column<long>(type: "bigint", nullable: false),
                    sample_count = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_answer_timing_statistics", x => new { x.daily_challenge_id, x.position });
                    table.CheckConstraint("ck_answer_timing_position", "position BETWEEN 1 AND 20");
                    table.CheckConstraint("ck_answer_timing_sample_count", "sample_count > 0");
                    table.CheckConstraint("ck_answer_timing_total_interval", "total_interval_ms >= 0");
                    table.ForeignKey(
                        name: "FK_answer_timing_statistics_daily_challenges_daily_challenge_id",
                        column: x => x.daily_challenge_id,
                        principalTable: "daily_challenges",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.Sql(
                """
                WITH answer_intervals AS (
                    SELECT
                        gs.daily_challenge_id,
                        sa.position,
                        sa.accepted_elapsed_time_ms -
                            LAG(
                                sa.accepted_elapsed_time_ms,
                                1,
                                0::bigint
                            ) OVER (
                                PARTITION BY sa.session_id
                                ORDER BY sa.position
                            ) AS interval_ms
                    FROM game_sessions AS gs
                    INNER JOIN session_answers AS sa
                        ON sa.session_id = gs.id
                    WHERE gs.status IN (1, 2)
                )
                INSERT INTO answer_timing_statistics (
                    daily_challenge_id,
                    position,
                    total_interval_ms,
                    sample_count
                )
                SELECT
                    daily_challenge_id,
                    position,
                    SUM(interval_ms)::bigint,
                    COUNT(*)
                FROM answer_intervals
                WHERE interval_ms >= 0
                    AND interval_ms < 600000
                GROUP BY
                    daily_challenge_id,
                    position
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "answer_timing_statistics");
        }
    }
}
