using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using Microsoft.IdentityModel.JsonWebTokens;

namespace EducationalPlatform.Morabbi.API.Services;

/// <summary>
/// Backend-for-Frontend برای otuh2 (الگوی docs/integration/00-bff-pattern.md):
/// مرورگر هرگز توکن otuh2 را نمی‌بیند؛ کد در سرور مبادله و توکن *محلی* مورابی صادر می‌شود.
/// با کلیدهای Otuh2Bff:* پیکربندی می‌شود؛ اگر Authority/ClientId تنظیم نباشند عملاً خاموش است
/// (رفتار فعلی prod بدون تغییر می‌ماند).
/// </summary>
public sealed class Otuh2BffService
{
    public const string StateCookieName = "mr.oauth";
    public const string DefaultCallbackPath = "/api/auth/otuh2/callback";

    private readonly IConfiguration _configuration;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<Otuh2BffService> _logger;

    public Otuh2BffService(
        IConfiguration configuration,
        IHttpClientFactory httpClientFactory,
        ILogger<Otuh2BffService> logger)
    {
        _configuration = configuration;
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    private string Authority => (_configuration["Otuh2Bff:Authority"] ?? string.Empty).TrimEnd('/');
    private string ClientId => _configuration["Otuh2Bff:ClientId"] ?? string.Empty;
    private string ClientSecret => _configuration["Otuh2Bff:ClientSecret"]
        ?? Environment.GetEnvironmentVariable("MORABBI_OTUH2_CLIENT_SECRET")
        ?? string.Empty;
    private string Scope => _configuration["Otuh2Bff:Scope"] ?? "openid profile roles email";
    public string CallbackPath => _configuration["Otuh2Bff:CallbackPath"] ?? DefaultCallbackPath;

    /// <summary>آدرس صفحهٔ callback فرانت. با hash-routing ساخته می‌شود (…/#/auth/callback).</summary>
    public string FrontendCallbackUrl => _configuration["Otuh2Bff:FrontendCallbackUrl"] ?? string.Empty;

    public string FrontendLoginUrl => _configuration["Otuh2Bff:FrontendLoginUrl"]
        ?? (FrontendCallbackUrl.Length > 0
            ? FrontendCallbackUrl.Replace("/auth/callback", "/login", StringComparison.Ordinal)
            : string.Empty);

    /// <summary>حالت SSO تنها با سه مقدار لازم فعال می‌شود؛ نبودشان = رفتار قبلی.</summary>
    public bool IsEnabled =>
        Authority.Length > 0 && ClientId.Length > 0 && FrontendCallbackUrl.Length > 0;

    /// <summary>
    /// redirect_uri: پیش‌فرض از خودِ درخواست ساخته می‌شود تا PathBase (…/morabi)
    /// روی هاست و ریشه در dev هر دو درست باشند؛ با Otuh2Bff:RedirectUri قابل override است.
    /// </summary>
    public string GetRedirectUri(HttpRequest request) =>
        _configuration["Otuh2Bff:RedirectUri"] is { Length: > 0 } configured
            ? configured
            : $"{request.Scheme}://{request.Host}{request.PathBase}{CallbackPath}";

    public string BuildAuthorizeUrl(HttpRequest request, string state) =>
        $"{Authority}/connect/authorize" +
        $"?response_type=code" +
        $"&client_id={Uri.EscapeDataString(ClientId)}" +
        $"&redirect_uri={Uri.EscapeDataString(GetRedirectUri(request))}" +
        $"&scope={Uri.EscapeDataString(Scope)}" +
        $"&state={Uri.EscapeDataString(state)}";

    /// <summary>
    /// آدرس صفحهٔ ورود otuh2 برای این درخواست؛ پس از ورود، کاربر با access_token
    /// به callback خودمان برمی‌گردد.
    /// </summary>
    public string BuildLoginUiUrl(HttpRequest request, string state, string? returnTo)
    {
        var callback = GetRedirectUri(request)
            + (GetRedirectUri(request).Contains('?') ? "&" : "?")
            + "state=" + Uri.EscapeDataString(state);
        if (!string.IsNullOrEmpty(returnTo))
            callback += "&returnTo=" + Uri.EscapeDataString(returnTo);
        return $"{Authority}/auth/login?returnUrl={Uri.EscapeDataString(callback)}";
    }

    /// <summary>
    /// توکن بازگشتی از صفحهٔ ورود را با userinfo سمت otuh2 اعتبارسنجی می‌کند
    /// (امضا/انقضا/نشست همان‌جا بررسی می‌شود) و پروفایل کاربر را برمی‌گرداند.
    /// </summary>
    public async Task<(OidcUserProfile? Profile, string? Error)> FetchUserInfoAsync(string accessToken, CancellationToken cancellationToken)
    {
        try
        {
            var client = _httpClientFactory.CreateClient("otuh2");
            client.Timeout = TimeSpan.FromSeconds(_configuration.GetValue<int?>("Otuh2Bff:TimeoutSeconds") ?? 15);

            using var request = new HttpRequestMessage(HttpMethod.Get, $"{Authority}/connect/userinfo");
            request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", accessToken);
            using var response = await client.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning("otuh2 userinfo failed: {Status}", (int)response.StatusCode);
                return (null, "کد ورود در سرویس احراز هویت پذیرفته نشد (منقضی یا نامعتبر).");
            }

            using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
            var root = doc.RootElement;
            var sub = root.TryGetProperty("sub", out var subEl) ? subEl.GetString() : null;
            if (string.IsNullOrEmpty(sub))
                return (null, "claim «sub» در پاسخ سرویس احراز هویت یافت نشد.");

            var name = root.TryGetProperty("name", out var nameEl) ? nameEl.GetString() : null;
            var roles = new List<string>();
            if (root.TryGetProperty("roles", out var rolesEl) && rolesEl.ValueKind == JsonValueKind.Array)
                foreach (var r in rolesEl.EnumerateArray())
                    if (r.GetString() is { Length: > 0 } v) roles.Add(v);
            if (root.TryGetProperty("role", out var roleEl) && roleEl.GetString() is { Length: > 0 } single)
                roles.Add(single);

            return (new OidcUserProfile(sub, name, sub, roles.FirstOrDefault(), roles), null);
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
        {
            _logger.LogWarning(ex, "otuh2 userinfo error");
            return (null, "سرویس احراز هویت در دسترس نیست؛ لطفاً دوباره تلاش کنید.");
        }
    }

    /// <summary>
    /// آدرس end-session otuh2: نشست SSO نهضت را در مرورگر می‌بندد.
    /// post_logout_redirect_uri برای این کلاینت ثبت نشده، پس فقط ناوبری top-level انجام می‌شود
    /// (بدون پارامتر بازگشت؛ otuh2 خودش بعد از خروج به ریشهٔ سایت خودش می‌رود).
    /// </summary>
    public string BuildEndSessionUrl() => $"{Authority}/connect/logout";

    public static string CreateState() =>
        Convert.ToHexString(RandomNumberGenerator.GetBytes(32));

    public void WriteStateCookie(HttpContext context, string state, string? returnTo)
    {
        var payload = JsonSerializer.Serialize(new BffState(state, returnTo));
        context.Response.Cookies.Append(StateCookieName, payload, new CookieOptions
        {
            HttpOnly = true,
            SameSite = SameSiteMode.Lax,          // زنجیرهٔ 302 otuh2 → callback این را لازم دارد
            Secure = context.Request.IsHttps,
            Path = "/",
            MaxAge = TimeSpan.FromMinutes(10)
        });
    }

    public BffState? ReadAndClearStateCookie(HttpContext context)
    {
        var raw = context.Request.Cookies[StateCookieName];
        if (!string.IsNullOrEmpty(raw))
        {
            context.Response.Cookies.Delete(StateCookieName, new CookieOptions { Path = "/" });
        }
        if (string.IsNullOrEmpty(raw)) return null;
        try
        {
            return JsonSerializer.Deserialize<BffState>(raw);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    public static bool StateMatches(string? expected, string? actual) =>
        !string.IsNullOrEmpty(expected) && !string.IsNullOrEmpty(actual) &&
        CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(actual));

    /// <summary>
    /// مبادلهٔ کد با /connect/token (client_secret_post). نتیجه شامل پروفایل (یا null) و
    /// پیام خطای فارسیِ قابل‌نمایش است.
    /// </summary>
    public async Task<(OidcUserProfile? Profile, string? Error)> ExchangeCodeAsync(
        string code, HttpRequest request, CancellationToken cancellationToken)
    {
        try
        {
            var client = _httpClientFactory.CreateClient("otuh2");
            client.Timeout = TimeSpan.FromSeconds(
                _configuration.GetValue<int?>("Otuh2Bff:TimeoutSeconds") ?? 15);

            using var form = new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["grant_type"] = "authorization_code",
                ["code"] = code,
                ["redirect_uri"] = GetRedirectUri(request),
                ["client_id"] = ClientId,
                ["client_secret"] = ClientSecret
            });

            using var response = await client.PostAsync($"{Authority}/connect/token", form, cancellationToken);
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning("otuh2 token exchange failed: {Status} body: {Body}", (int)response.StatusCode, body);
                return (null, "کد ورود در سرویس احراز هویت پذیرفته نشد (منقضی یا نامعتبر).");
            }

            using var doc = JsonDocument.Parse(body);
            if (!doc.RootElement.TryGetProperty("access_token", out var accessTokenEl))
            {
                return (null, "پاسخ سرویس احراز هویت شامل توکن نیست.");
            }

            var profile = ReadProfile(accessTokenEl.GetString());
            return profile is null
                ? (null, "claim «sub» در توکن سرویس احراز هویت یافت نشد.")
                : (profile, null);
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
        {
            _logger.LogWarning(ex, "otuh2 token exchange error");
            return (null, "سرویس احراز هویت در دسترس نیست؛ لطفاً دوباره تلاش کنید.");
        }
    }

