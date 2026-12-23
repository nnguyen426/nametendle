using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace NameTendle.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddSessionAnswerTiming : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "accepted_elapsed_time_ms",
                table: "session_answers",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_session_answers_elapsed_time",
                table: "session_answers",
                sql: "accepted_elapsed_time_ms >= 0");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_session_answers_elapsed_time",
                table: "session_answers");

            migrationBuilder.DropColumn(
                name: "accepted_elapsed_time_ms",
                table: "session_answers");
        }
    }
}
