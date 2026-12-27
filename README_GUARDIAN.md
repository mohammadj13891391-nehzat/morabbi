# 🛡️ سیستم محافظت پروژه مورابی (Morabbi Guardian System)

> تاریخ: ۱۳ آذر ۱۴۰۵ (۲۰۲۶-۱۲-۱۳)  
> هدف: محافظت کامل پروژه در برابر خرابکاری  
> وضعیت: **فعال و آماده به کار**

---

## 🚀 سریع شروع کنید

### ۱. راه‌اندازی سیستم محافظت (۱ دقیقه)

```powershell
# فعال‌سازی کامل سیستم محافظت
powershell -ExecutionPolicy Bypass -File scripts/quick-setup.ps1 setup
```

### ۲. بررسی وضعیت سیستم

```powershell
# بررسی وضعیت پروژه
powershell -ExecutionPolicy Bypass -File scripts/safe-workflow.ps1 status

# تست کامل سیستم
powershell -ExecutionPolicy Bypass -File scripts/quick-setup.ps1 test
```

### ۳. شروع کار ایمن

```powershell
# ایجاد شاخه جدید برای ویژگی
powershell -ExecutionPolicy Bypass -File scripts/safe-workflow.ps1 branch my-new-feature

# اعتبارسنجی قبل از ثبت تغییرات
powershell -ExecutionPolicy Bypass -File scripts/safe-workflow.ps1 validate

# ثبت تغییرات با بکاپ خودکار
powershell -ExecutionPolicy Bypass -File scripts/safe-workflow.ps1 commit
```

---

## 🛡️ سیستم محافظت چندلایه

### لایه ۱: Git Hooks (محافظت در سطح commit)

#### ✅ فعال شده‌ها:
- **pre-commit**: بررسی داده‌های حساس و الگوهای خطرناک قبل از commit
- **pre-push**: اجرای تست‌ها و بررسی سلامت سیستم قبل از push
- **post-commit**: ایجاد بکاپ خودکار پس از هر commit

#### 🎯 ویژگی‌ها:
- جلوگیری از commit داده‌های حساس (رمزها، کلیدها، توکن‌ها)
- هشدار قبل از تغییرات خطرناک پایگاه داده
- تست خودکار قبل از هر push
- بکاپ خودکار پس از هر commit

### لایه ۲: اسکریپت‌های محافظت

#### 📁 `scripts/guardian.ps1` - اسکریپت اصلی محافظت
```powershell
# بررسی کامل سیستم
powershell -ExecutionPolicy Bypass -File scripts/guardian.ps1 check

# ایجاد بکاپ
powershell -ExecutionPolicy Bypass -File scripts/guardian.ps1 backup

# نظارت سیستم
powershell -ExecutionPolicy Bypass -File scripts/guardian.ps1 monitor

# تست کامل
powershell -ExecutionPolicy Bypass -File scripts/guardian.ps1 test

# اعتبارسنجی قبل از commit
powershell -ExecutionPolicy Bypass -File scripts/guardian.ps1 validate

# بررسی کامل + بکاپ
powershell -ExecutionPolicy Bypass -File scripts/guardian.ps1 full
```

#### 📁 `scripts/safe-workflow.ps1` - گردش کار ایمن
```powershell
# وضعیت پروژه
powershell -ExecutionPolicy Bypass -File scripts/safe-workflow.ps1 status

# ایجاد شاخه ویژگی با بکاپ
powershell -ExecutionPolicy Bypass -File scripts/safe-workflow.ps1 branch feature-name

# اعتبارسنجی تغییرات
powershell -ExecutionPolicy Bypass -File scripts/safe-workflow.ps1 validate

# ثبت تغییرات ایمن
powershell -ExecutionPolicy Bypass -File scripts/safe-workflow.ps1 commit

# push ایمن
powershell -ExecutionPolicy Bypass -File scripts/safe-workflow.ps1 push

# rollback به آخرین بکاپ
powershell -ExecutionPolicy Bypass -File scripts/safe-workflow.ps1 rollback

# پاکسازی
powershell -ExecutionPolicy Bypass -File scripts/safe-workflow.ps1 clean
```

### لایه ۳: پوشه‌های محافظت شده

#### 📁 `backups/` - بکاپ‌های خودکار
- بکاپ پس از هر commit
- نگهداری ۷ روز آخر
- قابلیت rollback سریع

#### 📁 `logs/` - لاگ‌های سیستم
- لاگ‌های مانیتورینگ روزانه
- ثبت تمام فعالیت‌های سیستم
- قابلیت تحلیل خطاها

#### 📁 `scripts/` - اسکریپت‌های محافظت
- تمام ابزارهای محافظت در این پوشه
- قابل اجرا به صورت مستقل
- قابلیت توسعه و سفارشی‌سازی

---

## 🎯 گردش کار ایمن

### 📋 چک‌لیست کامل برای توسعه ایمن

#### **قبل از شروع هر کار:**
1. [ ] بررسی وضعیت پروژه: `safe-workflow.ps1 status`
2. [ ] ایجاد شاخه ویژگی: `safe-workflow.ps1 branch feature-name`
3. [ ] ایجاد بکاپ: `guardian.ps1 backup`

