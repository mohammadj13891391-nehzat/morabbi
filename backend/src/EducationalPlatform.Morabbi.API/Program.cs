using System.IdentityModel.Tokens.Jwt;
using System.Text;
using System.Text.Json.Serialization;
using EducationalPlatform.Morabbi.API.Jobs;
using EducationalPlatform.Morabbi.API.Middleware;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using EducationalPlatform.Morabbi.Infrastructure.Seeders;
using EducationalPlatform.Morabbi.Infrastructure.Security;
using EducationalPlatform.Morabbi.Infrastructure.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
        options.JsonSerializerOptions.Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping;
        options.JsonSerializerOptions.PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
        options.JsonSerializerOptions.PropertyNameCaseInsensitive = true;
    });

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection"),
        sql => sql.MigrationsHistoryTable("__MorabbiMigrations", "morabbi")));

var oidcConfig = builder.Configuration.GetSection("Oidc");
var localAuthConfig = builder.Configuration.GetSection("LocalAuth");
var isDev = builder.Environment.IsDevelopment();

var localSecret = localAuthConfig["Secret"]
    ?? Environment.GetEnvironmentVariable("MORABBI_LOCAL_AUTH_SECRET");
if (string.IsNullOrWhiteSpace(localSecret))
{
    throw new InvalidOperationException("LocalAuth:Secret is empty — set it in appsettings.Development.json (dev) or via the MORABBI_LOCAL_AUTH_SECRET env var (prod).");
}
var localIssuer = localAuthConfig["Issuer"] ?? "http://localhost:3010";
var localAudience = localAuthConfig["Audience"] ?? localIssuer;
var localKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(localSecret));

var localValidationParams = new TokenValidationParameters
{
    ValidateIssuer = true,
    ValidIssuer = localIssuer,
    ValidateAudience = true,
    ValidAudience = localAudience,
    ValidateIssuerSigningKey = true,
    IssuerSigningKey = localKey,
    ValidateLifetime = true,
    ValidTypes = new[] { "at+jwt" },
    NameClaimType = "sub",
    RoleClaimType = "role"
};

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.MapInboundClaims = false;

    if (isDev)
    {
        options.RequireHttpsMetadata = false;
        options.TokenValidationParameters = localValidationParams;
    }
    else
    {
        options.RequireHttpsMetadata = oidcConfig.GetValue<bool>("RequireHttpsMetadata");
        var authority = oidcConfig["Authority"];

        if (string.IsNullOrWhiteSpace(authority))
        {
            // No external OIDC configured (standalone deployment): tokens are
            // issued and validated locally with LocalAuth:Secret.
            options.TokenValidationParameters = localValidationParams;
        }
        else
        {
            options.Authority = authority;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateAudience = true,
            ValidAudience = oidcConfig["ValidAudience"] ?? "https://api.nehzat128.ir",
            ValidTypes = new[] { "at+jwt" },
            NameClaimType = "sub",
            RoleClaimType = "role"
        };

        options.Events = new JwtBearerEvents
        {
            OnAuthenticationFailed = async context =>
            {
                var authHeader = context.Request.Headers.Authorization.ToString();
                if (!authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
                {
                    return;
                }
                var token = authHeader["Bearer ".Length..];
                try
                {
                    var handler = new JsonWebTokenHandler();
                    var payload = handler.ReadJsonWebToken(token);
                    if (payload.Issuer != localIssuer)
                    {
                        return;
                    }
                    var result = await handler.ValidateTokenAsync(token, localValidationParams);
                    if (result.IsValid)
                    {
                        context.Success();
                    }
                }
                catch
                {
                    // keep the original failure
                }
            }
        };
        }
    }
});

// No FallbackPolicy: MorabbiControllerBase carries [Authorize], which protects every
// controller. A FallbackPolicy would also gate non-controller routes (Swagger UI,
// /openapi/v1.json) and break the dev API browser.
builder.Services.AddAuthorization();

