#!/usr/bin/env bash
# ตรวจความลับในไฟล์ที่ git track + staged ของ repo นี้ · ไม่พิมพ์ค่าลับออกจอ
# ใช้: bash hw/tools/secret_scan.sh   (รันที่ root ของ repo)
# ผล: พิมพ์ CLEAN และ exit 0 · เจอ → พิมพ์ไฟล์:บรรทัด แล้ว exit 1
set -u
cd "$(git rev-parse --show-toplevel)" || exit 2
ENV_FILE="${CWN_SECRETS_ENV:-$HOME/cwn-secrets/.env}"
FILES=$(git ls-files -c; git diff --cached --name-only --diff-filter=ACM)
FILES=$(printf "%s\n" $FILES | sort -u)
found=0
report() { echo "LEAK  $1"; found=1; }

# 1) ชื่อไฟล์ที่ห้ามมี
for f in $FILES; do
  b=$(basename "$f")
  case "$b" in
    .env.example) ;;
    .env|.env.*) report "$f (ไฟล์ .env)";;
  esac
  case "$f" in *.json) [ -f "$f" ] && grep -q '"cookies"' "$f" 2>/dev/null && report "$f (storage state มี cookies)";; esac
done

# 2) รูปแบบ token ที่รู้จัก
for f in $FILES; do
  [ -f "$f" ] || continue
  hits=$(grep -nIE 'github_pat_[A-Za-z0-9_]{20,}|ghp_[A-Za-z0-9]{20,}|gho_[A-Za-z0-9]{20,}|hf_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}' "$f" 2>/dev/null | cut -d: -f1 | tr '\n' ' ')
  [ -n "$hits" ] && report "$f บรรทัด $hits(รูปแบบ token)"
done

# 3) ค่าจริงใน ~/cwn-secrets/.env (ข้ามค่าว่างและค่าที่สั้นกว่า 8 ตัว)
if [ -f "$ENV_FILE" ]; then
  while IFS='=' read -r k v; do
    [ -z "${k// }" ] && continue; case "$k" in \#*) continue;; esac
    v="${v%\"}"; v="${v#\"}"
    [ ${#v} -lt 8 ] && continue
    for f in $FILES; do
      [ -f "$f" ] || continue
      if grep -qF -- "$v" "$f" 2>/dev/null; then report "$f (มีค่าของ $k)"; fi
    done
  done < "$ENV_FILE"
fi

if [ $found -eq 0 ]; then echo CLEAN; exit 0; else exit 1; fi
