using System.Text;
using System.Text.RegularExpressions;

namespace NameTendle.Api.Utilities;

public static class AnswerNormalizer
{
    public static string Normalize(string value)
    {
        var normalized = value
            .Normalize(NormalizationForm.FormKC)
            .ToLowerInvariant()
            .Replace("'", string.Empty)
            .Replace("’", string.Empty)
            .Trim();

        return Regex.Replace(normalized, @"\s+", " ");
    }
}