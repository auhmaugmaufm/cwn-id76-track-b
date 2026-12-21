# Track B · GPU runbook

ค่าคงที่: Vast label/tag `hw-76b-g4jy8g` · nonce `g4jy8geud7qr` · SEED `1313586036` · examinee `76b` · 2 GPU · NGINX `8080` · vLLM GPU 0 `8001` และ GPU 1 `8002` · เพดานรวม `$1.50` · สำรอง `$0.30` (ห้ามใช้) · เตือนและประเมินว่าจะหยุดเมื่อยอดถึง `$1.20` · ห้ามใช้ `sudo` บนเครื่องเช่า

คำสั่ง HOST ใช้จาก checkout ของ Track B (`/workspace/cwn76-b/hw`). ก่อนเริ่มให้ตั้ง `VASTAI`, `OFFER_ID`, `INSTANCE_ID`, `IP`, `PORT` ใน shell host ตามผลจริง และวางชุดลับของ B ใน `/workspace/cwn76-b/scratch/hidden_eval-b` (ไฟล์ข้อความและ `manifest.csv`). key/token เข้าสู่ shell ด้วย environment เท่านั้น; ห้ามเขียนค่า secret ลงไฟล์หรือ git.

## 0 · เตรียม bundle และตรวจค่าใช้จ่าย

```bash
cd /workspace/cwn76-b/hw
mkdir -p ../scratch
tar --exclude=__pycache__ --exclude='*.pyc' --exclude=.pytest_cache -czf ../scratch/upload-b.tar.gz app/ai app/dashboard -C ../scratch hidden_eval-b
test -s ../scratch/upload-b.tar.gz
test -f ../scratch/hidden_eval-b/manifest.csv
test "$(find ../scratch/hidden_eval-b -maxdepth 1 -type f ! -name '._*' | wc -l | tr -d ' ')" = 201
find ../scratch/hidden_eval-b -maxdepth 1 -type f ! -name '._*' -print
"$VASTAI" show user --raw
```

หา GPU 2 ใบที่ VRAM ≥ 24 GB, verified, reliability ≥ 0.98, direct SSH, ราคาไม่เกิน `$0.40/hour`, disk 40 GB. เลือก offer แล้วตรวจราคารวมสูงสุด 2.5 ชั่วโมง ≤ `$1.00` ก่อนค่า network. รวม network/ค่าใช้จ่ายต้องไม่เกิน `$1.20`; หากคาดเกินให้ลดเวลาหรือหยุดก่อน create. งบรวมที่อนุญาตของ Track B คือ `$1.50`.

## 1 · สร้างเครื่อง

```bash
"$VASTAI" create instance "$OFFER_ID" --image pytorch/pytorch:2.5.1-cuda12.4-cudnn9-runtime --disk 40 --ssh --direct --label hw-76b-g4jy8g
```

กำหนด `INSTANCE_ID`, `IP`, `PORT` จากผลจริง แล้วตรวจว่ารันได้ภายใน 10 นาที.

```bash
mkdir -p ../scratch
"$VASTAI" show instance "$INSTANCE_ID" --raw > ../scratch/start_raw.json
python3 -c 'import json; d=json.load(open("../scratch/start_raw.json")); [d.pop(k,None) for k in ("extra_env","jupyter_token","onstart","ssh_key")]; json.dump(d,open("../scratch/vast_instance_start.json","w"),indent=1)'
"$VASTAI" show user --raw
ssh -i ~/.ssh/cwn76 -p "$PORT" "root@$IP" 'python3 -c "import torch; print(torch.cuda.is_available(), torch.cuda.device_count())"'
```

ผล GPU ต้องเป็น `True 2`. ถ้าไม่พร้อมให้ destroy ก่อนครบ 10 นาที.

## 2 · Setup และส่งไฟล์ขึ้นเครื่อง

```bash
ssh -i ~/.ssh/cwn76 -p "$PORT" "root@$IP" 'mkdir -p ~/hw/{app,results/{train,quality,serving},logs}; echo setup > ~/hw/PHASE; mkdir -p ~/evidence/evidence/live/timelapse/frames'
scp -i ~/.ssh/cwn76 -P "$PORT" ../scratch/upload-b.tar.gz "root@$IP:~/upload-b.tar.gz"
scp -i ~/.ssh/cwn76 -P "$PORT" ../scratch/vast_instance_start.json "root@$IP:~/vast_instance_start.json"
```

