using System.Text;
using Microsoft.Data.Sqlite;

var dbPath = args.Length > 0 ? args[0] : @"D:\morabbi\unified\server\prisma\dev.db";
if (!File.Exists(dbPath))
{
    Console.Error.WriteLine($"SQLite database not found: {dbPath}");
    return 1;
}

var sb = new StringBuilder();
sb.AppendLine("# تحلیل داده‌های روایات — راهکار جداسازی");
sb.AppendLine();
sb.AppendLine($"> تولیدشده توسط `backend/tools/analyze-hadith` در `{DateTime.Now:yyyy-MM-dd}`");
sb.AppendLine();
sb.AppendLine("## خلاصه");
sb.AppendLine();

using var conn = new SqliteConnection($"Data Source={dbPath}");
conn.Open();

// 1. Total count
using (var cmd = conn.CreateCommand())
{
    cmd.CommandText = "SELECT COUNT(*) FROM hadiths";
    var count = (long)cmd.ExecuteScalar()!;
    sb.AppendLine($"- **کل رکوردها:** {count:N0}");
}

// 2. Length distribution
sb.AppendLine();
sb.AppendLine("## توزیع طول متن (karakter)");
sb.AppendLine();
sb.AppendLine("| بازه | عربی | فارسی |");
sb.AppendLine("|------|-------|-------|");

var buckets = new (string Label, int Min, int Max)[]
{
    ("≤ ۵۰۰", 0, 500),
    ("۵۰۱-۲۰۰۰", 501, 2000),
    ("۲۰۰۱-۵۰۰۰", 2001, 5000),
    ("۵۰۰۱-۱۰۰۰۰", 5001, 10000),
    ("۱۰۰۰۱-۵۰۰۰۰", 10001, 50000),
    ("> ۵۰۰۰۰", 50001, int.MaxValue),
};

using (var cmd = conn.CreateCommand())
{
    cmd.CommandText = "SELECT id, LENGTH(textAr) as arLen, LENGTH(textFa) as faLen FROM hadiths WHERE textAr IS NOT NULL OR textFa IS NOT NULL";
    using var reader = cmd.ExecuteReader();
    var lengths = new List<(string Id, int ArLen, int FaLen)>();
    while (reader.Read())
    {
        var id = reader.GetString(0);
        var arLen = reader.IsDBNull(1) ? 0 : reader.GetInt32(1);
        var faLen = reader.IsDBNull(2) ? 0 : reader.GetInt32(2);
        lengths.Add((id, arLen, faLen));
    }

    var total = (long)lengths.Count;
    foreach (var b in buckets)
    {
        var inBucketAr = lengths.Count(l => l.ArLen >= b.Min && l.ArLen <= b.Max);
        var inBucketFa = lengths.Count(l => l.FaLen >= b.Min && l.FaLen <= b.Max);
        var pctAr = total > 0 ? (double)inBucketAr / total * 100 : 0;
        var pctFa = total > 0 ? (double)inBucketFa / total * 100 : 0;
        sb.AppendLine($"| {b.Label} | {inBucketAr:N0} ({pctAr:F1}٪) | {inBucketFa:N0} ({pctFa:F1}٪) |");
    }
}

// 3. Top 20 longest
sb.AppendLine();
sb.AppendLine("## ۲۰ روایت بلندترین");
sb.AppendLine();
sb.AppendLine("| # | منبع | طول عربی (karakter) |");
sb.AppendLine("|---|------|------|");

using (var cmd = conn.CreateCommand())
{
    cmd.CommandText = @"SELECT id, source, LENGTH(textAr) as len
FROM hadiths WHERE textAr IS NOT NULL
ORDER BY len DESC LIMIT 20";
    using var reader = cmd.ExecuteReader();
    int i = 1;
    while (reader.Read())
    {
        var source = reader.GetString(1);
        var len = reader.GetInt32(2);
        sb.AppendLine($"| {i++} | {source} | {len:N0} |");
    }
}

// 4. Sources
sb.AppendLine();
sb.AppendLine("## توزیع منابع");
sb.AppendLine();
sb.AppendLine("| منبع | تعداد |");
sb.AppendLine("|------|-------|");

