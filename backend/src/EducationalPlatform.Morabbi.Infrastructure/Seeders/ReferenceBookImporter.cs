using System.Security.Cryptography;
using System.Text;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace EducationalPlatform.Morabbi.Infrastructure.Seeders;

/// <summary>
/// Scans reference-book directories and stores ONLY metadata rows in
/// Ref_Books. The full text (1.3GB+) is never copied into SQL Server —
/// it stays on disk and is indexed into Meilisearch by the admin endpoint.
/// Idempotent (upsert by ExternalRef). Read-only on the source folders.
/// </summary>
public class ReferenceBookImporter
{
    private readonly AppDbContext _db;
    private readonly IConfiguration _config;

    public ReferenceBookImporter(AppDbContext db, IConfiguration config)
    {
        _db = db;
        _config = config;
    }

    public (string Tag, string Root)[] GetRoots() =>
    [
        ("bihar", _config["ReferenceBooks:EBiharPath"] ?? @"E:\بحارالانوار"),
        ("concepts", _config["ReferenceBooks:DConceptsPath"] ?? @"D:\1-متن اصلی ط دارالاحیاء التراث -نقشه مفهومی"),
    ];

    public async Task<(int Books, int Volumes)> ImportAllAsync()
    {
        int books = 0, volumes = 0;
        foreach (var (tag, root) in GetRoots())
        {
            if (!Directory.Exists(root)) continue;

            var dirs = new List<string>();
            if (SafeGetVolFiles(root).Count > 0) dirs.Add(root);
            dirs.AddRange(Directory.EnumerateDirectories(root, "*", SearchOption.AllDirectories)
                .Where(d => SafeGetVolFiles(d).Count > 0));

            foreach (var dir in dirs)
            {
                var files = SafeGetVolFiles(dir);
                if (files.Count == 0) continue;

                var rel = Path.GetRelativePath(root, dir);
                var extRef = $"{tag}:{ShortHash(rel)}";
                var title = dir == root
                    ? Path.GetFileName(root.TrimEnd(Path.DirectorySeparatorChar))
                    : Path.GetFileName(dir);
                if (string.IsNullOrWhiteSpace(title)) title = tag;
                if (title.Length > 300) title = title[..300];

                var book = await _db.RefBooks.FirstOrDefaultAsync(b => b.ExternalRef == extRef);
                if (book is null)
                {
                    book = new RefBook { ExternalRef = extRef };
                    _db.RefBooks.Add(book);
                }
                book.Title = title;
                book.Source = tag;
                book.TextPath = dir;
                book.Volume = $"0:{files.Count}";
                book.UpdatedAt = DateTime.UtcNow;

                books++;
                volumes += files.Count;
            }
        }

        await _db.SaveChangesAsync();
        return (books, volumes);
    }

    public static List<string> SafeGetVolFiles(string dir)
    {
        try
        {
            return Directory.GetFiles(dir, "vol*.txt")
                .Where(f => !f.EndsWith(".ok", StringComparison.OrdinalIgnoreCase))
                .OrderBy(f => VolumeNo(f))
                .ToList();
        }
        catch
        {
            return [];
        }
    }

    public static int VolumeNo(string path)
    {
        var name = Path.GetFileNameWithoutExtension(path);
        return int.TryParse(name.Replace("vol", ""), out var n) ? n : 0;
    }

    private static string ShortHash(string input)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(input));
        return Convert.ToHexString(bytes)[..16];
    }
}
