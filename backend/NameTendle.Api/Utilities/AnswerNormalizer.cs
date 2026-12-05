using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace NameTendle.Api.Utilities;

public static class AnswerNormalizer
{
    public static string Normalize(string value)
    {
        var normalized = value.Normalize(
            NormalizationForm.FormKC);

        normalized = RemoveDiacritics(normalized)
            .ToLowerInvariant()
            .Replace("'", string.Empty)
            .Replace("’", string.Empty)
            .Trim();

        return Regex.Replace(
            normalized,
            @"\s+",
            " ");
    }

    private static string RemoveDiacritics(string value)
    {
        var decomposed = value.Normalize(
            NormalizationForm.FormD);

        var result = new StringBuilder();
        var latinBase = false;

        foreach (var rune in decomposed.EnumerateRunes())
        {
            var category = Rune.GetUnicodeCategory(rune);

            if (category is
                UnicodeCategory.NonSpacingMark or
                UnicodeCategory.SpacingCombiningMark or
                UnicodeCategory.EnclosingMark)
            {
                if (!latinBase)
                {
                    result.Append(rune.ToString());
                }

                continue;
            }

            var replacement = rune.Value switch
            {
                'Đ' or 'Ð' => "D",
                'đ' or 'ð' => "d",
                'Ł' => "L",
                'ł' => "l",
                'Ø' => "O",
                'ø' => "o",
                'Æ' => "AE",
                'æ' => "ae",
                'Œ' => "OE",
                'œ' => "oe",
                'ß' => "ss",
                'ẞ' => "SS",
                'ı' => "i",
                'İ' => "I",
                _ => rune.ToString()
            };

            result.Append(replacement);

            latinBase = replacement.All(
                char.IsAsciiLetter);
        }

        return result.ToString().Normalize(
            NormalizationForm.FormC);
    }
}