#### **در حین توسعه:**
1. [ ] تغییرات کوچک و مرحله‌ای
2. [ ] تست محلی قبل از هر commit
3. [ ] اعتبارسنجی: `safe-workflow.ps1 validate`
4. [ ] ثبت تغییرات: `safe-workflow.ps1 commit`

#### **پس از توسعه:**
1. [ ] push ایمن: `safe-workflow.ps1 push`
2. [ ] ایجاد pull request
3. [ ] دریافت code review
4. [ ] فقط پس از تأیید، merge به master

#### **در صورت مشکل:**
1. [ ] rollback: `safe-workflow.ps1 rollback`
2. [ ] بررسی لاگ‌ها: `logs/`
3. [ ] استفاده از بکاپ‌ها: `backups/`

---

## 🛡️ ویژگی‌های امنیتی

### 🔍 جلوگیری از خرابکاری
- **بررسی داده‌های حساس**: اسکن خودکار فایل‌ها قبل از commit
- **هشدار الگوهای خطرناک**: تشخیص دستورات خطرناک پایگاه داده
- **تست خودکار**: اجرای تست‌ها قبل از هر push
- **بکاپ خودکار**: ذخیره وضعیت قبل از هر تغییر مهم

### 🔄 بازگشت‌پذیری
- **بکاپ‌های خودکار**: ایجاد بکاپ پس از هر commit
- **rollback سریع**: بازگشت به آخرین وضعیت پایدار
- **snapshot‌های کامل**: ذخیره تمام فایل‌های مهم
- **لاگ کامل**: ثبت تمام فعالیت‌ها برای تحلیل

### 📊 نظارت مستمر
- **مانیتورینگ خودکار**: بررسی سلامت سیستم هر روز
- **لاگ‌گیری کامل**: ثبت تمام خطاها و هشدارها
- **تحلیل عملکرد**: پایش عملکرد سیستم و تست‌ها
- **هشدارهای پیشگیرانه**: شناسایی مشکلات قبل از خرابکاری

### 🎯 کنترل کیفیت
- **تست‌های الزامی**: اجرای تست‌ها قبل از هر مرحله
- **code review**: الزامی قبل از merge به master
- **بررسی سلامت API**: تست دسترسی و عملکرد API
- **بررسی build**: تست build فرانت‌اند قبل از deploy

---

## 🚨 حالا چه کنیم؟

### **فوری (همین الان):**

1. **فعال‌سازی سیستم محافظت:**
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts/quick-setup.ps1 setup
   ```

2. **بررسی وضعیت:**
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts/safe-workflow.ps1 status
   ```

3. **تست سیستم:**
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts/quick-setup.ps1 test
   ```

### **برنامه اجرا:**

#### **هفته اول: فعال‌سازی کامل**
- [ ] فعال‌سازی Git hooks
- [ ] تست تمام اسکریپت‌ها
- [ ] ایجاد بکاپ اولیه
- [ ] آموزش تیم استفاده از سیستم

#### **هفته دوم: توسعه با سیستم محافظت**
- [ ] ایجاد شاخه ویژگی با بکاپ
- [ ] اعتبارسنجی قبل از commit
- [ ] ثبت تغییرات ایمن
- [ ] push با تست کامل

#### **هفته سوم: بهینه‌سازی**
- [ ] بررسی عملکرد سیستم
- [ ] بهبود اسکریپت‌ها بر اساس نیاز
- [ ] افزودن قابلیت‌های جدید
- [ ] مستندسازی کامل

### **اصول کلیدی:**
- **همیشه قبل از تغییر، بکاپ بگیر**
- **تست‌ها را قبل از هر commit اجرا کن**
- **از شاخه‌های جداگانه برای هر ویژگی استفاده کن**
- **code review را الزامی کن**
- **لاگ‌ها را هر روز بررسی کن**

---

## 📞 پشتیبانی

### **فایل‌های کلیدی:**
- `PROJECT_GUARDIAN_SYSTEM.md` - مستندات کامل سیستم
- `README_GUARDIAN.md` - راهنمای سریع
- `scripts/guardian.ps1` - اسکریپت اصلی محافظت
- `scripts/safe-workflow.ps1` - گردش کار ایمن
- `scripts/quick-setup.ps1` - راه‌اندازی سریع

### **پوشه‌های مهم:**
- `backups/` - بکاپ‌های خودکار
- `logs/` - لاگ‌های سیستم
- `scripts/` - اسکریپت‌های محافظت

### **تماس با پشتیبانی:**
- در صورت هرگونه مشکل، ابتدا لاگ‌ها را بررسی کنید
- برای rollback از `safe-workflow.ps1 rollback` استفاده کنید
- برای ایجاد شاخه جدید از `safe-workflow.ps1 branch` استفاده کنید

---

## 🎉 نتیجه

با فعال‌سازی این سیستم محافظت، پروژه مورابی در برابر خرابکاری کاملاً محافظت شده و هر تغییر با کنترل کامل انجام می‌شود. سیستم به صورت خودکار بکاپ‌ها ایجاد می‌کند، تست‌ها را اجرا می‌کند و سلامت سیستم را نظارت می‌کند.

**امنیت پروژه شما تضمین شده است! 🛡️**