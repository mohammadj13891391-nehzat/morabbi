using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using EducationalPlatform.Morabbi.Infrastructure.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace EducationalPlatform.Morabbi.Infrastructure.Seeders;

public class SampleDataSeeder
{
    private readonly AppDbContext _db;
    private readonly ILogger<SampleDataSeeder> _logger;

    public SampleDataSeeder(AppDbContext db, ILogger<SampleDataSeeder> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task SeedAsync()
    {
        await SeedReferenceCatalogsAsync();
        await SeedHadithChunksAsync();
        await SeedCalendarOccasionsAsync();
        await SeedCalendarEventsAsync();
        if (await _db.Branches.AnyAsync()) return;

        var maktabs = new[]
        {
            new Maktab { Name = "مکتب حضرت علی اصغر علیه‌السلام", Code = "MAKTAB-ASQAR", Description = "ویژه برادران" },
            new Maktab { Name = "مکتب حضرت قاسم علیه‌السلام", Code = "MAKTAB-QASEM", Description = "ویژه برادران" },
            new Maktab { Name = "مکتب حضرت رقیه علیها‌السلام", Code = "MAKTAB-RQIYEH", Description = "ویژه خواهران" },
            new Maktab { Name = "مکتب حضرت سکینه علیها‌السلام", Code = "MAKTAB-SAKINEH", Description = "ویژه خواهران" }
        };
        _db.Maktabs.AddRange(maktabs);
        await _db.SaveChangesAsync();

        var branches = new[]
        {
            new Branch { Name = "شعبه شهید بهشتی", Code = "BOYS-BEHESHTI", IsBoys = true, MaktabId = 1 },
            new Branch { Name = "شعبه شهید باهنر", Code = "BOYS-BAHONAR", IsBoys = true, MaktabId = 2 },
            new Branch { Name = "شعبه شهید صدر", Code = "BOYS-SADR", IsBoys = true, MaktabId = 2 },
            new Branch { Name = "شعبه بانو حدادیان", Code = "GIRLS-HADADIAN", IsBoys = false, MaktabId = 3 },
            new Branch { Name = "شعبه بانو طاهایی", Code = "GIRLS-TAHAEE", IsBoys = false, MaktabId = 4 },
            new Branch { Name = "شعبه بانو امین", Code = "GIRLS-AMIN", IsBoys = false, MaktabId = 4 }
        };
        _db.Branches.AddRange(branches);
        await _db.SaveChangesAsync();

        var rubric = "[\"عالی\",\"متوسط\",\"ضعیف\"]";
        var reportCriteria = new (string Title, string? Description, int Weight)[]
        {
            ("عنوان و سرلوحه گزارش", "عنوان شامل موضوع، تاریخ، نویسنده", 2),
            ("چکیده گزارش", "نکات مهم و نتیجه‌گیری کوتاه", 2),
            ("بدنه گزارش (تقسیم‌بندی)", "بخش‌بندی موضوعات", 3),
            ("توصیه‌ها و پیشنهادات", "راهکار برای ادامه کار", 2),
            ("انتخاب الگوی مناسب", "تقدّم/قیاسی/استقرایی", 2),
            ("سبک گزارش", "توصیفی/تحلیلی/انتقادی/تجویزی", 2),
            ("دقت محتوایی و نگارشی", "بدون غلط املایی", 2),
            ("ظاهر حرفه‌ای", "گزارش حرفه‌ای", 1),
            ("بهره‌وری", "استفاده از ابزارها", 1),
            ("ثبات ساختار", "همخوانی با گزارش‌های قبلی", 1),
            ("کاربردی بودن", "کمک به تصمیم‌گیری", 2),
            ("ذکر منابع اصیل", "قرآن و روایات معتبر", 3),
            ("ثبت چالش‌ها و راهکارها", "چالش‌ها و راهکارها", 2),
            ("ملاحظات تربیتی", "وضعیت یادگیرندگان", 2)
        };
        var planCriteria = new (string Title, string? Description, int Weight)[]
        {
            ("موضوع/عنوان دقیق درس", "عنوان مشخص", 2),
            ("عناوین فرعی", "با ترتیب مناسب", 2),
            ("هدف کلی درس", "در یک جمله", 2),
            ("اهداف جزئی درس", "بر اساس عناوین فرعی", 2),
            ("اهداف رفتاری", "با عملکرد، شرایط، معیار", 3),
            ("تعیین رفتار ورودی", "پیش‌نیازها", 2),
            ("ارزشیابی تشخیصی", "سؤال‌های پیش‌نیاز", 2),
            ("مرحله آمادگی", "آمادگی مربی و متربی", 2),
            ("مرحله معرفی", "معرفی و بیان اهداف", 1),
            ("مرحله ارائه درس", "محتوا، روش، زمان", 3),
            ("مرحله خلاصه", "جمع‌بندی", 1),
            ("مرحله ارزشیابی", "بر اساس اهداف رفتاری", 2),
            ("فعالیت‌های تکمیلی", "خارج از حلقه", 1),
            ("روش تدریس", "روش مشخص", 2),
            ("وسایل آموزشی", "وسایل مورد نیاز", 1),
            ("ذکر منابع اصیل", "قرآن و روایات", 2),
            ("تناسب با سطح مخاطب", "همخوانی با سطح متربی", 2)
        };

        foreach (var c in reportCriteria)
        {
            _db.EvaluationCriteria.Add(new EvaluationCriteria
            {
                Type = "REPORT",
                Title = c.Title,
                Description = c.Description,
                Weight = c.Weight,
                RubricLevels = rubric
            });
        }
        foreach (var c in planCriteria)
        {
            _db.EvaluationCriteria.Add(new EvaluationCriteria
            {
                Type = "LESSON_PLAN",
                Title = c.Title,
                Description = c.Description,
                Weight = c.Weight,
                RubricLevels = rubric
            });
        }
        await _db.SaveChangesAsync();

        _logger.LogInformation("✅ داده‌های اولیه Morabbi ایجاد شد (۴ مکتب، ۶ شعبه، ۳۱ معیار)");
    }

    /// <summary>
    /// مناسبت‌های تقویم (فاز ۱) — idempotent: فقط اگر جدول خالی باشد درج می‌شود.
    /// دینی (هجری قمری)، ملی (جلالی)، بین‌المللی (میلادی).
    /// ماه‌های هجری: ۱ محرم، ۲ صفر، ۳ ربیع‌الاول، ۴ ربیع‌الثانی، ۵ جمادی‌الاول، ۶ جمادی‌الثانی،
    /// ۷ رجب، ۸ شعبان، ۹ رمضان، ۱۰ شوال، ۱۱ ذی‌القعده، ۱۲ ذی‌الحجه.
    /// </summary>
    private async Task SeedCalendarOccasionsAsync()
    {
        // Idempotent per-title: در دیتابیس موجود فقط مناسبت‌های کم‌فصل اضافه می‌شوند.
        var existingTitles = await _db.CalendarOccasions.AsNoTracking().Select(o => o.Title).ToListAsync();
        var existing = new HashSet<string>(existingTitles, StringComparer.Ordinal);

        int sort = await _db.CalendarOccasions.AnyAsync()
            ? await _db.CalendarOccasions.MaxAsync(o => (int?)o.SortOrder) ?? 0
            : 0;
        int added = 0;

        // ---- مناسبت‌های دینی (هجری قمری) ----
        var religious = new (string Title, int Month, int Day, string? Description)[]
        {
            // محرم (۱)
            ("تاسوعا", 1, 9, "نهم محرم؛ تأسف بر مصیبت کربلا"),
            ("عاشورا — شهادت امام حسین (ع)", 1, 10, "دهم محرم؛ شهادت سیدالشهدا (ع) در کربلا"),
            ("شهادت علی‌اکبر بن حسین (ع)", 1, 10, "شهادت فرزند ارشد امام حسین (ع) در روز عاشورا"),
            ("اربعین حسینی", 1, 20, "چهلمین شهادت امام حسین (ع)؛ پیاده‌روی اربعین"),
            // صفر (۲)
            ("شهادت امام سجاد (ع)", 2, 25, "بیست و پنجم صفر؛ شهادت امام چهارم"),
            ("شهادت امام حسن مجتبی (ع)", 2, 28, "بیست و هشتم صفر؛ شهادت امام دوم"),
            ("شهادت پیامبر اکرم (ص)", 2, 28, "بیست و هشتم صفر؛ وفات نبی‌اکرم (ص)"),
            // ربیع‌الاول (۳)
            ("ولادت امام حسن مجتبی (ع)", 3, 10, "دهم ربیع‌الاول؛ ولادت امام دوم"),
            ("ولادت امام رضا (ع)", 3, 11, "یازدهم ربیع‌الاول؛ ولادت امام هشتم"),
            ("ولادت امام جواد (ع)", 3, 11, "یازدهم ربیع‌الاول؛ ولادت امام نهم"),
            ("ولادت پیامبر اکرم (ص)", 3, 17, "هفدهم ربیع‌الاول؛ روز مودیت (هفتهٔ جهانی اسلام)"),
            ("ولادت امام جعفر صادق (ع)", 3, 17, "هفدهم ربیع‌الاول؛ ولادت امام ششم"),
            ("شهادت امام جواد (ع)", 3, 25, "بیست و پنجم ربیع‌الاول؛ شهادت امام نهم"),
            // ربیع‌الثانی (۴)
            ("شهادت فاطمه معصومه (س)", 4, 10, "دهم ربیع‌الثانی؛ شهادت کریمهٔ اهل‌بیت"),
            ("شهادت امام موسی کاظم (ع)", 4, 25, "بیست و پنجم ربیع‌الثانی؛ شهادت امام هفتم"),
            // جمادی‌الاول (۵)
            ("عروسی حضرت فاطمه (س) و امیرالمؤمنین (ع)", 5, 2, "دوم جمادی‌الاول؛ ازدواج حضرت زهرا (س) و امام علی (ع)"),
            ("شهادت حضرت فاطمه زهرا (س)", 5, 3, "سوم جمادی‌الاول؛ شهادت حضرت زهرا (س)"),
            ("ولادت حضرت زینب (س)", 5, 5, "پنجم جمادی‌الاول؛ ولادت بانوی کربلا"),
            ("ولادت حضرت فاطمه زهرا (س)", 5, 20, "بیستم جمادی‌الاول؛ ولادت حضرت زهرا (س)"),
            // رجب (۷)
            ("ولادت امام باقر (ع)", 7, 1, "یکم رجب؛ ولادت امام پنجم"),
            ("ولادت امیرالمؤمنین علی (ع) — روز پدر", 7, 13, "سیزدهم رجب؛ ولادت حضرت علی (ع)"),
            ("ولادت امام علی‌نقی (ع)", 7, 15, "پانزدهم رجب؛ ولادت امام دهم"),
            ("شهادت حضرت زینب (س)", 7, 15, "پانزدهم رجب؛ شهادت بانوی کربلا"),
            // شعبان (۸)
            ("ولادت امام حسین (ع)", 8, 3, "سوم شعبان؛ ولادت امام سوم"),
            ("ولادت امام سجاد (ع)", 8, 4, "چهارم شعبان؛ ولادت امام چهارم"),
            ("شهادت امام باقر (ع)", 8, 7, "هفتم شعبان؛ شهادت امام پنجم"),
            ("ولادت علی‌اکبر (ع)", 8, 11, "یازدهم شعبان؛ ولادت فرزند ارشد امام حسین (ع)"),
            ("ولادت امام حسن عسکری (ع)", 8, 15, "پانزدهم شعبان؛ ولادت امام یازدهم"),
            ("نیمهٔ شعبان — ولادت امام مهدی (عج)", 8, 15, "پانزدهم شعبان؛ ولادت منجی عالم اسلام"),
            // رمضان (۹)
            ("شهادت امیرالمؤمنین علی (ع)", 9, 21, "بیست و یکم رمضان؛ شهادت حضرت علی (ع)"),
            ("شب قدر", 9, 23, "شب قدر — مشهور: ۱۹، ۲۱ و ۲۳ رمضان"),
            ("شهادت امام علی‌نقی (ع)", 9, 30, "سی‌ام رمضان؛ شهادت امام دهم"),
            // شوال (۱۰)
            ("عید فطر", 10, 1, "اول شوال؛ عید سعید فطر"),
            ("شهادت امام جعفر صادق (ع)", 10, 25, "بیست و پنجم شوال؛ شهادت امام ششم"),
            // ذی‌القعده (۱۱)
            ("ولادت فاطمه معصومه (س)", 11, 1, "اول ذی‌القعده؛ ولادت فاطمه معصومه (س)"),
            ("ولادت امام موسی کاظم (ع)", 11, 7, "هفتم ذی‌القعده؛ ولادت امام هفتم"),
            // ذی‌الحجه (۱۲)
            ("روز عرفه", 12, 9, "نهم ذی‌الحجه؛ روزهٔ عرفه"),
            ("عید قربان", 12, 10, "دهم ذی‌الحجه؛ عید سعید قربان"),
            ("عید غدیر خم", 12, 18, "هجدهم ذی‌الحجه؛ عید الله الاکبر"),
        };

        // ---- مناسبت‌های ملی (جلالی) ----
        // ماه‌های جلالی: ۱ فروردین، ۲ اردیبهشت، ۳ خرداد، ۴ تیر، ۵ مرداد، ۶ شهریور،
        // ۷ مهر، ۸ آبان، ۹ آذر، ۱۰ دی، ۱۱ بهمن، ۱۲ اسفند
        var national = new (string Title, int Month, int Day, string? Description)[]
        {
            ("نوروز باستانی", 1, 1, "اول فروردین؛ آغاز سال نو ایرانی"),
            ("روز ملی درخت‌کاری", 1, 15, "پانزدهم فروردین"),
            ("روز مادر", 1, 21, "بیست و یکم فروردین"),
            ("روز زبان فارسی", 8, 19, "نوزدهم آبان"),
            ("روز دانشجو", 9, 7, "هفتم آذر؛ سالگرد جنبش ۱۵ خرداد"),
            ("روز پیروزی انقلاب اسلامی", 9, 22, "بیست و دوم آذر (۱۳۵۷)"),
            ("روز معلم", 9, 12, "دوازدهم آذر؛ یادبود شهادت آیت‌الله بهشتی"),
            ("روز جمهوری اسلامی", 12, 12, "دوازدهم اسفند (۱۳۵۸)"),
            ("روز قانون اساسی", 12, 12, "دوازدهم اسفند (۱۳۵۸)"),
            
            // ---- مناسبت‌های دفاع مقدس (جنگ تحمیلی ۱۳۵۹-۱۳۶۷) ----
            // تاریخ‌های شمسی با الگوریتم jalaali-js و مقایسه با تاریخ میلادیِ مستند هر رویداد
            // به‌صورت محاسباتی تأیید شده‌اند. فقط رویدادهای کاملاً مستند آمده‌اند.
            ("آغاز جنگ تحمیلی عراق علیه ایران", 6, 31, "سی‌وشهریور ۱۳۵۹ (۲۲ سپتامبر ۱۹۸۰)؛ آغاز حمله نظامی عراق به ایران"),
            ("شهادت آیت‌الله بهشتی", 6, 28, "بیست‌وهشتم شهریور ۱۳۶۰ (۲۰ اکتبر ۱۹۸۱)؛ انفجار دفتر حزب جمهوری اسلامی"),
            ("آزادسازی خرمشهر — عملیات بیت‌المقدس", 2, 27, "بیست‌وهفتم بهمن ۱۳۶۰ (۲۷ ژانویه ۱۹۸۲)؛ روز بازگشت خرمشهر"),
            ("پایان جنگ تحمیلی — پذیرش قطعنامه ۵۹۸", 5, 29, "بیست‌ونهم مرداد ۱۳۶۷ (۲۰ اوت ۱۹۸۸)؛ سالگرد پایان جنگ"),
        };

        // ---- مناسبت‌های بین‌المللی (میلادی) ----
        var international = new (string Title, int Month, int Day, string? Description)[]
        {
            ("سال نو میلادی", 1, 1, "اول ژانویه"),
            ("روز جهانی سرطان", 2, 4, "روز جهانی مبارزه با سرطان (UICC)"),
            ("روز جهانی زن", 3, 8, "روز بین‌المللی زنان"),
            ("روز جهانی آب", 3, 22, "روز جهانی آب (UN)"),
            ("روز جهانی کتاب", 4, 23, "روز جهانی کتاب و حق کپی‌رایت (UNESCO)"),
            ("روز جهانی ورزش", 4, 6, "روز بین‌المللی ورزش برای توسعه و صلح"),
            ("روز جهانی سلامتی", 4, 7, "روز جهانی سلامتی (WHO)"),
            ("روز جهانی زمین", 4, 22, "روز زمین"),
            ("روز جهانی کارگر", 5, 1, "روز بین‌المللی کار"),
            ("روز جهانی محیط‌زیست", 6, 5, "روز جهانی محیط‌زیست (UN)"),
            ("روز جهانی یوگا", 6, 21, "روز جهانی یوگا (UN)"),
            ("روز جهانی جمعیت", 7, 11, "روز جهانی جمعیت (UN)"),
            ("روز جهانی سوادآموزی", 9, 8, "روز جهانی سوادآموزی (UNESCO)"),
            ("روز جهانی صلح", 9, 21, "روز جهانی صلح (UN)"),
            ("روز جهانی قلب", 9, 29, "روز جهانی قلب"),
            ("روز جهانی بهداشت روان", 10, 10, "روز جهانی بهداشت روان"),
            ("روز جهانی غذا", 10, 16, "روز جهانی غذا (FAO)"),
            ("روز ملل متحد", 10, 24, "روز تأسیس سازمان ملل"),
            ("روز جهانی علم", 11, 10, "روز جهانی علم برای صلح و توسعه"),
            ("روز جهانی کودک", 11, 20, "روز بین‌المللی کودک"),
            ("روز جهانی مبارزه با ایدز", 12, 1, "روز جهانی ایدز (UNAIDS)"),
            ("روز جهانی حقوق بشر", 12, 10, "روز جهانی حقوق بشر (UN)"),
        };

        foreach (var r in religious)
        {
            if (existing.Contains(r.Title)) continue;
            _db.CalendarOccasions.Add(new CalendarOccasion
            {
                Title = r.Title,
                Category = "religious",
                CalendarType = "hijri",
                Month = r.Month,
                Day = r.Day,
                Description = r.Description,
                SortOrder = sort++
            });
            added++;
        }

        foreach (var n in national)
        {
            if (existing.Contains(n.Title)) continue;
            _db.CalendarOccasions.Add(new CalendarOccasion
            {
                Title = n.Title,
                Category = "national",
                CalendarType = "jalali",
                Month = n.Month,
                Day = n.Day,
                Description = n.Description,
                SortOrder = sort++
            });
            added++;
        }

        foreach (var i in international)
        {
            if (existing.Contains(i.Title)) continue;
            _db.CalendarOccasions.Add(new CalendarOccasion
            {
                Title = i.Title,
                Category = "international",
                CalendarType = "gregorian",
                Month = i.Month,
                Day = i.Day,
                Description = i.Description,
                SortOrder = sort++
            });
            added++;
        }

        if (added == 0) return;
        await _db.SaveChangesAsync();
        _logger.LogInformation("📅 {Added} مناسبت جدید تقویم seed شد (مجموع: {Count})", added, await _db.CalendarOccasions.CountAsync());
    }

    /// <summary>
    /// رویدادهای نمونه برای فاز ۱ تقویم — idempotent (فقط اگر جدول خالی باشد).
    /// تاریخ‌ها به‌صورت نسبی نسبت به «امروز» ساخته می‌شوند تا Job یادآوری و
    /// فلو پیشنهاد/تأیید را بتوان در دمو درآزمود.
    /// </summary>
    private async Task SeedCalendarEventsAsync()
    {
        if (await _db.CalendarEvents.AnyAsync()) return;

        var branch = await _db.Branches.OrderBy(b => b.Id).FirstOrDefaultAsync();
        if (branch is null)
        {
            _logger.LogDebug("📅 Seed رویدادهای تقویم: هیچ شعبه‌ای وجود ندارد — رد شد");
            return;
        }

        var admin = await _db.Users.FirstOrDefaultAsync(u => u.Phone == "09120000001" || u.Phone == "oidc-09120000001");
        var branchManager = await _db.Users.FirstOrDefaultAsync(u => u.Role == "branch_manager" && (u.Phone == "09120000003" || u.Phone == "oidc-09120000003"));
        var coach = await _db.Users.FirstOrDefaultAsync(u => u.Role == "coach" && (u.Phone == "09120000005" || u.Phone == "oidc-09120000005"));
        var owner = branchManager ?? admin;
        if (owner is null)
        {
            _logger.LogDebug("📅 Seed رویدادهای تقویم: کاربر نمونه پیدا نشد — رد شد");
            return;
        }

        // مناسبت اربعین برای پیوستن به یک رویداد
        var arbaeen = await _db.CalendarOccasions
            .FirstOrDefaultAsync(o => o.Title.Contains("اربعین"));

        var today = DateTime.Today;

        _db.CalendarEvents.AddRange(
            new CalendarEvent
            {
                Title = "اردوی تربیتی «استقامت»",
                EventType = "trip",
                StartDate = today.AddDays(6).ToString("yyyy-MM-dd"),
                EndDate = today.AddDays(8).ToString("yyyy-MM-dd"),
                Location = "پایگاه آموزش‌وپرورش ناحیهٔ ۱۲",
                BranchId = branch.Id,
                OwnerId = owner.Id,
                Status = "active",
                TasksJson = "[\"تهیه پرچم و پوستر\",\"هماهنگی با مصلی\",\"ثبت‌نام متربیان\",\"تهیهٔ لیست خوابگاه‌ها\"]",
                Notes = "اردوی سه‌روزهٔ تابستان با تمرکز بر تربیت عملی"
            },
            new CalendarEvent
            {
                Title = "جلسهٔ تربیتی «روش چهار مرحله‌ای»",
                EventType = "session",
                StartDate = today.AddDays(2).ToString("yyyy-MM-dd"),
                Location = "مصلای شعبه",
                BranchId = branch.Id,
                OwnerId = (coach ?? owner).Id,
                Status = "proposed",
                Notes = "پیشنهاد مربی — در انتظار تأیید مسئول شعبه"
            },
            new CalendarEvent
            {
                Title = "جلسهٔ اربعین — مراسم و عزاداری",
                EventType = "session",
                StartDate = today.AddDays(4).ToString("yyyy-MM-dd"),
                Location = "مصلای شعبه",
                BranchId = branch.Id,
                OwnerId = owner.Id,
                Status = "active",
                OccasionId = arbaeen?.Id,
                Notes = "مراسم یادبود اربعین حسینی"
            },
            new CalendarEvent
            {
                Title = "آزمون میان‌ترم تربیت",
                EventType = "exam",
                StartDate = today.AddDays(10).ToString("yyyy-MM-dd"),
                BranchId = branch.Id,
                OwnerId = owner.Id,
                Status = "active",
                Notes = "ارزشیابی تشخیصی و تکوینی"
            },
            new CalendarEvent
            {
                Title = "کارگاه مربیگری برای یاران",
                EventType = "other",
                StartDate = today.AddDays(15).ToString("yyyy-MM-dd"),
                BranchId = branch.Id,
                OwnerId = owner.Id,
                Status = "active",
                Notes = "بهره‌گیری از روش‌های ارائهٔ درس"
            }
        );

        await _db.SaveChangesAsync();
        _logger.LogInformation("📆 {Count} رویداد نمونهٔ تقویم seed شد", await _db.CalendarEvents.CountAsync());
    }

    private async Task EnsureDemoUsersAsync()
    {
        var hash = PasswordHasher.Hash("password123");
        var defaultBranchId = await _db.Branches.OrderBy(b => b.Id).Select(b => (int?)b.Id).FirstOrDefaultAsync();
        var demos = new[]
        {
            new { Name = "مدیر سامانه", Phone = "09120000001", Role = "admin", BranchId = (int?)null, Gender = "male" },
            new { Name = "مسئول مرکزی", Phone = "09120000002", Role = "manager", BranchId = (int?)null, Gender = "male" },
            new { Name = "مسئول شعبه", Phone = "09120000003", Role = "branch_manager", BranchId = defaultBranchId, Gender = "male" },
            new { Name = "ارزیاب", Phone = "09120000004", Role = "evaluator", BranchId = (int?)null, Gender = "female" },
            new { Name = "مربی نمونه", Phone = "09120000005", Role = "coach", BranchId = defaultBranchId, Gender = "male" }
        };

        foreach (var demo in demos)
        {
            var user = await _db.Users.FirstOrDefaultAsync(u => u.Phone == demo.Phone);
            if (user is null)
            {
                _db.Users.Add(new MorabbiUser
                {
                    Name = demo.Name,
                    Phone = demo.Phone,
                    PasswordHash = hash,
                    Role = demo.Role,
                    BranchId = demo.BranchId,
                    Gender = demo.Gender,
                    ApprovalStatus = "approved",
                    Active = true
                });
                continue;
            }

            user.Name = demo.Name;
            user.PasswordHash = hash;
            user.Role = demo.Role;
            if (demo.BranchId.HasValue) user.BranchId = demo.BranchId;
            if (user.Gender is null) user.Gender = demo.Gender;
            user.ApprovalStatus = "approved";
            user.Active = true;
        }

        await _db.SaveChangesAsync();
        _logger.LogInformation("✅ حساب‌های دمو Morabbi فعال/به‌روزرسانی شد (۵ کاربر)");
    }

    private async Task SeedReferenceCatalogsAsync()
    {
        if (await _db.Methodologies.AnyAsync() && await _db.QuranVerses.AnyAsync() && await _db.Hadiths.AnyAsync()) return;

        if (!await _db.Methodologies.AnyAsync())
        {
            _db.Methodologies.AddRange(
                new Methodology { Name = "روش چهار مرحله‌ای", Desc = "ارائه، تفکر، مباحثه، ارائه به مربی", Steps = "۱. ارائه مطلب به افراد\n۲. تفکر و تأمل در مطلب\n۳. مباحثه و تبادل نظر\n۴. ارائه نتیجه به مربی" },
                new Methodology { Name = "روش سه گروهی", Desc = "استقامتی، نیمه‌سرعتی، سرعتی", Steps = "۱. گروه استقامتی: افراد در مرحله شروع\n۲. گروه نیمه‌سرعتی: افراد در حال پیشرفت\n۳. گروه سرعتی: افراد پیشرفته" },
                new Methodology { Name = "روش سخنرانی فعال", Desc = "ارائه ساختاریافته با مشارکت", Steps = "۱. مقدمه و ایجاد انگیزه\n۲. ارائه محتوای اصلی\n۳. پرسش و پاسخ\n۴. جمع‌بندی و تکلیف" },
                new Methodology { Name = "روش بحث گروهی", Desc = "گفتگوی ساختاریافته", Steps = "۱. تعریف موضوع\n۲. تقسیم گروه‌ها\n۳. بحث با نظارت مربی\n۴. جمع‌بندی" },
                new Methodology { Name = "روش ایفای نقش", Desc = "بازی نقش‌های تربیتی", Steps = "۱. تعریف سناریو\n۲. تخصیص نقش‌ها\n۳. اجرای نقش\n۴. تحلیل و بازخورد" },
                new Methodology { Name = "روش مطالعه موردی", Desc = "تحلیل داستان‌های واقعی", Steps = "۱. ارائه مورد\n۲. تحلیل گروهی\n۳. استخراج درس‌ها\n۴. تطبیق با زندگی" },
                new Methodology { Name = "روش پروژه محور", Desc = "انجام پروژه عملی", Steps = "۱. تعریف پروژه\n۲. برنامه‌ریزی\n۳. اجرا\n۴. ارائه نتایج" },
                new Methodology { Name = "روش قرآنی", Desc = "استخراج درس از آیات", Steps = "۱. تلاوت آیه\n۲. ترجمه\n۳. تفسیر مختصر\n۴. استخراج درس‌ها و کاربرد" });
            await _db.SaveChangesAsync();
        }

        if (!await _db.QuranVerses.AnyAsync())
        {
            if (await SeedQuranFromResourceAsync())
            {
                _logger.LogInformation("📕 {Count} آیهٔ قرآن از ریسورس تعبیه‌شده seed شد", await _db.QuranVerses.CountAsync());
            }
            else
            {
                _db.QuranVerses.AddRange(
                new QuranVerse { Surah = "بقره", VerseNo = 153, TextAr = "يَا أَيُّهَا الَّذِينَ آمَنُوا اسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ ۚ إِنَّ اللَّهَ مَعَ الصَّابِرِينَ", Topic = "صبر و استقامت" },
                new QuranVerse { Surah = "عصر", VerseNo = 1, TextAr = "وَالْعَصْرِ ۝ إِنَّ الْإِنسَانَ لَفِي خُسْرٍ", Topic = "زمان و سرمایه" },
                new QuranVerse { Surah = "فاتحه", VerseNo = 5, TextAr = "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ", Topic = "عبادت و استعانت" },
                new QuranVerse { Surah = "مزمل", VerseNo = 5, TextAr = "إِنَّ رَبَّكَ يَعْلَمُ أَنَّكَ تَقُومُ أَدْنَى مِن ثُلُثَيِ اللَّيْلِ", Topic = "قیام شب و تهجد" },
                new QuranVerse { Surah = "تغابن", VerseNo = 14, TextAr = "يَا أَيُّهَا الَّذِينَ آمَنُوا إِنَّ مِنْ أَزْوَاجِكُمْ وَأَوْلَادِكُمْ عَدُوًّا لَّكُمْ فَاحْذَرُوهُمْ", Topic = "دوستی‌های خطرناک" },
                new QuranVerse { Surah = "حجرات", VerseNo = 13, TextAr = "يَا أَيُّهَا النَّاسُ إِنَّا خَلَقْنَاكُم مِّن ذَكَرٍ وَأُنثَى", Topic = "برادری اسلامی" },
                new QuranVerse { Surah = "فرقان", VerseNo = 74, TextAr = "وَالَّذِينَ يَقُولُونَ رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ", Topic = "فرزند صالح" },
                new QuranVerse { Surah = "لقمان", VerseNo = 13, TextAr = "يَا بُنَيَّ لَا تُشْرِكْ بِاللَّهِ إِنَّ الشِّرْكَ لَظُلْمٌ عَظِيمٌ", Topic = "توحید و شرک" },
                new QuranVerse { Surah = "لقمان", VerseNo = 17, TextAr = "يَا بُنَيَّ أَقِمِ الصَّلَاةَ وَأْمُرْ بِالْمَعْرُوفِ وَانْهَ عَنِ الْمُنكَرِ", Topic = "امر به معروف" },
                new QuranVerse { Surah = "انفال", VerseNo = 24, TextAr = "يَا أَيُّهَا الَّذِينَ آمَنُوا اسْتَجِيبُوا لِلَّهِ وَلِلرَّسُولِ إِذَا دَعَاكُمْ", Topic = "استجابت دعوت خدا" },
                new QuranVerse { Surah = "صف", VerseNo = 2, TextAr = "يَا أَيُّهَا الَّذِينَ آمَنُوا لِمَ تَقُولُونَ مَا لَا تَفْعَلُونَ", Topic = "عمل به قول" },
                new QuranVerse { Surah = "بقره", VerseNo = 201, TextAr = "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً", Topic = "دعای جامع" },
                new QuranVerse { Surah = "آل عمران", VerseNo = 200, TextAr = "يَا أَيُّهَا الَّذِينَ آمَنُوا اصْبِرُوا وَصَابِرُوا وَرَابِطُوا", Topic = "صبر و مرابطه" },
                new QuranVerse { Surah = "نور", VerseNo = 31, TextAr = "وَقُل لِّلْمُؤْمِنَاتِ يَغْضُضْنَ مِنْ أَبْصَارِهِنَّ", Topic = "حجاب و عفاف" },
                new QuranVerse { Surah = "اسراء", VerseNo = 23, TextAr = "وَقَضَىٰ رَبُّكَ أَلَّا تَعْبُدُوا إِلَّا إِيَّاهُ وَبِالْوَالِدَيْنِ إِحْسَانًا", Topic = "نیکی به والدین" },
                new QuranVerse { Surah = "مائده", VerseNo = 2, TextAr = "وَتَعَاوَنُوا عَلَى الْبِرِّ وَالتَّقْوَىٰ ۖ وَلَا تَعَاوَنُوا عَلَى الْإِثْمِ وَالْعُدْوَانِ", Topic = "همکاری در نیکی" },
                new QuranVerse { Surah = "بقره", VerseNo = 195, TextAr = "وَأَحْسِنُوا ۛ إِنَّ اللَّهَ يُحِبُّ الْمُحْسِنِينَ", Topic = "احسان و نیکوکاری" },
                new QuranVerse { Surah = "نساء", VerseNo = 36, TextAr = "وَاعْبُدُوا اللَّهَ وَلَا تُشْرِكُوا بِهِ شَيْئًا ۖ وَبِالْوَالِدَيْنِ إِحْسَانًا", Topic = "عبادت و نیکی" },
                new QuranVerse { Surah = "نساء", VerseNo = 59, TextAr = "يَا أَيُّهَا الَّذِينَ آمَنُوا أَطِيعُوا اللَّهَ وَأَطِيعُوا الرَّسُولَ وَأُولِي الْأَمْرِ مِنكُمْ", Topic = "اطاعت از ولی امر" },
                new QuranVerse { Surah = "احزاب", VerseNo = 21, TextAr = "لَّقَدْ كَانَ لَكُمْ فِي رَسُولِ اللَّهِ أُسْوَةٌ حَسَنَةٌ", Topic = "الگوبرداری از پیامبر" },
                new QuranVerse { Surah = "توبه", VerseNo = 71, TextAr = "وَالْمُؤْمِنُونَ وَالْمُؤْمِنَاتُ بَعْضُهُمْ أَوْلِيَاءُ بَعْضٍ ۚ يَأْمُرُونَ بِالْمَعْرُوفِ", Topic = "ولایت مؤمنان" },
                new QuranVerse { Surah = "حجرات", VerseNo = 12, TextAr = "يَا أَيُّهَا الَّذِينَ آمَنُوا اجْتَنِبُوا كَثِيرًا مِّنَ الظَّنِّ", Topic = "پرهیز از بدگمانی" },
                new QuranVerse { Surah = "فرقان", VerseNo = 63, TextAr = "وَعِبَادُ الرَّحْمَٰنِ الَّذِينَ يَمْشُونَ عَلَى الْأَرْضِ هَوْنًا", Topic = "تواضع و متانت" },
                new QuranVerse { Surah = "ملک", VerseNo = 2, TextAr = "الَّذِي خَلَقَ الْمَوْتَ وَالْحَيَاةَ لِيَبْلُوَكُمْ أَيُّكُمْ أَحْسَنُ عَمَلًا", Topic = "آزمایش الهی" },
                new QuranVerse { Surah = "زمر", VerseNo = 9, TextAr = "أَمَّنْ هُوَ قَانِتٌ آنَاءَ اللَّيْلِ سَاجِدًا وَقَائِمًا", Topic = "عبادت شب" },
                new QuranVerse { Surah = "شوری", VerseNo = 13, TextAr = "شَرَعَ لَكُم مِّنَ الدِّينِ مَا وَصَّىٰ بِهِ نُوحًا", Topic = "وحدت دین الهی" },
                new QuranVerse { Surah = "حدید", VerseNo = 3, TextAr = "هُوَ الْأَوَّلُ وَالْآخِرُ وَالظَّاهِرُ وَالْبَاطِنُ ۖ وَهُوَ بِكُلِّ شَيْءٍ عَلِيمٌ", Topic = "صفات الهی" },
                new QuranVerse { Surah = "تغابن", VerseNo = 15, TextAr = "إِنَّمَا أَمْوَالُكُمْ وَأَوْلَادُكُمْ فِتْنَةٌ ۚ وَاللَّهُ عِندَهُ أَجْرٌ عَظِيمٌ", Topic = "آزمایش مال و فرزند" },
                new QuranVerse { Surah = "بقره", VerseNo = 286, TextAr = "لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا", Topic = "تکلیف به اندازه توان" },
                new QuranVerse { Surah = "رعد", VerseNo = 28, TextAr = "الَّذِينَ آمَنُوا وَتَطْمَئِنُّ قُلُوبُهُم بِذِكْرِ اللَّهِ", Topic = "آرامش با ذکر خدا" });
                await _db.SaveChangesAsync();
            }
        }

        if (!await _db.Hadiths.AnyAsync())
        {
            _db.Hadiths.AddRange(
                new Hadith { Source = "نهج‌البلاغه", Narrator = "امام علی علیه‌السلام", TextAr = "لا خیر فی قرنٍ لیس فیه نصیحةٌ", Topic = "خیرخواهی و نصیحت" },
                new Hadith { Source = "کافی", Narrator = "امام صادق علیه‌السلام", TextAr = "کونوا دعاةً للناس بغیر ألسنتکم", Topic = "دعوت عملی" },
                new Hadith { Source = "نهج‌البلاغه", Narrator = "امام علی علیه‌السلام", TextAr = "من عذل أخاه خفیاً فقد نصحه ومن عذله علانیةً فقد فضحه", Topic = "نصیحت پنهانی" },
                new Hadith { Source = "بحارالانوار", Narrator = "پیامبر اکرم صلی‌الله علیه وآله", TextAr = "المؤمن أخو المؤمن لا یظلمه ولا یخذله", Topic = "برادری مؤمن" },
                new Hadith { Source = "کافی", Narrator = "امام صادق علیه‌السلام", TextAr = "من اصطنع الی یتیمٍ اثمر الله عمله بالجنة", Topic = "نیکی به یتیم" },
                new Hadith { Source = "نهج‌البلاغه", Narrator = "امام علی علیه‌السلام", TextAr = "الصبر صبران: صبر علی ما تکرہ و صبر عمّا تحب", Topic = "صبر در دو حال" },
                new Hadith { Source = "خصال", Narrator = "پیامبر اکرم صلی‌الله علیه وآله", TextAr = "الجنة تحت أقدام الأمهات", Topic = "احترام مادر" },
                new Hadith { Source = "کافی", Narrator = "امام صادق علیه‌السلام", TextAr = "لا تکذبوا وإن کنتم فی شدةٍ", Topic = "راستگویی" },
                new Hadith { Source = "نهج‌البلاغه", Narrator = "امام علی علیه‌السلام", TextAr = "قیمت کل امرئٍ ما یحسنه", Topic = "ارزش انسان به دانش" },
                new Hadith { Source = "بحارالانوار", Narrator = "امام رضا علیه‌السلام", TextAr = "لا یستکمل المؤمن إیمانه حتی تکون فیه خصالٌ", Topic = "صفات مؤمن کامل" },
                new Hadith { Source = "نهج‌البلاغه", Narrator = "امام علی علیه‌السلام", TextAr = "من أصلح ما بینه و بین الله أصلح الله ما بینه و بین الناس", Topic = "اصلاح رابطه با خدا" },
                new Hadith { Source = "کافی", Narrator = "امام صادق علیه‌السلام", TextAr = "إذا أحب الله عبداً نظر إلیه، فإذا نظر إلیه ألقی فی قلبه حبَّ ثلاثٍ: حبَّ الصلاة وحبَّ الصدقة وحبَّ الصیام", Topic = "نشانه‌های محبت خدا" },
                new Hadith { Source = "بحارالانوار", Narrator = "پیامبر اکرم صلی‌الله علیه وآله", TextAr = "أحب الأعمال إلی الله أدومها وإن قلَّ", Topic = "استمرار در عمل خیر" },
                new Hadith { Source = "نهج‌البلاغه", Narrator = "امام علی علیه‌السلام", TextAr = "الناس أعداء ما جهلوا", Topic = "دشمنی با ناشناخته" },
                new Hadith { Source = "کافی", Narrator = "امام صادق علیه‌السلام", TextAr = "من سرَّه أن تکون تجارته رابحة فلیتق الله", Topic = "تقوا و تجارت" },
                new Hadith { Source = "وسائل الشیعة", Narrator = "امام صادق علیه‌السلام", TextAr = "صلة الرحم تزکی الأعمال و تنمی الأموال و تدفع البلوى", Topic = "صله رحم" },
                new Hadith { Source = "نهج‌البلاغه", Narrator = "امام علی علیه‌السلام", TextAr = "من ذکر الله أحبَّه الله", Topic = "ذکر خدا و محبت" },
                new Hadith { Source = "بحارالانوار", Narrator = "پیامبر اکرم صلی‌الله علیه وآله", TextAr = "المسلم من سلم المسلمون من لسانه ویده", Topic = "تعریف مسلمان" },
                new Hadith { Source = "کافی", Narrator = "امام باقر علیه‌السلام", TextAr = "تمام الاخلاص أن تکون سریرته کعلانیته", Topic = "اخلاص" },
                new Hadith { Source = "نهج‌البلاغه", Narrator = "امام علی علیه‌السلام", TextAr = "إنّ هذه القلوب تمَلّ کما تَمَلّ الأبدان فابتغوا لها طرائف الحکم", Topic = "تنوع در یادگیری" });
            await _db.SaveChangesAsync();
        }

        _logger.LogInformation("📚 کاتالوگ‌های مرجعی (روش‌ها، آیات، احادیث) seed شد");
    }

    private async Task<bool> SeedQuranFromResourceAsync()
    {
        var asm = typeof(SampleDataSeeder).Assembly;
        var resourceName = "EducationalPlatform.Morabbi.Infrastructure.Resources.quran-verses.json";
        using var stream = asm.GetManifestResourceStream(resourceName);
        if (stream == null)
        {
            _logger.LogWarning("ریسورس قرآن ({ResourceName}) یافت نشد؛ آیات نمونه جایگزین می‌شوند", resourceName);
            return false;
        }

        using var reader = new StreamReader(stream);
        var json = await reader.ReadToEndAsync();
        var verses = System.Text.Json.JsonSerializer.Deserialize<List<QuranVerse>>(json,
            new System.Text.Json.JsonSerializerOptions { PropertyNameCaseInsensitive = true });
        if (verses == null || verses.Count == 0) return false;

        _db.QuranVerses.AddRange(verses);
        await _db.SaveChangesAsync();
        return true;
    }

    private async Task SeedHadithChunksAsync()
    {
        if (await _db.Hadiths.AnyAsync() && !await _db.HadithChunks.AnyAsync())
        {
            var longRecords = await _db.Hadiths.AsNoTracking()
                .Where(h => h.TextAr.Length > 500)
                .Select(h => new { h.Id, h.TextAr })
                .ToListAsync();
            int total = 0;
            foreach (var rec in longRecords)
            {
                var chunks = ChunkText(rec.TextAr);
                for (int i = 0; i < chunks.Count; i++)
                {
                    _db.HadithChunks.Add(new HadithChunk
                    {
                        HadithId = rec.Id,
                        ChunkIndex = i,
                        Reference = string.IsNullOrEmpty(chunks[i].Ref) ? null : chunks[i].Ref,
                        TextAr = chunks[i].Body
                    });
                    total++;
                }
            }
            if (total > 0) await _db.SaveChangesAsync();
            _logger.LogInformation("🧩 {Count} chunk برای جستجوی عمیق احادیث ساخته شد", total);
        }
    }

    private static readonly System.Text.RegularExpressions.Regex _chunkMarkerRe = new(
        @"(?:ح\s*)?[\u0660-\u0669\d]{1,7}\s*(?:/\s*[\u0660-\u0669\d]{1,4})?\s*[.):．]",
        System.Text.RegularExpressions.RegexOptions.Compiled);

    private const int ChunkMin = 200;
    private const int ChunkMax = 6000;

    private static List<(string Ref, string Body)> ChunkText(string text)
    {
        var raw = _chunkMarkerRe.Split(text);
        var refs = _chunkMarkerRe.Matches(text).Select(m => m.Value.Trim()).ToList();
        var chunks = new List<(string Ref, string Body)>();
        for (int i = 0; i < raw.Length; i++)
        {
            var body = raw[i].Trim();
            if (body.Length < ChunkMin)
            {
                if (chunks.Count > 0)
                {
                    var (pr, pb) = chunks[^1];
                    chunks[^1] = (pr, pb + " " + body);
                }
                continue;
            }
            var refNo = i - 1 >= 0 && i - 1 < refs.Count ? refs[i - 1] : null;
            if (body.Length <= ChunkMax)
            {
                chunks.Add((refNo ?? "", body));
            }
            else
            {
                var parts = SplitLong(body);
                int partIdx = 0;
                foreach (var p in parts)
                {
                    if (p.Trim().Length < ChunkMin) continue;
                    var label = refNo ?? "";
                    if (parts.Count > 1) label += $" (جزء {partIdx + 1})";
                    chunks.Add((label, p.Trim()));
                    partIdx++;
                }
            }
        }
        return chunks;
    }

    private static List<string> SplitLong(string s)
    {
        var parts = new List<string>();
        var sentences = System.Text.RegularExpressions.Regex.Split(s, @"(?<=[.؟!؟۔])\s+");
        var sb = new System.Text.StringBuilder();
        foreach (var sen in sentences)
        {
            if (sb.Length + sen.Length > ChunkMax && sb.Length > 0)
            {
                parts.Add(sb.ToString());
                sb.Clear();
            }
            sb.Append(sen).Append(' ');
        }
        if (sb.Length > 0) parts.Add(sb.ToString());
        return parts;
    }
}
