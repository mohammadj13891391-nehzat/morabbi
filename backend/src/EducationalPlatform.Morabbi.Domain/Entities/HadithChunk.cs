using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EducationalPlatform.Morabbi.Domain.Entities;

[Table("Morabbi_hadith_chunks")]
public class HadithChunk
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    public int HadithId { get; set; }

    public Hadith? Hadith { get; set; }

    public int ChunkIndex { get; set; }

    [Column(TypeName = "nvarchar(100)")]
    public string? Reference { get; set; }

    [Column(TypeName = "nvarchar(max)")]
    public string TextAr { get; set; } = string.Empty;
}
