using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace NameTendle.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddChallengeStatistics : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "answer_statistics",
                columns: table => new
                {
                    daily_challenge_id = table.Column<int>(type: "integer", nullable: false),
                    answer_id = table.Column<int>(type: "integer", nullable: false),
                    challenge_id = table.Column<int>(type: "integer", nullable: false),
                    normal_count = table.Column<long>(type: "bigint", nullable: false, defaultValue: 0L),
                    hard_count = table.Column<long>(type: "bigint", nullable: false, defaultValue: 0L),
                    overall_count = table.Column<long>(type: "bigint", nullable: false, defaultValue: 0L)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_answer_statistics", x => new { x.daily_challenge_id, x.answer_id });
                    table.CheckConstraint("ck_answer_statistics_nonnegative_counts", "normal_count >= 0\r\nAND hard_count >= 0\r\nAND overall_count >= 0");
                    table.CheckConstraint("ck_answer_statistics_overall_count", "overall_count >= normal_count\r\nAND overall_count >= hard_count\r\nAND overall_count - normal_count <= hard_count");
                    table.ForeignKey(
                        name: "FK_answer_statistics_answers_challenge_id_answer_id",
                        columns: x => new { x.challenge_id, x.answer_id },
                        principalTable: "answers",
                        principalColumns: new[] { "challenge_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_answer_statistics_daily_challenges_challenge_id_daily_chall~",
                        columns: x => new { x.challenge_id, x.daily_challenge_id },
                        principalTable: "daily_challenges",
                        principalColumns: new[] { "challenge_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "completion_histogram_buckets",
                columns: table => new
                {
                    daily_challenge_id = table.Column<int>(type: "integer", nullable: false),
                    target_count = table.Column<short>(type: "smallint", nullable: false),
                    bucket_index = table.Column<short>(type: "smallint", nullable: false),
                    completion_count = table.Column<long>(type: "bigint", nullable: false, defaultValue: 0L)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_completion_histogram_buckets", x => new { x.daily_challenge_id, x.target_count, x.bucket_index });
                    table.CheckConstraint("ck_histogram_bucket_index", "bucket_index BETWEEN 0 AND 12");
                    table.CheckConstraint("ck_histogram_completion_count", "completion_count >= 0");
                    table.CheckConstraint("ck_histogram_target_count", "target_count IN (10, 20)");
                    table.ForeignKey(
                        name: "FK_completion_histogram_buckets_daily_challenges_daily_challen~",
                        column: x => x.daily_challenge_id,
                        principalTable: "daily_challenges",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "daily_outcome_statistics",
                columns: table => new
                {
                    daily_challenge_id = table.Column<int>(type: "integer", nullable: false),
                    target_count = table.Column<short>(type: "smallint", nullable: false),
                    unfinished_count = table.Column<long>(type: "bigint", nullable: false, defaultValue: 0L)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_daily_outcome_statistics", x => new { x.daily_challenge_id, x.target_count });
                    table.CheckConstraint("ck_daily_outcomes_target_count", "target_count IN (10, 20)");
                    table.CheckConstraint("ck_daily_outcomes_unfinished_count", "unfinished_count >= 0");
                    table.ForeignKey(
                        name: "FK_daily_outcome_statistics_daily_challenges_daily_challenge_id",
                        column: x => x.daily_challenge_id,
                        principalTable: "daily_challenges",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_answer_statistics_challenge_id_answer_id",
                table: "answer_statistics",
                columns: new[] { "challenge_id", "answer_id" });

            migrationBuilder.CreateIndex(
                name: "IX_answer_statistics_challenge_id_daily_challenge_id",
                table: "answer_statistics",
                columns: new[] { "challenge_id", "daily_challenge_id" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "answer_statistics");

            migrationBuilder.DropTable(
                name: "completion_histogram_buckets");

            migrationBuilder.DropTable(
                name: "daily_outcome_statistics");
        }
    }
}
