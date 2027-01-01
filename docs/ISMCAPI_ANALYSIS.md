# بررسی api.ismc.ir — اتصال انجام‌شده به مورابی

## این API چیست؟
سرور **LiteLLM** = «دروازهٔ API مدل‌های هوش مصنوعی» (خدمت #۰۸ در فهرست خدمات مرکز خدمات هوش مصنوعی ISMC / مرکز مدیریت حوزه‌های علمیه).
- Base URL: `https://ai.ismc.ir/api` (بدون `/v1` — مسیرهای `/api/v1/*` خطای ۴۰۴ فارسی می‌دهند)
- همهٔ مسیرها **OpenAI-compatible** هستند؛ احراز هویت با `Authorization: Bearer <کلید>`.
- Swagger: `https://ai.ismc.ir/` — spec: `https://ai.ismc.ir/api/openapi.json`

## مدل‌های فعال (تست‌شده با کلید واقعی — ۱۴۰۵/۱۰/۱۱)
| مدل | mode | نتیجهٔ تست |
|---|---|---|
| `qwen38` | chat | ✅ فارسی، روی vLLM (`system_fingerprint: vllm-0.1…`) |
| `Qwen3-Embedding-4B` | embedding | ✅ ۲۵۶۰ بُعد |
| `whisper-persian-v4` | transcription | ✅ فارسی (`language: fa`) |
| `bge-m3` | embedding | ❌ ۵۰۰ (server-side) — فعلاً کنار |

> ⚠️ `qwen38` **تصویر نمی‌پذیرد** (vision) و endpoint اختصاصی `/api/ocr` روی کلید ما فعال نیست
> (`OCR is not supported for provider: openai`). به همین دلیل در `AiService` مسیر vision **جدا**
> شده است: `Ai:VisionBaseUrl` + `Ai:VisionModel` (و `Ai:VisionApiKey` که پیش‌فرض env `ZAI_API_KEY` است).
>
> ✅ **OCR محلی (۱۴۰۵/۱۰/۱۱) — راه‌حل نهایی:** کلید z.ai مانده ندارد (429 خطای 1113) و Gemini کلید ندارد؛
> بنابراین سرور **EasyOCR محلی** اضافه شد: `scripts/ocr-server.py` روی `127.0.0.1:8090` (مدل‌های `fa`+`en`).
> `Ai:LocalOcrUrl` در dev ست است → OCR اول از سرور محلی می‌رود؛ اگر بالا نبود به زنجیرهٔ vision
> (z.ai → Gemini) fallback می‌کند. تست E2E: تصویر فارسی ۴ خطی → **۲۰۰ در ~۱۰ ثانیه**، متن درست.
> پیش‌نیاز: `python -m pip install easyocr` (یک‌بار). اجرا: `python scripts/ocr-server.py`.

مسیرهای سالم: `GET /api/models`، `POST /api/chat/completions`، `POST /api/embeddings`،
`POST /api/audio/transcriptions`، `GET /api/health/liveliness`.

## ⚠️ نکتهٔ حیاتی: thinking خاموش
`qwen38` یک مدل **reasoning** است و thinking آن **پیش‌فرض روشن** است.
تست مستقیم: با `max_tokens=2500` خروجی `reasoning=2500, finish=length` داد —
یعنی **کل بودجهٔ توکن صرف فکر کردن شد و هیچ پاسخی تولید نشد** (و ~۱۵۰ ثانیه طول کشید).
راه‌حل (پیاده‌شده در `AiService.ChatAsync`):
```json
"chat_template_kwargs": { "enable_thinking": false }
```
با این تغییر: طرح‌درس کامل از **timeout ۳۰۰ ثانیه → ۲۲ ثانیه** ({@code 20/20} کلید JSON درست).

## تغییرات انجام‌شده (commit `ceb7acb` + اصلاح امنیتی بعدی)
1. `appsettings.Development.json` → بخش `Ai` روی دروازهٔ ISMC (فقط dev).
2. `AiService.cs`:
   - حذف پارامتر `thinking` (مخصوص GLM) و هدر `X-Z-AI-From`.
   - افزودن `chat_template_kwargs.enable_thinking=false` + `max_tokens=4000`.
   - timeout کلاینت: ۱۲۰ → ۶۰۰ ثانیه.
3. **کلید API** (مهم — نسخهٔ اول اشتباهاً در commit رفت):
   - از `appsettings.Development.json` حذف شد (`ApiKey: ""`).
   - الان در **env var سطح کاربر**: `Ai__ApiKey` (ASP.NET Core آن را خودکار می‌خواند؛ `Ai__ApiKey` ← `Ai:ApiKey`).
   - `.env`/`.env.local` توسط `dotnet run` **خوانده نمی‌شود** (تست شد) — پس env var واقعی تنها مسیر مطمئن dev است.
   - ⚠️ کلید قدیمی در تاریخچهٔ git مانده → **از ISMC درخواست regenerate/rotate بشود**.

## تست‌های end-to-end (روی بکند واقعی، بعد از تغییرات)
| endpoint | نتیجه |
|---|---|
| `GET /api/ai/status` | ✅ `{"configured":true}` (با کلید از env var) |
| `POST /api/ai/assistant` | ✅ ۲۰۰ در ~۵ ثانیه، پاسخ فارسی درست |
| `POST /api/ai/lesson-plan` | ✅ ۲۰۰ در ~۲۳ ثانیه، JSON کامل ۲۰ کلیدی با ارجاعات قرآن/روایت |
| `POST /api/ai/evaluate` | ✅ ۲۰۰ در ~۱۳ ثانیه، JSON نمرات |
| `POST /api/ai/transcribe` | ✅ ۲۰۰ در ~۲ ثانیه (whisper-persian-v4) |
| `POST /api/ai/ocr` | ⚠️ مسیر درست (vision جدا روی z.ai) ولی ۵۰۲ — ماندهٔ z.ai صفر + بدون کلید Gemini fallback |

## گام‌های بعدی (پیشنهادی، به ترتیب ارزش)
1. **جستجوی معنایی قرآن/روایات** با `Qwen3-Embedding-4B` — رفع مشکل ۳۳-۶۰ ثانیه‌ای LIKE scan (landmine در AGENTS.md). `EmbeddingModel` در پیکربندی هست ولی هنوز مصرف نمی‌شود.
2. **RAG** با `/rag/ingest` + `/rag/query` برای دستیار (به‌جای `GatherSourcesAsync` دستی).
3. **OCR اختصاصی** `/api/ocr` به‌جای vision-chat فعلی + fallback Gemini.
4. تولید تصویر آموزشی از `/images/generations` (اختیاری).

## نکات
- ترتیب تغییر: طبق AGENTS.md **اول مورابی**؛ نهضت‌پلاس فقط با درخواست صریح کاربر.
- در production کلید را در env سرور بگذارید (`Ai__ApiKey`) — `.env.example` را به‌روز کنید.
- سرعت تولید: ~۱۳ توکن/ثانیه با thinking خاموش — برای خروجی‌های بلند (طرح‌درس کامل) ۲۰-۴۰ ثانیه طبیعی است.
