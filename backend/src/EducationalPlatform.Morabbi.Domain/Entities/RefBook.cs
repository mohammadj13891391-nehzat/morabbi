using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EducationalPlatform.Morabbi.Domain.Entities;

[Table("Morabbi_ref_books")]
public class RefBook
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    // مرجع خارجی (مثلاً ID کتاب در E:\بحارالانوار یا D:\1-متن اصلی)
    [Column(TypeName = "nvarchar(100)")]
    public string ExternalRef { get; set; } = string.Empty;

    [Column(TypeName = "nvarchar(300)")]
    public string Title { get; set; } = string.Empty;

    [Column(TypeName = "nvarchar(100)")]
    public string? Author { get; set; }

    [Column(TypeName = "nvarchar(200)")]
    public string? Category { get; set; }

    [Column(TypeName = "nvarchar(200)")]
    public string? Source { get; set; }

    [Column(TypeName = "nvarchar(500)")]
    public string? TextPath { get; set; }

    public int ChunkCount { get; set; }

    [Column(TypeName = "nvarchar(100)")]
    public string? Volume { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