builder.Services.AddHttpClient();
builder.Services.AddHttpClient("otuh2");
builder.Services.AddSingleton<EducationalPlatform.Morabbi.API.Services.Otuh2BffService>();
builder.Services.AddSingleton<ITokenService, TokenService>();
builder.Services.AddScoped<INehzatHubClient, NehzatHubClient>();
builder.Services.AddScoped<IMorabbiUserService, MorabbiUserService>();
builder.Services.AddScoped<IBranchService, BranchService>();
builder.Services.AddScoped<IMaktabService, MaktabService>();
builder.Services.AddScoped<IDailyReportService, DailyReportService>();
builder.Services.AddScoped<ILessonPlanService, LessonPlanService>();
builder.Services.AddScoped<IEvaluationService, EvaluationService>();
builder.Services.AddScoped<IRecognitionService, RecognitionService>();
builder.Services.AddScoped<INotificationService, NotificationService>();
builder.Services.AddScoped<IPushSubscriptionService, PushSubscriptionService>();
builder.Services.AddScoped<IDashboardService, DashboardService>();
builder.Services.AddScoped<ITarbiyatiService, TarbiyatiService>();
builder.Services.AddScoped<IPointsService, PointsService>();
builder.Services.AddScoped<IAnalyticsService, AnalyticsService>();
builder.Services.AddScoped<ITrainingReportService, TrainingReportService>();
builder.Services.AddScoped<IAcademyService, AcademyService>();
builder.Services.AddScoped<IExportService, ExportService>();
builder.Services.AddScoped<ISearchService, SearchService>();
builder.Services.AddScoped<IFallbackSearchService, MeiliSearchService>();
builder.Services.AddScoped<ICommentService, CommentService>();
builder.Services.AddScoped<IAiService, AiService>();
builder.Services.AddScoped<IBookService, BookService>();
builder.Services.AddScoped<IPolicyService, PolicyService>();
builder.Services.AddScoped<IUserAdminService, UserAdminService>();
builder.Services.AddScoped<IAuditService, AuditService>();
builder.Services.AddScoped<IFeedbackService, FeedbackService>();
// خلاصهٔ هفتگی بازخورد: بررسی دوره‌ای در پس‌زمینه (حداکثر یک ارسال در ۷ روز).
builder.Services.AddHostedService<FeedbackDigestJob>();
builder.Services.AddHostedService<TrainingReportJob>();
builder.Services.AddScoped<SampleDataSeeder>();

builder.Services.AddEndpointsApiExplorer();

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, ct) =>
    {
        context.HttpContext.Response.ContentType = "application/json";
        await context.HttpContext.Response.WriteAsync(
            """{"message":"بازخواست‌های زیادی ارسال کردید. لطفاً چند لحظه صبر کنید."}""", ct);
    };
    options.GlobalLimiter = System.Threading.RateLimiting.PartitionedRateLimiter.Create<HttpContext, string>(
        httpContext => System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
            httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions
            {
                PermitLimit = 120,
                Window = TimeSpan.FromMinutes(1),
                QueueProcessingOrder = System.Threading.RateLimiting.QueueProcessingOrder.OldestFirst,
                AutoReplenishment = true
            }));
});

if (isDev)
{
    builder.Services.AddSwaggerGen();
}

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>();
        if (allowedOrigins is not { Length: > 0 })
        {
            allowedOrigins = isDev ? new[] { "http://localhost:4210" } : Array.Empty<string>();
        }
        if (allowedOrigins.Length > 0)
        {
            policy.WithOrigins(allowedOrigins)
                  .AllowAnyMethod()
                  .AllowAnyHeader()
                  .AllowCredentials();
        }
    });
});

var app = builder.Build();

// Sub-path hosting (e.g. IIS sub-application under /morabi): strip the prefix so
// controllers keep their /api/... routes. Configure via the PathBase config key or
// the ASPNETCORE_PATHBASE env var; leave empty for root hosting (dev).
var pathBase = builder.Configuration["PathBase"] ?? Environment.GetEnvironmentVariable("ASPNETCORE_PATHBASE");
if (!string.IsNullOrWhiteSpace(pathBase))
{
    app.UsePathBase(pathBase);
}

app.UseMiddleware<GlobalExceptionMiddleware>();
app.UseRateLimiter();

if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}

app.UseCors();

if (isDev)
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "Morabbi API v1");
        options.DocumentTitle = "Morabbi API";
    });
}

app.UseAuthentication();
app.UseMiddleware<MorabbiSyncMiddleware>();
app.UseAuthorization();
app.MapControllers();

