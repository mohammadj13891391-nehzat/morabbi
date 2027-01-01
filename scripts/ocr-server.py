"""سرور OCR محلی (EasyOCR) — استخراج متن فارسی/عربی از تصویر.

الگوی مشابه asr-worker/nehzat-asr: یک سرور محلی که بکند مورابی
(educationalplatform.morabbi.api) آن را به‌عنوان اولین انتخاب OCR مصرف می‌کند.

endpoint:
    GET  /health        → {"status":"ok","service":"morabbi-ocr"}
    POST /v1/ocr        → متن استخراج‌شده

نحوهٔ مصرف (multipart یا raw bytes):
    curl -X POST http://127.0.0.1:8090/v1/ocr -F "file=@scan.png"
    curl -X POST http://127.0.0.1:8090/v1/ocr -H "Content-Type: image/png" --data-binary @scan.png

پاسخ:
    {"text": "...", "lang": "fa"}

پیش‌نیاز:
    python -m pip install easyocr   (یک‌بار)

اجرا:
    python scripts/ocr-server.py          # پورت 8090
    python scripts/ocr-server.py 8091     # پورت دلخواه

نکته: بار اول ~۲۰-۳۰ ثانیه طول می‌کشد (بارگذاری مدل روی CPU)؛
پس از آن هر درخواست چند ثانیه است. مدل‌ها یک‌بار دانلود و کش می‌شوند.
"""

import io
import json
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

DEFAULT_PORT = 8090
LANGS = ["fa", "en"]

_reader = None
_reader_lock = threading.Lock()


def get_reader():
    """Lazy-load EasyOCR reader (models cached after first download)."""
    global _reader
    with _reader_lock:
        if _reader is None:
            import easyocr  # heavy import — only when first request arrives
            _reader = easyocr.Reader(LANGS, gpu=False, verbose=False)
        return _reader


def extract_image(body: bytes, content_type: str):
    """Extract image bytes from either multipart/form-data or raw body."""
    if content_type.startswith("multipart/form-data"):
        # Parse multipart with stdlib email module (robust for boundaries).
        import email
        import email.policy
        msg = email.message_from_bytes(
            b"Content-Type: " + content_type.encode("utf-8", "replace")
            + b"\r\n\r\n" + body,
            policy=email.policy.default,
        )
        for part in msg.walk():
            if part.get_content_disposition() == "form-data":
                payload = part.get_payload(decode=True)
                if payload:
                    return payload
        return None
    # raw image bytes
    return body


class OCRHandler(BaseHTTPRequestHandler):
    server_version = "MorabbiOCR/1.0"

    def _send_json(self, code: int, obj):
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path.rstrip("/") in ("/health", ""):
            self._send_json(200, {"status": "ok", "service": "morabbi-ocr",
                                  "langs": LANGS})
        else:
            self._send_json(404, {"error": "not found"})

    def do_POST(self):
        if self.path.rstrip("/") != "/v1/ocr":
            self._send_json(404, {"error": "not found"})
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
            body = self.rfile.read(length) if length else b""
            if not body:
                self._send_json(400, {"error": "empty body"})
                return
            content_type = self.headers.get("Content-Type") or "application/octet-stream"
            image = extract_image(body, content_type)
            if not image:
                self._send_json(400, {"error": "no image found in request"})
                return

            reader = get_reader()
            # paragraph=True keeps reading order for multi-line text
            result = reader.readtext(image, detail=0, paragraph=True)
            text = " ".join(t for t in result if t and t.strip())
            self._send_json(200, {"text": text, "lang": "fa"})
        except Exception as exc:  # noqa: BLE001 — return error to client
            self._send_json(500, {"error": str(exc)})

    def log_message(self, fmt, *args):  # quieter default logging
        sys.stderr.write("[ocr] %s - %s\n" % (self.address_string(), fmt % args))


def main():
    port = DEFAULT_PORT
    if len(sys.argv) > 1:
        try:
            port = int(sys.argv[1])
        except ValueError:
            print(f"invalid port: {sys.argv[1]}", file=sys.stderr)
            sys.exit(2)
    server = ThreadingHTTPServer(("127.0.0.1", port), OCRHandler)
    print(f"morabbi-ocr listening on http://127.0.0.1:{port} (langs={LANGS})")
    print("warm-up: loading models on first request (may take ~20-30s)...")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("shutting down")


if __name__ == "__main__":
    main()