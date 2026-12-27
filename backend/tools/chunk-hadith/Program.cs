using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Data.SqlClient;

const int MinChunk = 200;
const int MaxChunk = 6000;

// hadith number markers: "ح ٨٦٧٧", "٨٦٧٧ / ١.", "ح ٩٤١٨" (Persian/Arabic-Indic digits)
var markerRe = new Regex(
    @"(?:ح\s*)?[\u0660-\u0669\d]{1,7}\s*(?:/\s*[\u0660-\u0669\d]{1,4})?\s*[.):．]",
    RegexOptions.Compiled);

// Split a long Arabic text into individual hadiths.
// 1. Split at hadith-number markers.
// 2. Recursively split pieces that still exceed MaxChunk (a single long hadith).
List<(string Ref, string Body)> ChunkText(string text)
{
    var raw = markerRe.Split(text);
    var refs = markerRe.Matches(text).Select(m => m.Value.Trim()).ToList();

    var chunks = new List<(string Ref, string Body)>();
    for (int i = 0; i < raw.Length; i++)
    {
        var body = raw[i].Trim();
        if (body.Length < MinChunk)
        {
            // tiny fragment: prepend to previous chunk, or keep as intro if none
            if (chunks.Count > 0)
            {
                var (pr, pb) = chunks[^1];
                chunks[^1] = (pr, pb + " " + body);
            }
            continue;
        }
        var refNo = i - 1 >= 0 && i - 1 < refs.Count ? refs[i - 1] : null;
        if (body.Length <= MaxChunk)
        {
            chunks.Add((refNo ?? "", body));
        }
        else
        {
            // one very long hadith: split on sentences into MaxChunk-sized pieces
            var parts = SplitLong(body);
            int partIdx = 0;
            foreach (var p in parts)
            {
                if (p.Trim().Length < MinChunk) continue;
                var label = refNo ?? "";
                if (parts.Count > 1) label += $" (جزء {partIdx + 1})";
                chunks.Add((label, p.Trim()));
                partIdx++;
            }
        }
    }
    return chunks;
}

List<string> SplitLong(string s)
{
    var parts = new List<string>();
    var sentences = Regex.Split(s, @"(?<=[.؟!؟۔])\s+");
    var sb = new StringBuilder();
    foreach (var sen in sentences)
    {
        if (sb.Length + sen.Length > MaxChunk && sb.Length > 0)
        {
            parts.Add(sb.ToString());
            sb.Clear();
        }
        sb.Append(sen).Append(' ');
    }
    if (sb.Length > 0) parts.Add(sb.ToString());
    return parts;
}

var dryRun = args.Contains("--dry-run");
var connStr = "Server=.;Database=Morabbi_Dev;Trusted_Connection=True;TrustServerCertificate=True;";
using var conn = new SqlConnection(connStr);
conn.Open();

// read all long records
var longRecords = new List<(int Id, string Source, string TextAr)>();
using (var cmd = conn.CreateCommand())
{
    cmd.CommandText = "SELECT Id, Source, TextAr FROM Morabbi_hadiths WHERE LEN(TextAr) > 500";
    using var r = cmd.ExecuteReader();
    while (r.Read()) longRecords.Add((r.GetInt32(0), r.GetString(1), r.GetString(2)));
}

Console.WriteLine($"Long records (>500 chars): {longRecords.Count}");

if (dryRun)
{
    Console.WriteLine("\n=== DRY RUN: sample of 5 longest ===\n");
    foreach (var (id, source, textAr) in longRecords.OrderByDescending(x => x.TextAr.Length).Take(5))
    {
        var chunks = ChunkText(textAr);
        Console.WriteLine($"--- Id={id} Source={source} Len={textAr.Length} -> {chunks.Count} chunks ---");
        foreach (var (refNo, body) in chunks.Take(4))
        {
            var preview = body.Length > 120 ? body[..120] + "…" : body;
            Console.WriteLine($"  [{refNo}] ({body.Length}) {preview.Replace('\n', ' ')}");
        }
        if (chunks.Count > 4) Console.WriteLine($"  ... +{chunks.Count - 4} more");
        Console.WriteLine();
    }
    var totalChunks = longRecords.Sum(x => ChunkText(x.TextAr).Count);
    Console.WriteLine($"TOTAL: {longRecords.Count} records -> {totalChunks} chunks");
    return 0;
}

// real run: clear + repopulate
using (var tx = conn.BeginTransaction())
{
    try
    {
        using (var cmd = conn.CreateCommand())
        {
            cmd.Transaction = tx;
            cmd.CommandText = "DELETE FROM Morabbi_hadith_chunks";
            cmd.ExecuteNonQuery();
        }

        int total = 0;
        foreach (var (id, source, textAr) in longRecords)
        {
            var chunks = ChunkText(textAr);
            if (chunks.Count == 0) continue;
            for (int i = 0; i < chunks.Count; i++)
            {
                var (refNo, body) = chunks[i];
                using var ins = conn.CreateCommand();
                ins.Transaction = tx;
                ins.CommandText = "INSERT INTO Morabbi_hadith_chunks (HadithId, ChunkIndex, [Reference], TextAr) VALUES (@h, @i, @r, @t)";
                ins.Parameters.AddWithValue("@h", id);
                ins.Parameters.AddWithValue("@i", i);
                ins.Parameters.AddWithValue("@r", (object?)refNo ?? DBNull.Value);
                ins.Parameters.AddWithValue("@t", body);
                ins.ExecuteNonQuery();
                total++;
            }
        }
        tx.Commit();
        Console.WriteLine($"Inserted {total} chunks from {longRecords.Count} records.");
    }
    catch
    {
        tx.Rollback();
        throw;
    }
}

return 0;
