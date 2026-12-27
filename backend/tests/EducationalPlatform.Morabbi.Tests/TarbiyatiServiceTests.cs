using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using EducationalPlatform.Morabbi.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Moq;

namespace EducationalPlatform.Morabbi.Tests;

public class TarbiyatiServiceTests : IDisposable
{
    private readonly AppDbContext _db;
    private readonly TarbiyatiService _service;

    public TarbiyatiServiceTests()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        _db = new AppDbContext(options);
        var notificationMock = new Mock<INotificationService>();
        _service = new TarbiyatiService(_db, notificationMock.Object);
    }

    public void Dispose()
    {
        _db.Database.EnsureDeleted();
        _db.Dispose();
    }

    private async Task<MorabbiUser> SeedUserAsync(int totalPoints = 0)
    {
        var user = new MorabbiUser { Name = "Test Coach", Phone = "09120000001", Role = "coach", TotalPoints = totalPoints };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        return await _db.Users.FirstAsync(u => u.Phone == "09120000001");
    }

    private Branch SeedBranch(string name)
    {
        var branch = new Branch { Name = name };
        _db.Branches.Add(branch);
        _db.SaveChanges();
        return branch;
    }

    // ===== Points =====

    [Fact]
    public async Task CreateSessionAsync_Awards3Points()
    {
        var user = await SeedUserAsync();
        await _service.CreateSessionAsync(user.Id, new CreateSessionRequest("جلسه هفتگی", null, null, null, null, null, null, null));

        var fresh = await _db.Users.FirstAsync(u => u.Id == user.Id);
        Assert.Equal(3, fresh.TotalPoints);
        var tx = await _db.PointTransactions.SingleAsync();
        Assert.Equal(3, tx.Amount);
        Assert.Equal("SESSION_SAVED", tx.Reason);
        Assert.Equal("session", tx.SourceType);
    }

    [Fact]
    public async Task ToggleTaskAsync_Done_Awards1Point_Undo_DoesNotAward()
    {
        var user = await SeedUserAsync();
        var task = await _service.CreateTaskAsync(user.Id, new CreateTaskRequest("کار هفته", "MED", null));
        Assert.Equal(0, (await _db.Users.FirstAsync(u => u.Id == user.Id)).TotalPoints);

        await _service.ToggleTaskAsync(task.Id, true);
        Assert.Equal(1, (await _db.Users.FirstAsync(u => u.Id == user.Id)).TotalPoints);

        await _service.ToggleTaskAsync(task.Id, false);
        Assert.Equal(1, (await _db.Users.FirstAsync(u => u.Id == user.Id)).TotalPoints);
        Assert.Single(await _db.PointTransactions.ToListAsync());
    }

    [Fact]
    public async Task UpsertTrackerAsync_NewItems_AwardOnePointPerNewFlag()
    {
        var user = await SeedUserAsync();
        var date1 = "2026-02-01";
        var date2 = "2026-02-02";
        var first = new UpsertTrackerRequest(date1, SalatFajr: true, SalatZuhr: true, SalatAsr: false,
            SalatMaghrib: false, SalatIsha: false, DhikrMorning: true, DhikrEvening: false,
            Quran: false, Fasting: false, Study: false);
        await _service.UpsertTrackerAsync(user.Id, date1, first);
        Assert.Equal(3, (await _db.Users.FirstAsync(u => u.Id == user.Id)).TotalPoints);

        // Second upsert on a different date with 1 new item (only SalatAsr)
        var second = new UpsertTrackerRequest(date2, SalatFajr: true, SalatZuhr: true, SalatAsr: true,
            SalatMaghrib: false, SalatIsha: false, DhikrMorning: false, DhikrEvening: false,
            Quran: false, Fasting: false, Study: false);
        await _service.UpsertTrackerAsync(user.Id, date2, second);
        // 3 (first) + 3 (second: Fajr, Zuhr, Asr) = 6
        Assert.Equal(6, (await _db.Users.FirstAsync(u => u.Id == user.Id)).TotalPoints);

        var trackers = await _db.DailyTrackers.ToListAsync();
        Assert.Equal(2, trackers.Count);
    }

    [Fact]
    public async Task CreateSessionAsync_UnknownInstructor_Throws()
    {
        await Assert.ThrowsAnyAsync<Exception>(
            () => _service.CreateSessionAsync(999, new CreateSessionRequest("جلسه", null, null, null, null, null, null, null)));
    }

    // ===== Person CRUD =====

    [Fact]
    public async Task Person_Create_Update_Delete_Works()
    {
        var branch = SeedBranch("شعبه تست");
        var scope = PeopleScope.From(BranchScope.Of(branch.Id));
        var created = await _service.CreatePersonAsync(
            new CreatePersonRequest("علی احمدی", "A-1", 12, "09120000000", "ششم", "حلقه الف", null, null), scope);
        Assert.Equal("علی احمدی", created.Name);
        Assert.Equal(branch.Id, created.BranchId);

        var updated = await _service.UpdatePersonAsync(created.Id,
            new UpdatePersonRequest(null, null, 13, null, null, null, null, "یادداشت"), scope);
        Assert.Equal(13, updated.Age);
        Assert.Equal("یادداشت", updated.Note);
        Assert.Equal("علی احمدی", updated.Name);

        await _service.DeletePersonAsync(created.Id, scope);
        Assert.Empty(await _db.People.ToListAsync());
    }

    [Fact]
    public async Task Person_UpdateNotFound_ThrowsKeyNotFound()
    {
        await Assert.ThrowsAsync<KeyNotFoundException>(() => _service.UpdatePersonAsync(999,
            new UpdatePersonRequest("x", null, null, null, null, null, null, null), PeopleScope.From(BranchScope.Global)));
    }

    [Fact]
    public async Task Person_CreateWithNullGroup_DoesNotThrow_AndNormalizesToEmpty()
    {
        // بازخورد #37/#34: ثبت سریعِ فقط-نام (بدون «گروه») نباید خطا بدهد.
        // در سطح سرویس، Group=null به '' نرمال می‌شود و ثبت موفق است.
        var branch = SeedBranch("شعبه تست");
        var scope = PeopleScope.From(BranchScope.Of(branch.Id));
        var created = await _service.CreatePersonAsync(
            new CreatePersonRequest("فاطمه رضایی", null, null, null, null, null, null, null), scope);
        Assert.Equal("فاطمه رضایی", created.Name);
        Assert.Equal(string.Empty, created.Group);
        Assert.Equal(branch.Id, created.BranchId);
    }

    [Fact]
    public async Task Person_GetPeopleAsync_OrdersByName()
    {
        var scope = PeopleScope.From(BranchScope.Global);
        await _service.CreatePersonAsync(new CreatePersonRequest("ب", null, null, null, null, "", null, null), scope);
        await _service.CreatePersonAsync(new CreatePersonRequest("الف", null, null, null, null, "", null, null), scope);
        var names = (await _service.GetPeopleAsync(scope)).Select(p => p.Name).ToList();
        Assert.Equal("الف", names[0]);
    }

    // ===== Person/Attendance scoping (P4: #41) =====

    [Fact]
    public async Task People_ScopedToBranchs()
    {
        var b1 = SeedBranch("شعبه یک");
        var b2 = SeedBranch("شعبه دو");
        var global = PeopleScope.From(BranchScope.Global);
        await _service.CreatePersonAsync(new CreatePersonRequest("متربی یک", null, null, null, null, "", null, null, b1.Id), global);
        await _service.CreatePersonAsync(new CreatePersonRequest("متربی دو", null, null, null, null, "", null, null, b2.Id), global);
        await _service.CreatePersonAsync(new CreatePersonRequest("بدون شعبه", null, null, null, null, "", null, null), global);

        // کادر یک شعبه فقط همان شعبه را می‌بیند.
        var s1 = (await _service.GetPeopleAsync(PeopleScope.From(BranchScope.Of(b1.Id)))).Select(p => p.Name).ToList();
        Assert.Equal(new[] { "متربی یک" }, s1);

        // مدیر شعبهٔ چندشعبه هر دو شعبه را می‌بیند (اما «بدون تخصیص» را نه).
        var sBoth = await _service.GetPeopleAsync(PeopleScope.From(BranchScope.Of(b1.Id, b2.Id)));
        Assert.Equal(2, sBoth.Count);

        // بی‌شعبه = هیچ.
        Assert.Empty(await _service.GetPeopleAsync(PeopleScope.None));

        // کادر مرکزی: همه + فیلتر (0 = «بدون تخصیص»).
        Assert.Equal(3, (await _service.GetPeopleAsync(global)).Count);
        Assert.Equal("بدون شعبه", (await _service.GetPeopleAsync(PeopleScope.From(BranchScope.Global, 0))).Single().Name);
        Assert.Equal("متربی دو", (await _service.GetPeopleAsync(PeopleScope.From(BranchScope.Global, b2.Id))).Single().Name);
    }

    [Fact]
    public async Task People_BranchStaff_CannotTouchOtherBranchPerson()
    {
        var b1 = SeedBranch("شعبه یک");
        var b2 = SeedBranch("شعبه دو");
        var other = await _service.CreatePersonAsync(
            new CreatePersonRequest("متربی دیگر", null, null, null, null, "", null, null, b2.Id),
            PeopleScope.From(BranchScope.Global));

        var s1 = PeopleScope.From(BranchScope.Of(b1.Id));
        await Assert.ThrowsAsync<KeyNotFoundException>(() => _service.UpdatePersonAsync(other.Id,
            new UpdatePersonRequest("دزدیده شد", null, null, null, null, null, null, null), s1));
        await Assert.ThrowsAsync<KeyNotFoundException>(() => _service.DeletePersonAsync(other.Id, s1));
        // فرد دست‌نخورده مانده.
        var intact = await _db.People.AsNoTracking().FirstAsync(p => p.Id == other.Id);
        Assert.Equal("متربی دیگر", intact.Name);
    }

    [Fact]
    public async Task People_Create_WithoutBranch_ThrowsForBranchStaff()
    {
        await Assert.ThrowsAsync<InvalidOperationException>(
            () => _service.CreatePersonAsync(
                new CreatePersonRequest("متربی", null, null, null, null, "", null, null), PeopleScope.None));
    }

    [Fact]
    public async Task People_BranchStaff_Create_GoesToOwnBranch()
    {
        var b1 = SeedBranch("شعبه یک");
        var scope = PeopleScope.From(BranchScope.Of(b1.Id));
        var p = await _service.CreatePersonAsync(
            new CreatePersonRequest("متربی", null, null, null, null, "", null, null), scope);
        Assert.Equal(b1.Id, p.BranchId);
    }

    // ===== Attendance =====

    [Fact]
    public async Task SetAttendanceAsync_SameDate_UpsertsStatusAndNote()
    {
        var branch = SeedBranch("شعبه تست");
        var scope = PeopleScope.From(BranchScope.Of(branch.Id));
        var person = await _service.CreatePersonAsync(
            new CreatePersonRequest("فرد", null, null, null, null, "", null, null), scope);
        var date = "2026-02-01";
        await _service.SetAttendanceAsync(person.Id, date, "حاضر", null, scope);
        await _service.SetAttendanceAsync(person.Id, date, "غایب", "موجه: بیماری", scope);

        var rows = await _db.Attendances.ToListAsync();
        Assert.Single(rows);
        Assert.Equal("غایب", rows[0].Status);
        Assert.Equal("موجه: بیماری", rows[0].Note);

        var list = await _service.GetAttendanceAsync(date, scope);
        Assert.Single(list);
        Assert.Equal("غایب", list[0].Status);
        Assert.Equal("موجه: بیماری", list[0].Note);
    }

    [Fact]
    public async Task SetAttendanceAsync_OtherBranchPerson_ThrowsKeyNotFound()
    {
        var b1 = SeedBranch("شعبه یک");
        var b2 = SeedBranch("شعبه دو");
        var other = await _service.CreatePersonAsync(
            new CreatePersonRequest("متربی دیگر", null, null, null, null, "", null, null, b2.Id),
            PeopleScope.From(BranchScope.Global));
        await Assert.ThrowsAsync<KeyNotFoundException>(() =>
            _service.SetAttendanceAsync(other.Id, "2026-02-01", "حاضر", null, PeopleScope.From(BranchScope.Of(b1.Id))));
    }

    [Fact]
    public async Task Attendance_ScopedToBranchs()
    {
        var b1 = SeedBranch("شعبه یک");
        var b2 = SeedBranch("شعبه دو");
        var global = PeopleScope.From(BranchScope.Global);
        var p1 = await _service.CreatePersonAsync(
            new CreatePersonRequest("متربی یک", null, null, null, null, "", null, null, b1.Id), global);
        var p2 = await _service.CreatePersonAsync(
            new CreatePersonRequest("متربی دو", null, null, null, null, "", null, null, b2.Id), global);
        await _service.SetAttendanceAsync(p1.Id, "2026-02-01", "حاضر", null, global);
        await _service.SetAttendanceAsync(p2.Id, "2026-02-01", "حاضر", null, global);

        var s1 = await _service.GetAttendanceAsync("2026-02-01", PeopleScope.From(BranchScope.Of(b1.Id)));
        Assert.Single(s1);
        Assert.Equal(p1.Id, s1[0].PersonId);

        // تاریخچه هم دامنه‌بندی می‌شود.
        var hist = await _service.GetAttendanceHistoryAsync(null, 7, PeopleScope.From(BranchScope.Of(b1.Id)));
        Assert.Single(hist);
        Assert.Equal(p1.Id, hist[0].PersonId);
    }

    // ===== Catalogs =====

    [Fact]
    public async Task Methodology_Create_Update_Delete_Works()
    {
        var created = await _service.CreateMethodologyAsync(new CreateMethodologyRequest("استقلال", "توضیح", "مراحل"));
        var updated = await _service.UpdateMethodologyAsync(created.Id, new UpdateMethodologyRequest("استقلال جدید", null, null));
        Assert.Equal("استقلال جدید", updated.Name);
        Assert.Equal("توضیح", updated.Desc);

        var all = await _service.GetMethodologiesAsync();
        Assert.Single(all);

        await _service.DeleteMethodologyAsync(created.Id);
        Assert.Empty(await _db.Methodologies.ToListAsync());
    }

    [Fact]
    public async Task Methodology_UpdateNotFound_ThrowsKeyNotFound()
    {
        await Assert.ThrowsAsync<KeyNotFoundException>(() => _service.UpdateMethodologyAsync(999, new UpdateMethodologyRequest("x", null, null)));
    }

    [Fact]
    public async Task QuranVerse_OurderedBySurahAndVerseNo()
    {
        await _service.CreateQuranVerseAsync(new CreateQuranVerseRequest("نوح", 5, "آیه ۵", null, null));
        await _service.CreateQuranVerseAsync(new CreateQuranVerseRequest("نوح", 1, "آیه ۱", null, null));
        await _service.CreateQuranVerseAsync(new CreateQuranVerseRequest("حشر", 1, "آیه ۱", null, null));
        var verses = await _service.GetQuranVersesAsync();
        Assert.Equal(new[] { "حشر", "نوح", "نوح" }, verses.Select(v => v.Surah).ToArray());
    }
}
