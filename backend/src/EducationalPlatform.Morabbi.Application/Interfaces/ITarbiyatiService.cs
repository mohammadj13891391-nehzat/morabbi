using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Domain.Entities;

namespace EducationalPlatform.Morabbi.Application.Interfaces;

public interface ITarbiyatiService
{
    // ---- Person ----
    Task<List<Person>> GetPeopleAsync(PeopleScope scope);
    Task<Person> CreatePersonAsync(CreatePersonRequest request, PeopleScope scope);
    Task<Person> UpdatePersonAsync(int id, UpdatePersonRequest request, PeopleScope scope);
    Task DeletePersonAsync(int id, PeopleScope scope);

    // ---- Attendance ----
    Task<List<Attendance>> GetAttendanceAsync(string? date, PeopleScope scope);
    Task<Attendance> SetAttendanceAsync(int personId, string date, string status, string? note, PeopleScope scope);
    Task<List<Attendance>> GetAttendanceHistoryAsync(int? personId, int days, PeopleScope scope);

    // ---- Session ----
    Task<List<Session>> GetSessionsAsync(int? instructorId, bool all);
    Task<Session> CreateSessionAsync(int instructorId, CreateSessionRequest request);
    Task<Session> UpdateSessionAsync(int id, UpdateSessionRequest request);
    Task DeleteSessionAsync(int id);

    // ---- Task ----
    Task<List<TaskItem>> GetTasksAsync(int instructorId, bool all);
    Task<TaskItem> CreateTaskAsync(int instructorId, CreateTaskRequest request);
    Task<TaskItem> ToggleTaskAsync(int id, bool done);
    Task DeleteTaskAsync(int id);

    // ---- DailyTracker ----
    Task<List<DailyTracker>> GetTrackerAsync(int instructorId, int days);
    Task<DailyTracker> UpsertTrackerAsync(int instructorId, string date, UpsertTrackerRequest request);

    // ---- Methodology ----
    Task<List<Methodology>> GetMethodologiesAsync();
    Task<Methodology> CreateMethodologyAsync(CreateMethodologyRequest request);
    Task<Methodology> UpdateMethodologyAsync(int id, UpdateMethodologyRequest request);
    Task DeleteMethodologyAsync(int id);

    // ---- QuranVerse ----
    Task<QuranVerse?> GetQuranVerseAsync(int id);
    Task<List<QuranVerse>> GetQuranVersesAsync(int? skip = null, int? take = null);
    Task<List<QuranVerse>> SearchQuranVersesAsync(string q, int? take = null);
    Task<QuranVerse> CreateQuranVerseAsync(CreateQuranVerseRequest request);
    Task<QuranVerse> UpdateQuranVerseAsync(int id, UpdateQuranVerseRequest request);
    Task DeleteQuranVerseAsync(int id);

    // ---- Hadith ----
    Task<Hadith?> GetHadithAsync(int id);
    Task<List<Hadith>> GetHadithsAsync(int? skip = null, int? take = null);
    Task<List<Hadith>> SearchHadithsAsync(string q, int? take = null, bool includeText = false);
    int LastDeepSearchTotalCount { get; }
    Task<Hadith> CreateHadithAsync(CreateHadithRequest request);
    Task<Hadith> UpdateHadithAsync(int id, UpdateHadithRequest request);
    Task DeleteHadithAsync(int id);
}