    /// <summary>
    /// claimها را از payload access_token می‌خواند. توکن مستقیماً از token endpoint همان
    /// IdP (روی TLS) آمده، پس امضای مجدد لازم نیست؛ فقط ساختار payload خوانده می‌شود.
    /// </summary>
    private OidcUserProfile? ReadProfile(string? accessToken)
    {
        if (string.IsNullOrWhiteSpace(accessToken)) return null;
        var jwt = new JsonWebTokenHandler().ReadJsonWebToken(accessToken);

        string? First(params string[] claimNames) =>
            claimNames
                .Select(name => jwt.Claims.FirstOrDefault(c => c.Type == name)?.Value)
                .FirstOrDefault(v => !string.IsNullOrWhiteSpace(v));

        var subject = First("sub");
        if (string.IsNullOrWhiteSpace(subject)) return null;

        var given = First("given_name");
        var family = First("family_name");
        var fullName = First("name")
            ?? (!string.IsNullOrEmpty(given) || !string.IsNullOrEmpty(family)
                ? string.Join(' ', new[] { given, family }.Where(p => !string.IsNullOrWhiteSpace(p))).Trim()
                : null);

        // primary_role اولویت دارد؛ سپس بقیهٔ claimهای role در همان ترتیب توکن.
        var primaryRole = jwt.Claims.FirstOrDefault(c => c.Type == "primary_role")?.Value;
        var roleClaims = jwt.Claims
            .Where(c => c.Type == "role")
            .Select(c => c.Value)
            .ToList();
        if (!string.IsNullOrWhiteSpace(primaryRole)) roleClaims.Insert(0, primaryRole!);

        return new OidcUserProfile(
            Subject: subject,
            Name: string.IsNullOrWhiteSpace(fullName) ? First("preferred_username") : fullName,
            Phone: First("phone_number"),
            Role: PickMorabbiRole(roleClaims),
            Roles: roleClaims
        );
    }

    /// <summary>
    /// نقش مورابی از میان claimهای نقش: primary_role اولویت دارد؛ پیشوند فضای نام
    /// («mr:») حذف و فقط نقش‌های شناخته‌شدهٔ مورابی پذیرفته می‌شوند.
    /// </summary>
    private static string? PickMorabbiRole(IEnumerable<string> rawRoles)
    {
        var normalized = rawRoles
            .Where(r => !string.IsNullOrWhiteSpace(r))
            .Select(NormalizeRole)
            .Where(r => r is not null)
            .Cast<string>()
            .ToList();
        return normalized.Count > 0 ? normalized[0] : null;
    }

    private static string? NormalizeRole(string role)
    {
        var colon = role.IndexOf(':');
        if (colon < 0) return RoleNames.All.Contains(role) ? role : null;
        var (ns, bare) = (role[..colon], role[(colon + 1)..]);
        if (ns.Equals("mr", StringComparison.OrdinalIgnoreCase) && RoleNames.All.Contains(bare))
            return bare;
        // نسخه‌های بدون پیشوند یا نام‌های قدیمی که مستقیماً در فهرست مورابی هستند:
        return RoleNames.All.Contains(role) ? role : null;
    }

    public sealed record BffState(string State, string? ReturnTo);
}
