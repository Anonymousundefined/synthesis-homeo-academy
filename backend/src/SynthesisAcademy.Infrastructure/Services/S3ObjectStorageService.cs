using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using Amazon.S3.Util;
using Microsoft.Extensions.Configuration;
using SynthesisAcademy.Application.Interfaces;

namespace SynthesisAcademy.Infrastructure.Services;

public class S3ObjectStorageService : IObjectStorageService
{
    private readonly IAmazonS3 _s3Client;

    public S3ObjectStorageService(IConfiguration configuration)
    {
        var serviceUrl = configuration["ObjectStorage:ServiceUrl"] ?? "http://localhost:9000";
        var accessKey = configuration["ObjectStorage:AccessKey"] ?? "synthesis_local_key";
        var secretKey = configuration["ObjectStorage:SecretKey"] ?? "synthesis_local_secret";

        var credentials = new BasicAWSCredentials(accessKey, secretKey);
        var config = new AmazonS3Config
        {
            ServiceURL = serviceUrl,
            ForcePathStyle = true
        };

        _s3Client = new AmazonS3Client(credentials, config);
    }

    public async Task EnsureBucketExistsAsync(string bucketName, CancellationToken cancellationToken = default)
    {
        var exists = await AmazonS3Util.DoesS3BucketExistV2Async(_s3Client, bucketName);
        if (!exists)
        {
            await _s3Client.PutBucketAsync(new PutBucketRequest
            {
                BucketName = bucketName
            }, cancellationToken);
        }
    }

    public async Task UploadStreamAsync(
        string bucketName,
        string objectKey,
        Stream contentStream,
        long contentLength,
        string contentType,
        CancellationToken cancellationToken = default)
    {
        await EnsureBucketExistsAsync(bucketName, cancellationToken);

        var request = new PutObjectRequest
        {
            BucketName = bucketName,
            Key = objectKey,
            InputStream = contentStream,
            ContentType = contentType,
            AutoCloseStream = false
        };

        if (contentLength > 0)
        {
            request.Headers.ContentLength = contentLength;
        }

        await _s3Client.PutObjectAsync(request, cancellationToken);
    }

    public async Task<(Stream Stream, string ContentType, long ContentLength)> OpenReadAsync(
        string bucketName,
        string objectKey,
        CancellationToken cancellationToken = default)
    {
        var response = await _s3Client.GetObjectAsync(new GetObjectRequest
        {
            BucketName = bucketName,
            Key = objectKey
        }, cancellationToken);

        return (
            response.ResponseStream,
            response.Headers.ContentType ?? "application/octet-stream",
            response.ContentLength
        );
    }

    public async Task<Stream> DownloadStreamAsync(
        string bucketName,
        string objectKey,
        CancellationToken cancellationToken = default)
    {
        var response = await _s3Client.GetObjectAsync(new GetObjectRequest
        {
            BucketName = bucketName,
            Key = objectKey
        }, cancellationToken);

        return response.ResponseStream;
    }

    public async Task DeleteObjectAsync(
        string bucketName,
        string objectKey,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(bucketName) || string.IsNullOrWhiteSpace(objectKey))
            return;

        try
        {
            await _s3Client.DeleteObjectAsync(new DeleteObjectRequest
            {
                BucketName = bucketName,
                Key = objectKey
            }, cancellationToken);
        }
        catch
        {
            // Ignore missing object errors during cleanup
        }
    }
}
