"""Generic diff-sync: python ftp-diff-sync.py <local_root> <remote_root> [skipfile ...]
Uploads only missing/size-mismatched files; never deletes. Skips given extra filenames.
فایل‌های هم‌اندازه با پسوند حساس (.dll/.html/.js/.exe) با md5 هم مقایسه می‌شوند —
تجربۀ ۱۲-۲۹: دیپلوی با مقایسۀ صرفِ اندازه، dll هم‌اندازهٔ تغییریافته و index.html
هم‌اندازه را رد کرد و کد قدیمی سرو ماند."""
from ftplib import FTP
import hashlib, io, os, sys

HOST = "45.159.112.150"
USER = "clwsevyb"
PASS = os.environ["MORABBI_FTP_PASS"]

local_root = sys.argv[1]
remote_root = sys.argv[2]
SKIP_NAMES = set(sys.argv[3:]) | {"web.config", "appsettings.Development.json", "appsettings.Production.json"}
SKIP_DIRS = {"logs", "App_Data", ".angular", "oauth"}


def parse_list(lines):
    files, dirs = {}, []
    for l in lines:
        t = l.strip()
        parts = t.split(None, 3)
        if len(parts) < 4:
            continue
        name = parts[3].strip()
        if parts[2].upper() == "<DIR>":
            dirs.append(name)
        elif parts[2].isdigit():
            files[name] = int(parts[2])
    return files, dirs


def walk_remote(ftp, rel, out):
    lines = []
    ftp.retrlines("LIST " + rel, lines.append)
    files, dirs = parse_list(lines)
    for n, sz in files.items():
        out[rel + "/" + n] = sz
    for d in dirs:
        if d in SKIP_DIRS or d.startswith("."):
            continue
        walk_remote(ftp, rel + "/" + d, out)


def main():
    ftp = FTP()
    ftp.connect(HOST, timeout=60)
    ftp.login(USER, PASS)

    remote = {}
    walk_remote(ftp, remote_root, remote)
    print(f"remote inventory: {len(remote)} files")

    to_upload = []
    recheck = []  # (lp, rkey, lsize) هم‌اندازه اما با پسوند حساس در ریشه → md5
    SENSITIVE = {".dll", ".html", ".js", ".exe", ".json"}
    for dirpath, dirnames, filenames in os.walk(local_root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        at_root = os.path.normpath(dirpath) == os.path.normpath(local_root)
        for fn in filenames:
            if fn in SKIP_NAMES:
                continue
            lp = os.path.join(dirpath, fn)
            rel_posix = os.path.relpath(lp, local_root).replace("\\", "/")
            rkey = remote_root + "/" + rel_posix
            lsize = os.path.getsize(lp)
            if rkey not in remote or remote[rkey] != lsize:
                to_upload.append((lp, rkey, lsize))
            elif at_root and os.path.splitext(fn)[1].lower() in SENSITIVE:
                recheck.append((lp, rkey, lsize))

    if recheck:
        print(f"md5 re-check: {len(recheck)} same-size root files")
        for lp, rkey, lsize in recheck:
            buf = io.BytesIO()
            try:
                ftp.retrbinary("RETR " + rkey, buf.write)
            except Exception as e:
                print(f"  RETR fail {rkey}: {e} → upload anyway")
                to_upload.append((lp, rkey, lsize))
                continue
            if hashlib.md5(buf.getvalue()).hexdigest() != hashlib.md5(open(lp, "rb").read()).hexdigest():
                print(f"  SAME-SIZE DIFF {rkey.replace(remote_root + '/', '')}")
                to_upload.append((lp, rkey, lsize))

    print(f"to upload: {len(to_upload)} files, {sum(s for _, _, s in to_upload)/1e6:.1f} MB")
    for lp, rkey, lsize in to_upload:
        rdir = os.path.dirname(rkey)
        cur = ""
        for seg in rdir.split("/"):
            cur = cur + "/" + seg
            try:
                ftp.mkd(cur)
            except Exception as e:
                if "550" not in str(e) and "exist" not in str(e).lower():
                    raise
        with open(lp, "rb") as fp:
            ftp.storbinary("STOR " + rkey, fp)
        print(f"  OK {rkey.replace(remote_root + '/', '')} ({lsize})")

    ftp.quit()
    print("SYNC DONE")


if __name__ == "__main__":
    # سرور پس از سیلی LIST/STOR گاهی کانکشن را reset می‌کند → تا ۳ بار با backoff تلاش کن
    import time
    last = None
    for attempt in range(3):
        try:
            main()
            break
        except (ConnectionResetError, ConnectionAbortedError, OSError) as e:
            last = e
            print(f"attempt {attempt + 1} failed: {e}; retry in {20 * (attempt + 1)}s", file=sys.stderr)
            time.sleep(20 * (attempt + 1))
    else:
        raise last
