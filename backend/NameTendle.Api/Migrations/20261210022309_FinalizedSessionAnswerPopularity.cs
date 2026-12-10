using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace NameTendle.Api.Migrations
{
    /// <inheritdoc />
    public partial class FinalizedSessionAnswerPopularity : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_answer_statistics_nonnegative_counts",
                table: "answer_statistics");

            migrationBuilder.DropCheckConstraint(
                name: "ck_answer_statistics_overall_count",
                table: "answer_statistics");

            migrationBuilder.DropColumn(
                name: "overall_count",
                table: "answer_statistics");

            migrationBuilder.AddColumn<long>(
                name: "finalized_session_count",
                table: "daily_outcome_statistics",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddCheckConstraint(
                name: "ck_daily_outcomes_finalized_session_count",
                table: "daily_outcome_statistics",
                sql: "finalized_session_count >= 0");

            migrationBuilder.AddCheckConstraint(
                name: "ck_answer_statistics_nonnegative_counts",
                table: "answer_statistics",
                sql: "normal_count >= 0\r\nAND hard_count >= 0");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_daily_outcomes_finalized_session_count",
                table: "daily_outcome_statistics");

            migrationBuilder.DropCheckConstraint(
                name: "ck_answer_statistics_nonnegative_counts",
                table: "answer_statistics");

            migrationBuilder.DropColumn(
                name: "finalized_session_count",
                table: "daily_outcome_statistics");

            migrationBuilder.AddColumn<long>(
                name: "overall_count",
                table: "answer_statistics",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddCheckConstraint(
                name: "ck_answer_statistics_nonnegative_counts",
                table: "answer_statistics",
                sql: "normal_count >= 0\r\nAND hard_count >= 0\r\nAND overall_count >= 0");

            migrationBuilder.AddCheckConstraint(
                name: "ck_answer_statistics_overall_count",
                table: "answer_statistics",
                sql: "overall_count >= normal_count\r\nAND overall_count >= hard_count\r\nAND overall_count - normal_count <= hard_count");
        }
    }
}
