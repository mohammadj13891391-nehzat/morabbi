#!/usr/bin/env python
"""FTP RENAME (RNFR/RNTO) — سرور این هاست curl-based rename را ناقص اجرا می‌کند،
اما دستور خام RNFR/RNTO از طریق Python ftplib کار می‌کند.

کاربرد:
  python ftp-rename.py --list                       # لیست فایل‌ها
  python ftp-rename.py --from a.dll --to a.dll.old1 # rename یک فایل
"""
import argparse
import ftplib

HOST = "45.159.112.150"
USER = "clwsevyb"
PASS = "u9!R08dWgEN*3q"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--host", default=HOST)
    ap.add_argument("--root", default="httpdocs/api")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--from", dest="src")
    ap.add_argument("--to", dest="dst")
    ap.add_argument("--del", dest="delname")
    args = ap.parse_args()

    ftp = ftplib.FTP()
    ftp.connect(args.host, timeout=60)
    ftp.login(USER, PASS)
    ftp.set_pasv(True)

    if args.list:
        lines = []
        ftp.retrlines(f"LIST {args.root}", lines.append)
        for ln in lines:
            print(ln)
        return 0

    if args.src and args.dst:
        src = f"{args.root}/{args.src}"
        dst = f"{args.root}/{args.dst}"
        # RNFR پاسخ 350 (pending) می‌دهد — sendcmd برای 3xx exception نمی‌دهد.
        resp = ftp.sendcmd(f"RNFR {src}")
        print(f"RNFR {src} -> {resp}")
        if not resp.startswith("3"):
            return 1
        resp = ftp.sendcmd(f"RNTO {dst}")
        print(f"RNTO {dst} -> {resp}")
        return 0 if resp.startswith("2") else 1

    if args.delname:
        target = f"{args.root}/{args.delname}"
        resp = ftp.sendcmd(f"DELE {target}")
        print(f"DELE {target} -> {resp}")
        return 0 if resp.startswith("2") else 1

    ap.print_help()
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