บน remote:

```bash
mkdir -p ~/hw
tar -xzf ~/upload-b.tar.gz -C ~/hw
test -f ~/hw/app/ai/train/prompt.md
test -f ~/hw/hidden_eval-b/manifest.csv
cd ~/hw
export ROOT=/root/hw
read -rs -p 'HF_TOKEN: ' HF_TOKEN; export HF_TOKEN; printf '\n'
bash app/ai/setup_remote.sh
unset HF_TOKEN
cd ~/hw
/root/hw/.venv/bin/python app/ai/train/make_split.py /root/hw/data/bitext.csv --output /root/hw/results/train
/root/hw/.venv/bin/python - <<'PYTHON'
import csv, json
from pathlib import Path
source = Path("/root/hw/data/bitext.csv")
rows = list(csv.DictReader(source.open(encoding="utf-8")))
split = json.loads(Path("/root/hw/results/train/split.json").read_text())
out = Path("/root/hw/results/train/training.csv")
fields = list(rows[0]) + (["id"] if "id" not in rows[0] else []) + ["split"]
with out.open("w", newline="", encoding="utf-8") as stream:
    writer = csv.DictWriter(stream, fieldnames=fields); writer.writeheader()
    for group, indices in (("train", split["train"]), ("val", split["val"])):
        for index in indices:
            row = dict(rows[index]); row["id"] = row.get("id") or index; row["split"] = group; writer.writerow(row)
PYTHON
ulimit -n 65535
```

เตรียมผล training ให้ `~/hw/results/train/weights/adapter/` และคัดลอก prompt ไปตำแหน่ง loadgen:

```bash
mkdir -p ~/hw/results/train/weights/adapter ~/hw/results/serving
cp ~/hw/app/ai/train/prompt.md ~/hw/results/train/prompt.md
```

## 3 · เริ่ม evidence และ dashboard

```bash
echo train > ~/hw/PHASE
nohup /root/hw/.venv/bin/uvicorn app.dashboard.agent:app --app-dir /root/hw --host 127.0.0.1 --port 9000 > ~/hw/results/dashboard-agent.log 2>&1 < /dev/null &
```

HOST เปิด tunnel และ dashboard:

```bash
ssh -i ~/.ssh/cwn76 -p "$PORT" -N -L 19000:127.0.0.1:9000 "root@$IP" &
python3 app/dashboard/host_server.py --vast-dir results/dashboard/vast
```

หน้า dashboard อยู่ `http://127.0.0.1:9001/`; เริ่ม capture ด้วย storage state ของ Vast ที่เก็บนอก repository:

```bash
python3 app/dashboard/vast_shot.py --state "$VAST_STATE" --vast-dir results/dashboard/vast &
python3 app/dashboard/capture.py --prefix train --url http://127.0.0.1:9001/ --out-dir results/dashboard/frames --remote "root@$IP" --port "$PORT" --identity ~/.ssh/cwn76 --interval 20 --duration 3600 &
```


## 4 · เทรน LoRA

ตั้ง `TRAIN_CSV` ไปยัง bitext CSV ที่ B09 เตรียมไว้ (มีคอลัมน์ `instruction`, `response`, `split`; validation ใช้ split ที่กำหนดไว้):

```bash
cd ~/hw
export TRAIN_CSV=/root/hw/results/train/training.csv
echo train > ~/hw/PHASE
/root/hw/.venv/bin/python app/ai/train/train.py "$TRAIN_CSV" --output /root/hw/results/train --max-steps 1200
test -s results/train/weights/adapter/adapter_config.json
test -s results/train/weights/adapter.tar.gz
cp app/ai/train/prompt.md results/train/prompt.md
```


## 5 · เปิด NGINX และ replicas

บน remote รับ key แบบไม่ echo ผ่าน environment และสร้าง include ส่วนตัว (อย่าคัดลอกไฟล์นี้กลับเข้า repo):

