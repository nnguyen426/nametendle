namespace NameTendle.Api.Utilities;

public static class EditDistance
{
    public static int Calculate(string source, string target)
    {
        int rows = source.Length + 1;
        int columns = target.Length + 1;

        var distances = new int[rows, columns];

        for (int i = 0; i < rows; i++)
        {
            distances[i, 0] = i;
        }

        for (int j = 0; j < columns; j++)
        {
            distances[0, j] = j;
        }

        for (int i = 1; i < rows; i++)
        {
            for (int j = 1; j < columns; j++)
            {
                int substitutionCost =
                    source[i - 1] == target[j - 1] ? 0 : 1;

                distances[i, j] = Math.Min(
                    Math.Min(
                        distances[i - 1, j] + 1,
                        distances[i, j - 1] + 1),
                    distances[i - 1, j - 1] + substitutionCost);

                // Check for adjacent character transposition.
                if (
                    i > 1 &&
                    j > 1 &&
                    source[i - 1] == target[j - 2] &&
                    source[i - 2] == target[j - 1])
                {
                    distances[i, j] = Math.Min(
                        distances[i, j],
                        distances[i - 2, j - 2] + 1);
                }
            }
        }

        return distances[source.Length, target.Length];
    }
}