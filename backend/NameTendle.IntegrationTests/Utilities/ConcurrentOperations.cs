namespace NameTendle.IntegrationTests.Utilities;

internal static class ConcurrentOperations
{
    public static async Task<T[]> RunAsync<T>(
        params Func<Task<T>>[] operations)
    {
        var startSignal = new TaskCompletionSource(
            TaskCreationOptions.RunContinuationsAsynchronously);

        var tasks = operations
            .Select(async operation =>
            {
                await startSignal.Task;

                return await operation();
            })
            .ToArray();

        startSignal.SetResult();

        return await Task.WhenAll(tasks);
    }
}