```bash
read -rs -p 'AI_API_KEY: ' AI_API_KEY; export AI_API_KEY; printf '\n'
printf 'if ($http_authorization != "Bearer %s") { return 401; }\n' "$AI_API_KEY" > /etc/nginx/hw_key.conf
chmod 600 /etc/nginx/hw_key.conf
mkdir -p /root/hw/results/serving
cp ~/hw/app/ai/serve/nginx.conf /etc/nginx/nginx.conf
echo serve > ~/hw/PHASE
nginx -t && (nginx -s reload 2>/dev/null || nginx)
```

เปิด vLLM สอง replica:

```bash
cd ~/hw
bash app/ai/serve/serve.sh c3
```

รอให้ log แสดง server ready ทั้งสองพอร์ต:

```bash
tail -n 30 ~/hw/results/serving/vllm-8001.log ~/hw/results/serving/vllm-8002.log
curl -sS http://127.0.0.1:8080/v1/models -H "Authorization: Bearer $AI_API_KEY"
```

## 6 · วัดคุณภาพและเชื่อมเว็บ

REMOTE ใช้ manifest ชุดลับในเครื่องเช่าเท่านั้น; คำสั่ง `run_eval.py` ทำ baseline และ trained อย่างละหนึ่งคำขอต่อรายการ พร้อมกัน 4 และบันทึก request headers จาก NGINX:

```bash
cd ~/hw
echo eval > ~/hw/PHASE
mkdir -p results/quality
cp hidden_eval-b/manifest.csv results/quality/manifest.csv
/root/hw/.venv/bin/python app/ai/eval/run_eval.py results/quality/manifest.csv hidden_eval-b results/quality/baseline_predictions.jsonl --model baseline --token "$AI_API_KEY"
/root/hw/.venv/bin/python app/ai/eval/run_eval.py results/quality/manifest.csv hidden_eval-b results/quality/predictions.jsonl --model trained --token "$AI_API_KEY"
```

HOST ระหว่าง eval: หยุด train capture ด้วย `pkill -f 'app/dashboard/capture.py --prefix train' || true` แล้วเริ่มภาพ eval ทุก 20 วินาทีใน terminal แยก:

```bash
python3 app/dashboard/capture.py --prefix eval --url http://127.0.0.1:9001/ --out-dir results/dashboard/frames --remote "root@$IP" --port "$PORT" --identity ~/.ssh/cwn76 --interval 20 --duration 3600
```

HOST: เปิด SSH tunnel `-L 18080:127.0.0.1:8080` แล้วตั้ง `AI_MODE=gpu`, `AI_BASE_URL=http://host.docker.internal:18080`, `AI_API_KEY` จาก environment ใน `.env` ของเว็บตามค่าตั้งต้นที่มีอยู่. รัน `docker compose up -d web`. ล็อกอิน staff แล้วส่ง 10 รายการแรกของ ORDER ผ่านเว็บ; เก็บ `results/deploy/E2E.md` และอัด GIF:

```bash
python3 app/dashboard/record_gif.py --url http://127.0.0.1:3430/telemetry --seconds 45 --out evidence/gif/gpu-e2e.gif --width 960 --state "$WEB_STATE" --reload 5
```

## 7 · วัด load c1 → c2 → c3

เริ่ม GIF และ capture ฝั่ง HOST ก่อนสั่ง load (terminal แยก):

```bash
python3 app/dashboard/record_gif.py --url http://127.0.0.1:3430/telemetry --seconds 60 --out evidence/gif/gpu-load.gif --width 960 --state "$WEB_STATE" --reload 3
```

บน remote ใช้ชุด validation ข้อความสำหรับ load (hidden eval สงวนไว้สำหรับ quality/failover). c1 GPU0 `max-num-seqs=1`; c2 GPU0 `256`; c3 ทั้งสอง GPU `256`:

