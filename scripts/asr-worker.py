"""Worker محلی تبدیل صوت به متن (مدل C — صف nehzat-asr).

هر بار اجرا:
1. به سرور مورابی وصل می‌شود (dev: localhost:3010 | prod: api.nehzat128.ir)
2. نمونه‌های صوتیِ «pending» را می‌کَنَد
3. با سرور محلی nehzat-asr (127.0.0.1:8080) متن را می‌سازد
4. نتیجه را به سرور برمی‌کَنَد تا مربی در اپ آن را ببیند

اجرا:
    python scripts/asr-worker.py            # یک‌بار (برای Task Scheduler)
    python scripts/asr-worker.py --loop 300  # هر ۵ دقیقه تکرار
    python scripts/asr-worker.py --dev        # روی بکند dev (localhost)

پیش‌نیاز: سرور nehzat-asr بالا باشد (python "D:\\تبدیل صوت به متن\\nehzat-asr\\server.py").
"""

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request

ASR_URL = "http://127.0.0.1:8080/v1/audio/transcriptions"


def get_token(args):
    if args.dev:
        base = "http://localhost:3010"
        req = urllib.request.Request(
            base + "/api/auth/local",
            data=json.dumps({"phone": "09120000001", "password": "password123"}).encode(),
            headers={"Content-Type": "application/json"},
        )
        d = json.loads(urllib.request.urlopen(req, timeout=30).read())
        return base, d["token"]
    base = "https://api.nehzat128.ir/morabi"
    form = b"grant_type=password&username=5843615693&password=FosZz%21JDUETYqG7&client_id=otuh2-spa-client"
    req = urllib.request.Request(
        "https://api.nehzat128.ir/oauth/connect/token",
        data=form,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    d = json.loads(urllib.request.urlopen(req, timeout=60).read())
    return base, d["access_token"]


def api(base, path, token, data=None, method=None, raw=False):
    req = urllib.request.Request(
        base + path,
        data=data,
        headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"},
        method=method,
    )
    r = urllib.request.urlopen(req, timeout=120)
    return r.read() if raw else json.loads(r.read())


def transcribe_local(blob):
    import uuid
    boundary = "----w" + uuid.uuid4().hex
    body = (
        f"--{boundary}\r\n"
        'Content-Disposition: form-data; name="file"; filename="audio.webm"\r\n'
        "Content-Type: application/octet-stream\r\n\r\n"
    ).encode() + blob + f"\r\n--{boundary}--\r\n".encode()
    req = urllib.request.Request(
        ASR_URL,
        data=body,
        headers={"Content-Type": "multipart/form-data; boundary=" + boundary},
    )
    r = urllib.request.urlopen(req, timeout=600)
    d = json.loads(r.read())
    return d.get("text", "")


def run_once():
    try:
        base, tok = get_token(args)
    except Exception as e:
        print(f"token failed: {e}")
        return 0

    try:
        queue = api(base, "/api/ai/transcribe-queue", tok)
    except urllib.error.HTTPError as e:
        print(f"list queue failed: {e.code}")
        return 0

    items = queue if isinstance(queue, list) else queue.get("items", [])
    n = 0
    for job in items:
        jid = job["id"]
        try:
            audio = api(base, f"/api/ai/transcribe-queue/{jid}/audio", tok, raw=True)
            text = transcribe_local(audio)
            api(base, f"/api/ai/transcribe-result/{jid}", tok,
                data=json.dumps({"text": text}).encode(), method="POST")
            print(f"[ok] {jid} ({len(audio)}B -> {len(text)} chars)")
            n += 1
        except Exception as e:
            print(f"[skip] {jid}: {e}")
    return n


parser = argparse.ArgumentParser()
parser.add_argument("--dev", action="store_true", help="connect to dev backend (localhost)")
parser.add_argument("--loop", type=int, nargs="?", const=300, default=None,
                    help="loop every N seconds (default 300)")
args = parser.parse_args()

if args.loop:
    print(f"asr-worker loop every {args.loop}s (dev={args.dev}) — Ctrl+C to stop")
    while True:
        try:
            run_once()
        except Exception as e:
            print(f"cycle error: {e}")
        time.sleep(args.loop)
else:
    n = run_once()
    print(f"done: {n} processed")
