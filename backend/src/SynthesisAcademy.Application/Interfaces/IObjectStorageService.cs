namespace SynthesisAcademy.Application.Interfaces;

public interface IObjectStorageService
{
    Task EnsureBucketExistsAsync(string bucketName, CancellationToken cancellationToken = default);
    Task UploadStreamAsync(
        string bucketName,
        string objectKey,
        Stream contentStream,
        long contentLength,
        string contentType,
        CancellationToken cancellationToken = default);
    Task<(Stream Stream, string ContentType, long ContentLength)> OpenReadAsync(
        string bucketName,
        string objectKey,
        CancellationToken cancellationToken = default);
    Task<Stream> DownloadStreamAsync(
        string bucketName,
        string objectKey,
        CancellationToken cancellationToken = default);
    Task DeleteObjectAsync(
        string bucketName,
        string objectKey,
        CancellationToken cancellationToken = default);
}