```bash
cd ~/hw
for cfg in c1 c2 c3; do
  fuser -k 8001/tcp || true
  fuser -k 8002/tcp || true
  sleep 2
  if [ "$cfg" = c1 ]; then bash app/ai/serve/serve.sh c1; cp app/ai/serve/nginx_c1.conf /etc/nginx/nginx.conf; fi
  if [ "$cfg" = c2 ]; then bash app/ai/serve/serve.sh c2; cp app/ai/serve/nginx_c2.conf /etc/nginx/nginx.conf; fi
  if [ "$cfg" = c3 ]; then bash app/ai/serve/serve.sh c3; cp app/ai/serve/nginx.conf /etc/nginx/nginx.conf; fi
  for attempt in $(seq 1 60); do curl -fsS http://127.0.0.1:8001/v1/models -H "Authorization: Bearer $AI_API_KEY" >/dev/null && break; sleep 5; done
  curl -fsS http://127.0.0.1:8001/v1/models -H "Authorization: Bearer $AI_API_KEY" >/dev/null
  if [ "$cfg" = c3 ]; then for attempt in $(seq 1 60); do curl -fsS http://127.0.0.1:8002/v1/models -H "Authorization: Bearer $AI_API_KEY" >/dev/null && break; sleep 5; done; curl -fsS http://127.0.0.1:8002/v1/models -H "Authorization: Bearer $AI_API_KEY" >/dev/null; fi
  nginx -t && nginx -s reload
  /root/hw/.venv/bin/python app/ai/loadgen/loadgen.py --config "$cfg" --items /root/hw/results/train/training.csv --prompt ~/hw/results/train/prompt.md --key "$AI_API_KEY" --output "/root/hw/results/serving/$cfg.jsonl"
done
```

After load, summarize each configuration and retain the c3 summary as `summary.json`:

```bash
cd ~/hw
for cfg in c1 c2 c3; do /root/hw/.venv/bin/python app/ai/loadgen/summarize.py "results/serving/$cfg.jsonl" --output "results/serving/$cfg-summary.json"; done
cp results/serving/c3-summary.json results/serving/summary.json
```

## 8 · Failover

คำนวณ `N_F=max(1,floor(capacity_c3/2))` จาก `summary.json`. สคริปต์จะ kill `8002/tcp` ที่วินาที 30 และรันต่อถึงวินาที 90:

```bash
cd ~/hw
N_F=$(python3 -c 'import json,math; print(max(1,math.floor(json.load(open("results/serving/summary.json"))["capacity"].get("c3",0)/2)))')
echo failover > ~/hw/PHASE
/root/hw/.venv/bin/python app/ai/loadgen/run_failover.py --n-users "$N_F" --items ~/hw/hidden_eval-b --prompt ~/hw/results/train/prompt.md --key "$AI_API_KEY" --output ~/hw/results/serving/failover_timeline.json --raw-output ~/hw/results/serving/failover_raw.jsonl
```

ตรวจ `nginx_error.log`, timeline และช่วงวินาที 40–90 ต้องไม่มี error. เริ่ม GIF ใกล้วินาที 22 ของ run_failover แล้วอัดหลักฐานหน้าเว็บ:

```bash
python3 app/dashboard/record_gif.py --url http://127.0.0.1:3430/telemetry --seconds 25 --out evidence/gif/gpu-failover.gif --width 960 --state "$WEB_STATE" --reload 2
```

## 9 · Teardown และดึงผลกลับ

```bash
echo teardown > ~/hw/PHASE
```

HOST:

```bash
mkdir -p results/serving ../scratch/weights-b
rsync -a --exclude 'train/weights/' -e "ssh -i $HOME/.ssh/cwn76 -p $PORT" "root@$IP:~/hw/results/" results/
scp -i ~/.ssh/cwn76 -P "$PORT" -r "root@$IP:~/hw/results/train/weights" ../scratch/weights-b/
"$VASTAI" show user --raw
```

## 10 · Destroy และตรวจจบ

```bash
"$VASTAI" destroy instance "$INSTANCE_ID" -y
"$VASTAI" show instances
"$VASTAI" show user --raw
```

ยืนยัน instance ว่างและยอดใช้จ่ายไม่เกิน `$1.50`; เก็บ serving logs, `summary.json`, `failover_timeline.json`, weights และ GIF ในผลลัพธ์ของ Track B.
