using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EducationalPlatform.Morabbi.Infrastructure.Migrations
{
    /// <inheritdoc />
    /// <summary>
    /// تصحیح یک‌بار داده (بازخورد #34): نرمال‌سازی شمارهٔ تلفن‌های ذخیره‌شده —
    /// فاصلهٔ انتهایی/میانی و ارقام فارسی/عربی → لاتین. حساب‌های <c>oidc-*</c>
    /// (شمارۀ موبایل واقعی ندارند) دست نمی‌خورند.
    /// </summary>
    public partial class NormalizePhoneData : Migration
    {
        /// <summary>
        /// عبارت T-SQL: حذف فاصله/nbsp/تب + تبدیل ارقام فارسی و عربی-هندی به لاتین.
        /// </summary>
        private static string CleanExpr(string column)
        {
            const string fa = "۰۱۲۳۴۵۶۷۸۹";
            const string ar = "٠١٢٣٤٥٦٧٨٩";
            var expr = "LTRIM(RTRIM(" + column + "))";
            expr = "REPLACE(" + expr + ", N' ', '')";
            expr = "REPLACE(" + expr + ", N'" + " " + "', '')"; // nbsp
            expr = "REPLACE(" + expr + ", N'" + "\t" + "', '')"; // tab
            for (var i = 0; i < 10; i++)
            {
                expr = "REPLACE(" + expr + ", N'" + fa[i] + "', '" + i + "')";
                expr = "REPLACE(" + expr + ", N'" + ar[i] + "', '" + i + "')";
            }
            return expr;
        }

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("UPDATE morabbi.Morabbi_users SET Phone = " + CleanExpr("Phone")
                + " WHERE Phone IS NOT NULL AND Phone NOT LIKE N'oidc-%';");
            migrationBuilder.Sql("UPDATE morabbi.Morabbi_people SET Phone = " + CleanExpr("Phone")
                + " WHERE Phone IS NOT NULL;");
            migrationBuilder.Sql("UPDATE morabbi.Morabbi_branches SET Phone = " + CleanExpr("Phone")
                + " WHERE Phone IS NOT NULL;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // پاک‌سازی داده یک‌طرفه است و قابل بازگشت نیست.
        }
    }
}
