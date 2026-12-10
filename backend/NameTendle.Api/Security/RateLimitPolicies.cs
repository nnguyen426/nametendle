namespace NameTendle.Api.Security;

public static class RateLimitPolicies
{
    public const string DailyChallenge = "daily-challenge";
    public const string StartGame = "start-game";
    public const string SubmitAnswer = "submit-answer";
    public const string RecoverSession = "recover-session";
    public const string GiveUp = "give-up";
    public const string Statistics = "statistics";
}