using (var cmd = conn.CreateCommand())
{
    cmd.CommandText = "SELECT COALESCE(source, '(بدون منبع)') as src, COUNT(*) as cnt FROM hadiths GROUP BY src ORDER BY cnt DESC";
    using var reader = cmd.ExecuteReader();
    while (reader.Read())
        sb.AppendLine($"| {reader.GetString(0)} | {reader.GetInt64(1):N0} |");
}

// 5. Duplicates (same text)
sb.AppendLine();
sb.AppendLine("## روایات تکراری (متن یکسان)");
sb.AppendLine();

using (var cmd = conn.CreateCommand())
{
    cmd.CommandText = @"SELECT h1.id, h1.source, h2.id
FROM hadiths h1
JOIN hadiths h2 ON h1.textAr = h2.textAr AND h1.id < h2.id
WHERE h1.textAr IS NOT NULL AND LENGTH(h1.textAr) > 100
LIMIT 50";
    using var reader = cmd.ExecuteReader();
    int dupCount = 0;
    while (reader.Read() && dupCount < 10)
    {
        var id1 = reader.GetString(0);
        var source1 = reader.GetString(1);
        var id2 = reader.GetString(2);
        sb.AppendLine($"- `{id1}` ({source1}) = `{id2}`");
        dupCount++;
    }
    if (dupCount == 0) sb.AppendLine("تکراری پیدا نشد.");
}

// 6. Recommendation
sb.AppendLine();
sb.AppendLine("## راهکار پیشنهادی برای جستجوی عمیق");
sb.AppendLine();
sb.AppendLine("### گزینه ۱: جداسازی روایات طولانی (پیشنهادی)");
sb.AppendLine();
sb.AppendLine("```sql");
sb.AppendLine("-- جدول جدید برای چانه‌های متن طولانی");
sb.AppendLine("CREATE TABLE hadith_chunks (");
sb.AppendLine("  id BIGINT PRIMARY KEY,");
sb.AppendLine("  hadith_id BIGINT NOT NULL REFERENCES hadiths(id),");
sb.AppendLine("  chunk_index INT NOT NULL,");
sb.AppendLine("  chunk_text NVARCHAR(MAX) NOT NULL,");
sb.AppendLine("  CONSTRAINT uq_chunk UNIQUE (hadith_id, chunk_index)");
sb.AppendLine(");");
sb.AppendLine("-- ایندکس FULLTEXT روی chunk_text");
sb.AppendLine("CREATE FULLTEXT INDEX idx_hadith_chunks_ft ON hadith_chunks(chunk_text);");
sb.AppendLine("```");
sb.AppendLine();
sb.AppendLine("- هر روایت > ۲۰۰۰ کلمه به چانه‌های ۲۰۰۰ کلمه‌ای تقسیم شود");
sb.AppendLine("- جستجو روی چانه‌ها انجام شود و نتایج به hadith_id mapping شوند");
sb.AppendLine("- جستجوی عمیق از ۳۳-۶۰ ثانیه به زیر ۱ ثانیه می‌رسد");
sb.AppendLine();
sb.AppendLine("### گزینه ۲: In-Memory Cache (ساده‌تر)");
sb.AppendLine();
sb.AppendLine("- بارگذاری یک‌باره ۲۳۱MB متن به حافظه (RAM ~۵۰۰MB)");
sb.AppendLine("- جستجو با `String.Contains` روی آرایه در حافظه");
sb.AppendLine("- مناسب برای سرور با RAM کافی");
sb.AppendLine();
sb.AppendLine("### گزینه ۳: ElasticSearch / Meilisearch");
sb.AppendLine();
sb.AppendLine("- پیاده‌سازی فول‌متیکس جداگانه");
sb.AppendLine("- سنگین‌ترین گزینه ولی اسکیل‌بلیت‌ترین");

var outputDir = @"D:\morabbi\docs";
var outputPath = Path.Combine(outputDir, "HADITH_SPLIT_STRATEGY.md");
File.WriteAllText(outputPath, sb.ToString());
Console.WriteLine($"Report written to: {outputPath}");
return 0;
