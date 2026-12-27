using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using EducationalPlatform.Morabbi.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.Tests;

/// <summary>
/// بازخورد کاربران: ثبت، تریاژ، رأی‌گیری، حلقۀ بستن (اعلان) و گزارش آماری.
/// </summary>
public class FeedbackTests : IDisposable
{
    private readonly AppDbContext _db;
    private readonly FakeNotifications _notifications;
    private readonly FeedbackService _feedback;

    public FeedbackTests()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        _db = new AppDbContext(options);
        _notifications = new FakeNotifications(_db);
        _feedback = new FeedbackService(_db, _notifications, new PointsService(_db, _notifications));
    }

    public void Dispose()
    {
        _db.Database.EnsureDeleted();
        _db.Dispose();
    }

    private class FakeNotifications : INotificationService
    {
        private readonly AppDbContext _db;

        public FakeNotifications(AppDbContext db)
        {
            _db = db;
        }

        public List<(int UserId, string Type, string Title, string? Body)> Sent { get; } = new();

        public Task<List<Notification>> GetByUserAsync(int userId) =>
            Task.FromResult(new List<Notification>());

        public Task<int> GetUnreadCountAsync(int userId) => Task.FromResult(0);

        public Task MarkAllReadAsync(int userId) => Task.CompletedTask;

        public async Task<Notification> CreateAsync(int userId, string type, string title, string? body = null, string? payload = null)
        {
            Sent.Add((userId, type, title, body));
            var notification = new Notification { UserId = userId, Type = type, Title = title, Body = body, Payload = payload };
            _db.Notifications.Add(notification);
            await _db.SaveChangesAsync();
            return notification;
        }
    }

    private async Task<MorabbiUser> SeedUserAsync(string name = "کاربر آزمون")
    {
        var user = new MorabbiUser
        {
            Name = name,
            Phone = "09" + Random.Shared.NextInt64(100000000, 999999999),
            Role = "coach",
            ApprovalStatus = "approved",
            Active = true
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        return user;
    }

    private async Task<UserFeedback> SeedFeedbackAsync(int? userId, string status = "new", string category = "idea",
        string message = "پیشنهاد آزمون", DateTime? createdAt = null)
    {
        var feedback = new UserFeedback
        {
            UserId = userId,
            Status = status,
            Category = category,
            Message = message,
            CreatedAt = createdAt ?? DateTime.UtcNow
        };
        _db.UserFeedbacks.Add(feedback);
        await _db.SaveChangesAsync();
        return feedback;
    }

    // ===== ثبت =====

    [Fact]
    public async Task Create_TrimsMessage_AndDefaultsUnknownCategory()
    {
        var user = await SeedUserAsync();

        var dto = await _feedback.CreateAsync(user.Id, new CreateFeedbackRequest("  سلام  ", "unknown", null, null));

        Assert.Equal("سلام", dto.Message);
        Assert.Equal("other", dto.Category);
        Assert.Equal("new", dto.Status);
        Assert.True(dto.IsMine);
    }

    [Fact]
    public async Task Create_RejectsEmptyMessage()
    {
        var user = await SeedUserAsync();

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _feedback.CreateAsync(user.Id, new CreateFeedbackRequest("   ", "bug", null, null)));
    }

    [Fact]
    public async Task Create_Anonymous_KeepsContact_AndNotifiesAdmins()
    {
        var admin = await SeedUserAsync("مدیر سامانه");
        admin.Role = "admin";
        await _db.SaveChangesAsync();

        var dto = await _feedback.CreateAsync(null,
            new CreateFeedbackRequest("مشکل در صفحهٔ ورود", "bug", "/login", "a@b.c"));

        Assert.Null(dto.UserId);
        Assert.Equal("a@b.c", dto.Contact);
        Assert.Contains(_notifications.Sent, n => n.UserId == admin.Id && n.Type == "feedback_new");
    }

    // ===== رأی‌گیری =====

    [Fact]
    public async Task ToggleVote_AddsThenRemoves()
    {
        var author = await SeedUserAsync("نویسنده");
        var voter = await SeedUserAsync("رأی‌دهنده");
        var feedback = await SeedFeedbackAsync(author.Id);

        var first = await _feedback.ToggleVoteAsync(feedback.Id, voter.Id);
        Assert.True(first.Voted);
        Assert.Equal(1, first.VotesCount);

        var second = await _feedback.ToggleVoteAsync(feedback.Id, voter.Id);
        Assert.False(second.Voted);
        Assert.Equal(0, second.VotesCount);
    }

    [Fact]
    public async Task ToggleVote_RejectsSelfVote()
    {
        var author = await SeedUserAsync();
        var feedback = await SeedFeedbackAsync(author.Id);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _feedback.ToggleVoteAsync(feedback.Id, author.Id));
    }

    [Fact]
    public async Task ToggleVote_RejectsClosedFeedback()
    {
        var author = await SeedUserAsync("نویسنده");
        var voter = await SeedUserAsync("رأی‌دهنده");
        var feedback = await SeedFeedbackAsync(author.Id, status: "resolved");

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _feedback.ToggleVoteAsync(feedback.Id, voter.Id));
    }

    [Fact]
    public async Task Community_HidesAuthorIdentity_AndShowsVoteState()
    {
        var author = await SeedUserAsync("نویسنده");
        var voter = await SeedUserAsync("رأی‌دهنده");
        var feedback = await SeedFeedbackAsync(author.Id);
        await _feedback.ToggleVoteAsync(feedback.Id, voter.Id);

        var community = await _feedback.GetCommunityAsync(voter.Id);

        var item = Assert.Single(community);
        Assert.Null(item.UserName);
        Assert.Null(item.UserPhone);
        Assert.Equal(1, item.VotesCount);
        Assert.True(item.VotedByMe);
        Assert.False(item.IsMine);
    }

    // ===== تریاژ و حلقۀ بستن =====

    [Fact]
    public async Task Update_ToResolved_NotifiesAuthorAndVoters()
    {
        var author = await SeedUserAsync("نویسنده");
        var voter = await SeedUserAsync("رأی‌دهنده");
        var feedback = await SeedFeedbackAsync(author.Id);
        await _feedback.ToggleVoteAsync(feedback.Id, voter.Id);
        _notifications.Sent.Clear();

        var dto = await _feedback.UpdateAsync(feedback.Id,
            new UpdateFeedbackRequest("resolved", "high", "انجام شد", null), "مدیر آزمون");

        Assert.Equal("resolved", dto.Status);
        Assert.NotNull(dto.ResolvedAt);
        Assert.Equal("مدیر آزمون", dto.ResolvedBy);
        Assert.Contains(_notifications.Sent, n => n.UserId == author.Id && n.Type == "feedback_resolved");
        Assert.Contains(_notifications.Sent, n => n.UserId == voter.Id && n.Type == "feedback_resolved");
        Assert.Contains("انجام شد", _notifications.Sent.First(n => n.UserId == author.Id).Body);
    }

    [Fact]
    public async Task Update_ToRejected_NotifiesAuthorOnly()
    {
        var author = await SeedUserAsync("نویسنده");
        var voter = await SeedUserAsync("رأی‌دهنده");
        var feedback = await SeedFeedbackAsync(author.Id);
        await _feedback.ToggleVoteAsync(feedback.Id, voter.Id);
        _notifications.Sent.Clear();

        await _feedback.UpdateAsync(feedback.Id,
            new UpdateFeedbackRequest("rejected", null, "تکراری است", null), "مدیر آزمون");

        Assert.Contains(_notifications.Sent, n => n.UserId == author.Id);
        Assert.DoesNotContain(_notifications.Sent, n => n.UserId == voter.Id);
    }

    [Fact]
    public async Task Update_DoesNotNotifyTwice_WhenAlreadyClosed()
    {
        var author = await SeedUserAsync();
        var feedback = await SeedFeedbackAsync(author.Id, status: "resolved");
        _notifications.Sent.Clear();

        await _feedback.UpdateAsync(feedback.Id, new UpdateFeedbackRequest("resolved", null, "توضیح", null), "مدیر");

        Assert.Empty(_notifications.Sent);
    }

    [Fact]
    public async Task Update_Reopen_ClearsResolvedFields()
    {
        var author = await SeedUserAsync();
        var feedback = await SeedFeedbackAsync(author.Id);
        await _feedback.UpdateAsync(feedback.Id, new UpdateFeedbackRequest("resolved", null, null, null), "مدیر");

        var dto = await _feedback.UpdateAsync(feedback.Id, new UpdateFeedbackRequest("in_review", null, null, null), "مدیر");

        Assert.Null(dto.ResolvedAt);
        Assert.Null(dto.ResolvedBy);
        Assert.Equal("in_review", dto.Status);
    }

    [Fact]
    public async Task Update_RejectsUnknownStatus()
    {
        var author = await SeedUserAsync();
        var feedback = await SeedFeedbackAsync(author.Id);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _feedback.UpdateAsync(feedback.Id, new UpdateFeedbackRequest("done", null, null, null), "مدیر"));
    }

    // ===== فهرست و گزارش =====

    [Fact]
    public async Task List_FiltersByStatus_AndCountsAllStatuses()
    {
        var user = await SeedUserAsync();
        await SeedFeedbackAsync(user.Id, status: "new", message: "یک");
        await SeedFeedbackAsync(user.Id, status: "resolved", message: "دو");
        await SeedFeedbackAsync(user.Id, status: "new", message: "سه");

        var result = await _feedback.ListAsync(new FeedbackListQuery("new", null, null), user.Id);

        Assert.Equal(2, result.Items.Count);
        Assert.Equal(2, result.NewCount);
        Assert.Equal(1, result.ResolvedCount);
        Assert.All(result.Items, i => Assert.Equal("new", i.Status));
    }

    [Fact]
    public async Task List_SortsByVotes()
    {
        var author = await SeedUserAsync("نویسنده");
        var voter = await SeedUserAsync("رأی‌دهنده");
        var low = await SeedFeedbackAsync(author.Id, message: "کم‌رأی");
        var high = await SeedFeedbackAsync(author.Id, message: "پررأی");
        await _feedback.ToggleVoteAsync(high.Id, voter.Id);

        var result = await _feedback.ListAsync(new FeedbackListQuery(null, null, null, "votes"), voter.Id);

        Assert.Equal("پررأی", result.Items[0].Message);
        Assert.True(result.Items[0].VotesCount >= result.Items[1].VotesCount);
    }

    [Fact]
    public async Task Stats_CountsOpenAndAverageResolutionDays()
    {
        var user = await SeedUserAsync();
        await SeedFeedbackAsync(user.Id, status: "new");
        var resolved = await SeedFeedbackAsync(user.Id, status: "new",
            createdAt: DateTime.UtcNow.AddDays(-2));
        await _feedback.UpdateAsync(resolved.Id, new UpdateFeedbackRequest("resolved", null, null, null), "مدیر");

        var stats = await _feedback.StatsAsync();

        Assert.Equal(2, stats.Total);
        Assert.Equal(1, stats.Open);
        Assert.Equal(1, stats.ResolvedThisMonth);
        Assert.InRange(stats.AverageResolutionDays, 1.5, 3.0);
        Assert.Equal(6, stats.LastSixMonths.Count);
        Assert.Contains(stats.ByCategory, c => c.Category == "idea" && c.Total == 2);
    }

    // ===== خلاصهٔ هفتگی =====

    [Fact]
    public async Task Digest_CountsLastSevenDays_AndTopOpenByVotes()
    {
        var author = await SeedUserAsync("نویسنده");
        var voter = await SeedUserAsync("رأی‌دهنده");
        await SeedFeedbackAsync(author.Id, createdAt: DateTime.UtcNow.AddDays(-10), message: "قدیمی");
        var recent = await SeedFeedbackAsync(author.Id, message: "تازه");
        var resolved = await SeedFeedbackAsync(author.Id, message: "حل‌شده");
        await _feedback.ToggleVoteAsync(recent.Id, voter.Id);
        await _feedback.UpdateAsync(resolved.Id, new UpdateFeedbackRequest("resolved", null, null, null), "مدیر");

        var digest = await _feedback.DigestAsync();

        Assert.Equal(2, digest.NewCount); // فقط دو مورد ۷ روز اخیر (قدیمی بیرون است)
        Assert.Equal(1, digest.ResolvedCount);
        Assert.Equal(2, digest.OpenCount); // تازه + قدیمیِ باز
        Assert.Equal(1, digest.VotesCount);
        Assert.Equal("تازه", digest.TopOpen[0].Message);
        Assert.Null(digest.LastSentAt);
    }

    [Fact]
    public async Task SendDigest_NotifiesOnlyAdminsAndManagers()
    {
        var admin = await SeedUserAsync("مدیر سامانه");
        admin.Role = "admin";
        var manager = await SeedUserAsync("مسئول مرکزی");
        manager.Role = "manager";
        var coach = await SeedUserAsync("مربی");
        await _db.SaveChangesAsync();
        await SeedFeedbackAsync(admin.Id);

        var result = await _feedback.SendDigestAsync();

        Assert.True(result.Sent);
        Assert.Equal(2, result.Recipients);
        Assert.Contains(_notifications.Sent, n => n.UserId == admin.Id && n.Type == "feedback_digest");
        Assert.Contains(_notifications.Sent, n => n.UserId == manager.Id && n.Type == "feedback_digest");
        Assert.DoesNotContain(_notifications.Sent, n => n.UserId == coach.Id);
        Assert.NotNull((await _feedback.DigestAsync()).LastSentAt);
    }

    [Fact]
    public async Task TrySendWeekly_SkipsWhenRecentlySent()
    {
        var admin = await SeedUserAsync();
        admin.Role = "admin";
        await _db.SaveChangesAsync();
        await SeedFeedbackAsync(admin.Id);

        Assert.True(await _feedback.TrySendWeeklyDigestAsync());
        _notifications.Sent.Clear();
        Assert.False(await _feedback.TrySendWeeklyDigestAsync());
        Assert.Empty(_notifications.Sent);
    }

    [Fact]
    public async Task TrySendWeekly_SkipsWhenNoActivity()
    {
        Assert.False(await _feedback.TrySendWeeklyDigestAsync());
    }

    // ===== ویرایش متن توسط صاحب =====

    [Fact]
    public async Task EditMy_UpdatesMessage_AndSetsUpdatedAt()
    {
        var author = await SeedUserAsync("نویسنده");
        var feedback = await SeedFeedbackAsync(author.Id, message: "متن اولیه");

        var dto = await _feedback.EditMyAsync(feedback.Id, author.Id, "  متن اصلاح‌شده  ");

        Assert.Equal("متن اصلاح‌شده", dto.Message);
        Assert.NotNull(dto.UpdatedAt);
    }

    [Fact]
    public async Task EditMy_RejectsNonOwner()
    {
        var author = await SeedUserAsync("نویسنده");
        var stranger = await SeedUserAsync("غریبه");
        var feedback = await SeedFeedbackAsync(author.Id);

        await Assert.ThrowsAsync<KeyNotFoundException>(() =>
            _feedback.EditMyAsync(feedback.Id, stranger.Id, "متن دیگر"));
    }

    [Fact]
    public async Task EditMy_RejectsEmptyMessage()
    {
        var author = await SeedUserAsync();
        var feedback = await SeedFeedbackAsync(author.Id);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _feedback.EditMyAsync(feedback.Id, author.Id, "   "));
    }

    [Fact]
    public async Task EditMy_RejectsClosedFeedback()
    {
        var author = await SeedUserAsync();
        var feedback = await SeedFeedbackAsync(author.Id, status: "resolved");

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _feedback.EditMyAsync(feedback.Id, author.Id, "ویرایش بعد از حل"));
    }

    [Fact]
    public async Task EditMy_RejectsOversizedMessage()
    {
        var author = await SeedUserAsync();
        var feedback = await SeedFeedbackAsync(author.Id);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _feedback.EditMyAsync(feedback.Id, author.Id, new string('خ', 4001)));
    }

    // ===== نشان پاسخ تازه، بازخورد مفید و نرخ رسیدگی =====

    [Fact]
    public async Task UnreadCount_CountsAdminReply_UntilSeen()
    {
        var author = await SeedUserAsync("نویسنده");
        var feedback = await SeedFeedbackAsync(author.Id);

        Assert.Equal(0, await _feedback.GetUnreadCountAsync(author.Id));

        await _feedback.UpdateAsync(feedback.Id,
            new UpdateFeedbackRequest("in_review", null, "در حال بررسی", null), "مدیر");

        Assert.Equal(1, await _feedback.GetUnreadCountAsync(author.Id));

        await _feedback.MarkSeenAsync(author.Id);
        Assert.Equal(0, await _feedback.GetUnreadCountAsync(author.Id));
    }

    [Fact]
    public async Task HelpfulFeedback_AwardsPointsOnce()
    {
        var author = await SeedUserAsync("نویسنده");
        var feedback = await SeedFeedbackAsync(author.Id);

        await _feedback.UpdateAsync(feedback.Id,
            new UpdateFeedbackRequest("resolved", null, null, true), "مدیر");
        await _feedback.UpdateAsync(feedback.Id,
            new UpdateFeedbackRequest("resolved", null, null, true), "مدیر");

        var user = await _db.Users.FirstAsync(u => u.Id == author.Id);
        Assert.Equal(5, user.TotalPoints);
        Assert.Equal(1, await _db.PointTransactions.CountAsync(p => p.UserId == author.Id && p.SourceType == "feedback"));
        Assert.True((await _db.UserFeedbacks.FirstAsync(f => f.Id == feedback.Id)).PointsAwarded);
    }

    [Fact]
    public async Task Stats_ReportsResolutionRate()
    {
        var author = await SeedUserAsync();
        var a = await SeedFeedbackAsync(author.Id);
        await SeedFeedbackAsync(author.Id);
        await _feedback.UpdateAsync(a.Id, new UpdateFeedbackRequest("resolved", null, null, null), "مدیر");

        var stats = await _feedback.StatsAsync();

        Assert.Equal(50, stats.ResolutionRate);
    }
}
