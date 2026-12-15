-- Migration: Add reference books meta table (meta ONLY — full text stays on disk / Meili)
-- Safe: only ADDS a table; no existing data is touched.
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Morabbi_ref_books')
BEGIN
    CREATE TABLE [morabbi].[Morabbi_ref_books]
    (
        [Id]          INT IDENTITY(1,1) PRIMARY KEY,
        [ExternalRef] NVARCHAR(100)  NOT NULL,
        [Title]       NVARCHAR(300)  NOT NULL,
        [Author]      NVARCHAR(100)  NULL,
        [Category]    NVARCHAR(200)  NULL,
        [Source]      NVARCHAR(200)  NULL,
        [TextPath]    NVARCHAR(500)  NULL,
        [ChunkCount]  INT            NOT NULL DEFAULT 0,
        [Volume]      NVARCHAR(100)  NULL,
        [CreatedAt]   DATETIME2      NOT NULL,
        [UpdatedAt]   DATETIME2      NOT NULL,
        CONSTRAINT UQ_RefBooks_ExternalRef UNIQUE ([ExternalRef])
    );
END
GO