using (var scope = app.Services.CreateScope())
{
    var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("Startup");
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

    // TEMP REPAIR HOOK - remove after use
    var repairFile = Path.Combine(AppContext.BaseDirectory, "repair.sql");
    if (File.Exists(repairFile))
    {
        try
        {
            foreach (var batch in File.ReadAllText(repairFile).Split("GO", StringSplitOptions.RemoveEmptyEntries))
            {
                var sqlText = batch.Trim();
                if (sqlText.Length > 0) db.Database.ExecuteSqlRaw(sqlText);
            }
            File.Move(repairFile, repairFile + ".done", overwrite: true);
            logger.LogInformation("DIAG repair applied");
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "DIAG repair failed: {msg}", ex.Message);
        }
    }

    if (args.Contains("--seed"))
    {
        if (app.Environment.IsProduction())
        {
            // EnsureDeleted would DROP the whole database — on shared hosting the
            // same database may contain other applications' tables. Never wipe in Production.
            logger.LogError("--seed deletion is disabled in Production (it would drop the entire database). Run without --seed to migrate + seed.");
        }
        else
        {
            db.Database.EnsureDeleted();
            if (db.Database.GetMigrations().Any()) db.Database.Migrate();
            else db.Database.EnsureCreated();
        }
    }
    else
    {
        try
        {
            var connStr = db.Database.GetConnectionString();
            if (string.IsNullOrWhiteSpace(connStr))
                throw new InvalidOperationException("Database connection string is not configured.");

            if (!DatabaseExists(connStr))
            {
                if (db.Database.GetMigrations().Any()) db.Database.Migrate();
                else db.Database.EnsureCreated();
            }
            else if (db.Database.GetAppliedMigrations().Any())
            {
                if (db.Database.GetPendingMigrations().Any()) db.Database.Migrate();
            }
            else if (!HasTables(db))
            {
                if (db.Database.GetMigrations().Any()) db.Database.Migrate();
                else db.Database.EnsureCreated();
            }
            else
            {
                // Shared database: other applications' tables exist but our isolated
                // schema has no migration history yet — apply pending migrations.
                if (db.Database.GetPendingMigrations().Any()) db.Database.Migrate();
            }
        }
        catch (Microsoft.Data.SqlClient.SqlException ex) when (ex.Number is 918 or 4060)
        {
            if (db.Database.GetMigrations().Any()) db.Database.Migrate();
            else db.Database.EnsureCreated();
        }
    }

    // بازتولید یکباری (idempotent): شعبهٔ اصلیِ کاربران موجود → جدول پیوت Morabbi_user_branches
    // تا منطق چندشعبگی با داده‌های قدیمی هم‌ساز بماند.
    var seeder = scope.ServiceProvider.GetRequiredService<SampleDataSeeder>();
    try
    {
        await seeder.SeedAsync();
    db.Database.ExecuteSqlRaw(
        @"INSERT INTO morabbi.Morabbi_user_branches (UserId, BranchId, CreatedAt)
          SELECT u.Id, u.BranchId, SYSUTCDATETIME()
          FROM morabbi.Morabbi_users u
          WHERE u.BranchId IS NOT NULL
            AND NOT EXISTS (SELECT 1 FROM morabbi.Morabbi_user_branches ub
                            WHERE ub.UserId = u.Id AND ub.BranchId = u.BranchId)");
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "Seeding failed - app will start anyway: {msg}", ex.Message);
    }
}

app.Run();

static bool HasTables(AppDbContext db)
    => db.Database.SqlQueryRaw<int>("SELECT 1 AS [Value] FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_TYPE = 'BASE TABLE'").Any();

static bool DatabaseExists(string connectionString)
{
    var builder = new SqlConnectionStringBuilder(connectionString);
    var dbName = builder.InitialCatalog;
    builder.InitialCatalog = "master";
    using var conn = new SqlConnection(builder.ConnectionString);
    conn.Open();
    using var cmd = new SqlCommand("SELECT COUNT(*) FROM sys.databases WHERE name = @name", conn);
    cmd.Parameters.AddWithValue("@name", dbName);
    return (int)cmd.ExecuteScalar() > 0;
}
