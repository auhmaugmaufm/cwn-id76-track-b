# Track B · GPU runbook · P5

ทำตาม phase 0 ถึง 9 ต่อเนื่องใน instance เดียว ห้ามเขียนหรือแก้โค้ดบนเครื่องเช่า. ค่าคงที่: label/tag `hw-76b-g4jy8g` · nonce `g4jy8geud7qr` · examinee `76b` · SEED `1313586036` · repo evidence `evidence-live` · SSH key `~/.ssh/cwn76` · image `pytorch/pytorch:2.5.1-cuda12.4-cudnn9-runtime` · GPU 2 ใบ VRAM ใบละอย่างน้อย 24 GB · disk 40 GB.

เพดานรวม $1.50 ต่อรอบ; กันเงิน $0.30 ห้ามแตะ จึงวางแผนใช้ไม่เกิน $1.20 และเตือน/ทบทวนเมื่อถึง $1.10. ตรวจ credit ทุกครั้งที่เปลี่ยน phase และจดเวลารัน/ยอดสะสมจริงใน `../scratch/cost-b.md`. ให้ถือ network, setup ที่ดึง dependency และค่า disk เป็นส่วนของงบด้วย. ห้ามเริ่มถ้าเวลาคาดการณ์ × ราคา/ชม. + network เกิน $1.10; ห้ามเดินต่อเมื่อยอดแตะ $1.20. เครื่องหยุดคิดค่า GPU เมื่อ destroy เท่านั้น.

## เตรียมก่อนเช่า

ทำจาก checkout Track B บน HOST (`/workspace/cwn76-b/hw`). เตรียมคำสั่งและ credentials ก่อน create; ห้ามใส่ token/key ลงไฟล์, command line literal หรือ git. ใช้ shell environment และ prompt แบบไม่ echo. เตรียม bitext จาก `setup_remote.sh` ให้ได้ `data/bitext.csv`. ชุดลับ B เป็นข้อความ 200 ไฟล์และ `manifest.csv` ที่ HOST `../scratch/p05/hidden_eval`; ตอนส่งขึ้นเครื่องจะอยู่ `~/hw/scratch/hidden_eval-b` เท่านั้น.

ก่อนเช่า ให้ตรวจ `setup_remote.sh` ด้วยเครื่องเช่า/offer ที่เลือก: ใช้ `python3 -m venv --system-site-packages`, ห้าม `sudo`, และ `ulimit -n 65535` ก่อนเปิด NGINX. สคริปต์ลง `vllm` ผ่าน `uv pip`; แม้ base image มี torch แต่ venv อาจติดตั้ง torch/CUDA wheels ซ้ำ. เผื่อเวลา 10–30 นาทีและพื้นที่เพิ่มประมาณ 5–15 GB (ประมาณการ; ตรวจเวลาจริงและ `df -h`/`du` ระหว่าง setup). ถ้า torch ใหม่ถูกดึง ให้บันทึกเวลาและพื้นที่เริ่ม/จบใน `cost-b.md`; disk 40 GB มีความเสี่ยงเต็มจาก cache/model/checkpoints. อย่าลบ cache/weights ระหว่าง run.

## 0 · หา offer, ตรวจ bundle และขออนุมัติก่อน create

### HOST · phase 0

```bash
# HOST · phase 0 · จาก /workspace/cwn76-b/hw
export VASTAI
export VASTAI=${VASTAI:-vastai}
"$VASTAI" search offers 'num_gpus=2 gpu_ram>=24 reliability>=0.98 verified=true rentable=true direct_port_count>=1 dph_total<=0.40' --storage 40 -o dph_total
"$VASTAI" show user --raw
```

เลือก offer ถูกสุดที่ตรงเงื่อนไข; ยืนยัน GPU รุ่น/VRAM, direct SSH, disk 40 GB, ราคา/ชม., ค่า network และเวลาติดตั้ง+train+eval+serve+teardown. ขออนุมัติก่อน phase 1 โดยแจ้งยอดคาดการณ์รวมและเพดานใช้งาน $1.20 (สำรอง $0.30). เตือนเมื่อยอดถึง $1.10. รอคำอนุมัติให้ชัดก่อน create. หลังอนุมัติเปิด timer เตือน 90 นาทีใน terminal แยก:

```bash
# HOST · phase 0 · เตือนตรวจ credit เมื่อครบ 90 นาที
( sleep 5400; osascript -e 'display notification "Vast: ครบ 90 นาที ตรวจค่าใช้จ่าย" with title "CWN76 Track B"' ) &
```

สร้าง bundle จากโค้ด `app/ai`, `app/dashboard` และชุดลับ. ลบไฟล์ AppleDouble `._*` ก่อน pack; ใช้ `COPYFILE_DISABLE=1 tar --no-xattrs`. Recorder ส่งแยกและห้ามแก้; แหล่งไฟล์ต้องจัดให้ตรง `RECORDER_SRC` และยืนยัน hash ที่ระบุ:

```bash
# HOST · phase 0 · bundle และตรวจชุดลับ/recorder ก่อนเช่า
cd /workspace/cwn76-b/hw
mkdir -p ../scratch/bundle-b/scratch ../scratch/p05
rm -rf ../scratch/bundle-b/scratch/hidden_eval-b
cp -R ../scratch/p05/hidden_eval ../scratch/bundle-b/scratch/hidden_eval-b
find app/ai app/dashboard ../scratch/bundle-b/scratch/hidden_eval-b -name '._*' -type f -delete
test -f ../scratch/bundle-b/scratch/hidden_eval-b/manifest.csv
test "$(find ../scratch/bundle-b/scratch/hidden_eval-b -maxdepth 1 -type f ! -name '._*' | wc -l | tr -d ' ')" = 201
export RECORDER_SRC
test -f "$RECORDER_SRC"
shasum -a 256 "$RECORDER_SRC"
test "$(shasum -a 256 "$RECORDER_SRC" | awk '{print $1}')" = 954d3c36115e00a9f0d90f5f1024283e3d6addc6126e3ac0ead50517545d4f3a
COPYFILE_DISABLE=1 tar --no-xattrs --exclude='._*' --exclude=__pycache__ --exclude='*.pyc' --exclude=.pytest_cache -czf ../scratch/upload-b.tar.gz app/ai app/dashboard -C ../scratch/bundle-b scratch/hidden_eval-b
test -s ../scratch/upload-b.tar.gz
```

### HOST · phase 0 · credit checkpoint

```bash
"$VASTAI" show user --raw
```

## 1 · Create instance และเก็บ start JSON

### HOST · phase 1

```bash
# HOST · phase 1 · ใช้ OFFER_ID ที่อนุมัติแล้ว
export OFFER_ID
"$VASTAI" create instance "$OFFER_ID" --image pytorch/pytorch:2.5.1-cuda12.4-cudnn9-runtime --disk 40 --ssh --direct --label hw-76b-g4jy8g
```

กำหนด `INSTANCE_ID`, `IP`, `PORT` จากผลจริง. ตรวจสถานะทุกนาที; ถ้าไม่ running ภายใน 10 นาทีให้ destroy, จดค่าใช้จ่าย แล้วกลับ phase 0.

```bash
# HOST · phase 1 · บันทึก JSON โดยตัด field ที่อาจมี secret
export INSTANCE_ID IP PORT
mkdir -p ../scratch
"$VASTAI" show instance "$INSTANCE_ID" --raw > ../scratch/start_raw.json
python3 -c 'import json; p="../scratch/start_raw.json"; d=json.load(open(p)); [d.pop(k,None) for k in ("extra_env","jupyter_token","onstart","ssh_key")]; json.dump(d,open("../scratch/vast_instance_start.json","w"),indent=1)'
ssh -i ~/.ssh/cwn76 -p "$PORT" "root@$IP" 'python3 -c "import torch; print(torch.cuda.is_available(), torch.cuda.device_count())"'
"$VASTAI" show user --raw
```

ผลต้องเป็น `True 2`; ยืนยัน GPU VRAM ทั้งคู่ ≥ 24 GB. ถ้า GPU ไม่ตรงให้ destroy ก่อน 10 นาที.

## 2 · Setup, recorder, clone evidence และ upload

REMOTE ใช้ root; ห้าม `sudo`. `GH_EVIDENCE_TOKEN_B` ใช้เฉพาะ git clone ใน environment แล้ว unset ทันที. ตั้ง `PHASE` ทุกครั้งก่อน phase เริ่ม.

```bash
# REMOTE · phase 2 · clone evidence-live
mkdir -p ~/hw/{app,results/{train,quality,serving,dashboard},scratch,logs/serving} ~/evidence/evidence/live/timelapse/frames
echo setup > ~/hw/PHASE
export GH_EVIDENCE_TOKEN_B
git clone --branch evidence-live --single-branch "https://x-access-token:${GH_EVIDENCE_TOKEN_B}@github.com/auhmaugmaufm/cwn-id76-track-b.git" ~/evidence
unset GH_EVIDENCE_TOKEN_B
test -d ~/evidence/.git
```

### HOST · phase 2 · ส่ง recorder, start JSON และ bundle

```bash
scp -i ~/.ssh/cwn76 -P "$PORT" "$RECORDER_SRC" "root@$IP:~/recorder.py"
scp -i ~/.ssh/cwn76 -P "$PORT" ../scratch/vast_instance_start.json "root@$IP:~/vast_instance_start.json"
scp -i ~/.ssh/cwn76 -P "$PORT" ../scratch/upload-b.tar.gz "root@$IP:~/upload-b.tar.gz"
```

### REMOTE · phase 2 · ตรวจไฟล์, เริ่ม recorder และ setup

```bash
# REMOTE · phase 2 · ตรวจ hash และเริ่ม recorder ตามหลักฐาน A
printf '%s  %s\n' 954d3c36115e00a9f0d90f5f1024283e3d6addc6126e3ac0ead50517545d4f3a /root/recorder.py | sha256sum -c -
export INSTANCE_ID="$(python3 -c 'import json; d=json.load(open("/root/vast_instance_start.json")); print(d.get("id",d.get("instance_id")))')"
test "$INSTANCE_ID" != None
cp ~/vast_instance_start.json ~/evidence/evidence/live/vast_instance_start.json
nohup python3 ~/recorder.py --nonce g4jy8geud7qr --examinee 76b --repo ~/evidence --watch ~/hw/results --phase-file ~/hw/PHASE --instance-id "$INSTANCE_ID" > ~/recorder.log 2>&1 < /dev/null &
sleep 2
head -1 ~/recorder.log
tar -xzf ~/upload-b.tar.gz -C ~/hw
test -f ~/hw/app/ai/train/train.py && test -f ~/hw/scratch/hidden_eval-b/manifest.csv
test "$(find ~/hw/scratch/hidden_eval-b -maxdepth 1 -type f ! -name '._*' | wc -l | tr -d ' ')" = 201
cd ~/hw
export ROOT=/root/hw
export HF_TOKEN
SECONDS=0
bash app/ai/setup_remote.sh
SETUP_SECONDS=$SECONDS
unset HF_TOKEN
printf 'setup_seconds=%s\n' "$SETUP_SECONDS" | tee ~/hw/results/setup-timing.txt
df -h /root/hw
/root/hw/.venv/bin/python -c 'import torch, vllm; print("torch",torch.__version__,"cuda",torch.cuda.is_available(),"vllm",vllm.__version__)'
test -s ~/hw/data/bitext.csv
```

หลัง setup ตรวจว่ามี `results/setup-timing.txt`, `data/bitext.csv`, venv import ได้และ disk ยังพอ. บันทึกเวลาติดตั้งและ `df -h`; ถ้า vLLM ทำให้ torch/CUDA wheels ติดตั้งใหม่ ให้จดเวลาที่ `uv pip` ใช้และขนาด `du -sh /root/hw/.venv /root/.cache` (ถ้ามี) ในรายงาน. หยุดก่อนใช้งบสำรอง.

สร้าง split แล้วสร้าง `training.csv` จากแถวตาม index ที่ `split.json` ระบุ (split script ไม่สร้าง CSV นี้เอง):

```bash
# REMOTE · phase 2 · ทำ split 8,000/800 และ training.csv มีเฉพาะ train/val
cd ~/hw
/root/hw/.venv/bin/python app/ai/train/make_split.py data/bitext.csv --output results/train
python3 - <<'PY'
import csv, json
from pathlib import Path
source = Path('data/bitext.csv')
rows = list(csv.DictReader(source.open(encoding='utf-8')))
split = json.loads(Path('results/train/split.json').read_text())
out = Path('results/train/training.csv')
fields = list(rows[0])
if 'id' not in fields: fields.append('id')
if 'split' not in fields: fields.append('split')
with out.open('w', newline='', encoding='utf-8') as stream:
    writer = csv.DictWriter(stream, fieldnames=fields); writer.writeheader()
    for group in ('train', 'val'):
        for item in split[group]:
            index = item['id'] if isinstance(item, dict) else item
            row = dict(rows[index]); row['id'] = str(index); row['split'] = group
            writer.writerow(row)
PY
test -s results/train/split.json && test -s results/train/DATA-CARD.md && test -s results/train/training.csv
python3 -c 'import csv; r=list(csv.DictReader(open("results/train/training.csv"))); assert len(r)==8800 and sum(x["split"]=="train" for x in r)==8000 and sum(x["split"]=="val" for x in r)==800; print("training rows",len(r))'
```

### REMOTE · phase 2 · dashboard agent

agent ฟังเฉพาะ `127.0.0.1:9000`; เริ่มหลัง setup แล้ว:

```bash
cd ~/hw
nohup /root/hw/.venv/bin/python -m uvicorn app.dashboard.agent:app --app-dir /root/hw --host 127.0.0.1 --port 9000 > ~/hw/results/dashboard/agent.log 2>&1 < /dev/null &
sleep 3
curl -fsS http://127.0.0.1:9000/meta
test -s ~/hw/results/dashboard/agent.log
```

### HOST · phase 2 · tunnel, vast_shot และ host_server

เปิด terminal แยกค้างไว้. tunnel ให้ dashboard agent 9000 และ NGINX 8080 ผ่าน HOST ports 19000/18080:

```bash
# HOST · phase 2 · SSH tunnel
ssh -i ~/.ssh/cwn76 -N -L 19000:127.0.0.1:9000 -L 18080:127.0.0.1:8080 -p "$PORT" "root@$IP" &
```

```bash
# HOST · phase 2 · Vast screenshot และ dashboard server
cd /workspace/cwn76-b/hw
export VAST_STATE
mkdir -p ../scratch/vast-shots-b
python3 app/dashboard/vast_shot.py --state "$VAST_STATE" --vast-dir ../scratch/vast-shots-b --interval 60 &
python3 app/dashboard/host_server.py --vast-dir ../scratch/vast-shots-b --port 9001
```

```bash
# HOST · phase 2 · ตรวจ dashboard/tunnel
curl -fsS http://127.0.0.1:19000/meta
curl -sI http://127.0.0.1:9001/ | head -1
```

ต้องเห็น `/meta` พร้อม tag/nonce/phase และหน้า host server status 200. `vast_shot.py` ต้องมี storage state ที่ HOST (`VAST_STATE`); ยืนยันภาพ `../scratch/vast-shots-b/vast.jpg` และเบลอข้อมูลส่วนตัว.

### HOST · phase 2 · credit checkpoint

```bash
"$VASTAI" show user --raw
```

## 3 · Train LoRA

เริ่ม capture บน HOST ก่อน phase train แล้วเริ่มเทรนครั้งเดียว. `train.py` positional คือ CSV; flags มี `--output`, `--model`, `--max-steps`, `--micro-model`. ค่า default max 1200; หลัง 20 steps โค้ดจำกัดจำนวน step เพื่อจบไม่เกิน 2700 วินาที (45 นาที) ตามเวลาที่วัดได้. เก็บ adapter และ prompt จากโค้ด.

```bash
# REMOTE · phase 3 · เปลี่ยน phase ก่อน train
echo train > ~/hw/PHASE
```

```bash
# HOST · phase 3 · capture absolute interval 20s; terminal นี้อยู่จน train จบ
cd /workspace/cwn76-b/hw
python3 app/dashboard/capture.py --prefix train --url http://127.0.0.1:9001/ --out-dir ../scratch/frames-b --remote "root@$IP" --port "$PORT" --identity ~/.ssh/cwn76 --remote-dir '~/evidence/evidence/live/timelapse/frames' --interval 20
```

`capture.py` วาง deadline แบบ `start + k*20`, scp ทำใน thread และ retry ทันทีได้สูงสุด 3 ครั้ง. ห้ามเปลี่ยนเป็น sleep หลัง capture; ปล่อยทำงานตลอด train. ถ้า train เกินหนึ่งชั่วโมงต้องขยาย capture process ด้วย stop/start ต่อ prefix ให้ไม่มี gap.

```bash
# REMOTE · phase 3 · train LoRA หนึ่งครั้ง
cd ~/hw
/root/hw/.venv/bin/python app/ai/train/train.py /root/hw/results/train/training.csv --output /root/hw/results/train --max-steps 1200
test -s results/train/weights/adapter/adapter_config.json
test -s results/train/weights/adapter.tar.gz
test -s results/train/train-log.csv
test -s results/train/val-log.csv
test -s results/train/train-config.json
test -s results/train/prompt.md
```

ตรวจ `train-log.csv` มี step แรก/ท้ายและเวลา, `val-log.csv` มี val rows, `train-config.json` seed `1313586036`, max_steps/elapsed และ `adapter.tar.gz` มี adapter. หยุด capture หลัง train output ครบ. ห้าม train ซ้ำ. ข้อจำกัด 20 step แรก ≤45 นาทีมาจากโค้ด: วัด s/step แล้วลด max_steps ให้ ≤2700s.

### HOST · phase 3 · credit checkpoint

```bash
"$VASTAI" show user --raw
```

## 4 · Eval ผ่าน NGINX 8080 (baseline และ trained)

ตั้ง phase eval แล้ว capture 20 วินาทีแบบ absolute ตลอดการ eval ทั้งสองโมเดล. Eval input คือข้อความใน `scratch/hidden_eval-b` บน remote; manifest 200 แถว. `run_eval.py` มี concurrency คงที่ 4, ไม่มี concurrency flag; ส่งทุก request ผ่าน `http://127.0.0.1:8080/v1/chat/completions`, `--model baseline|trained`, `--token`, `--url`, optional `--tag`, `--validation`.

```bash
# REMOTE · phase 4 · เตรียม auth, NGINX และ vLLM c3
echo eval > ~/hw/PHASE
export AI_API_KEY
# CONFLICT: nginx.conf includes /etc/nginx/hw_key.conf, which must contain the bearer key.
# Do not write a secret to disk. Resolve this deployment constraint before launching NGINX.
ulimit -n 65535
cp ~/hw/app/ai/serve/nginx.conf /etc/nginx/nginx.conf
nginx -t
nginx
cd ~/hw
MODEL=Qwen/Qwen3-4B-Instruct-2507 ADAPTER=/root/hw/results/train/weights/adapter PYTHON=/root/hw/.venv/bin/python bash app/ai/serve/serve.sh c3
```

`serve.sh` เปิด vLLM 8001 GPU0 และ 8002 GPU1, served model `baseline` และ LoRA `trained=<adapter>`; ค่า max-num-seqs=256, GPU memory 0.90, model len 2048. รอ logs/health ให้พร้อม:

```bash
for port in 8001 8002; do
  for attempt in $(seq 1 120); do curl -fsS "http://127.0.0.1:$port/v1/models" >/dev/null && break; sleep 5; done
  curl -fsS "http://127.0.0.1:$port/v1/models" >/dev/null
done
nginx -t && nginx -s reload
test -f ~/hw/results/serving/vllm-8001.log && test -f ~/hw/results/serving/vllm-8002.log
```

```bash
# HOST · phase 4 · eval capture; ใช้ terminal แยกและหยุดเมื่อ eval ทั้งคู่ครบ
cd /workspace/cwn76-b/hw
python3 app/dashboard/capture.py --prefix eval --url http://127.0.0.1:9001/ --out-dir ../scratch/frames-b --remote "root@$IP" --port "$PORT" --identity ~/.ssh/cwn76 --remote-dir '~/evidence/evidence/live/timelapse/frames' --interval 20
```

```bash
# REMOTE · phase 4 · เตรียม manifest แล้วรัน baseline/trained อย่างละ 200 requests
cd ~/hw
cp ~/hw/scratch/hidden_eval-b/manifest.csv ~/hw/results/quality/manifest.csv
/root/hw/.venv/bin/python app/ai/eval/run_eval.py results/quality/manifest.csv scratch/hidden_eval-b results/quality/baseline_predictions.jsonl --model baseline --token "$AI_API_KEY" --url http://127.0.0.1:8080/v1/chat/completions
/root/hw/.venv/bin/python app/ai/eval/run_eval.py results/quality/manifest.csv scratch/hidden_eval-b results/quality/predictions.jsonl --model trained --token "$AI_API_KEY" --url http://127.0.0.1:8080/v1/chat/completions
```

หลัง eval ต้องมี 200 บรรทัดต่อไฟล์, `answer`/`error` และ `request_id` ทุกบรรทัด; request IDs ต้องพบใน `nginx_access.log`. ตรวจ `results/quality/baseline_predictions.jsonl`, `predictions.jsonl`, `manifest.csv` และ capture frames ก่อนเปลี่ยน phase.

```bash
wc -l ~/hw/results/quality/baseline_predictions.jsonl ~/hw/results/quality/predictions.jsonl
python3 -c 'import json; from pathlib import Path; ps=[Path("/root/hw/results/quality/baseline_predictions.jsonl"),Path("/root/hw/results/quality/predictions.jsonl")]; assert all(len(p.read_text().splitlines())==200 for p in ps); assert all(all(json.loads(x).get("request_id") for x in p.read_text().splitlines()) for p in ps); print("eval outputs verified")'
```

### HOST · phase 4 · credit checkpoint

```bash
"$VASTAI" show user --raw
```

## 5 · Serve เว็บผ่าน GPU

เก็บ `AI_API_KEY` ใน host shell environment และ `.env` ของเว็บตามการตั้งค่าที่มีอยู่ (ห้ามแสดงค่า key). NGINX tunnel คือ `18080→remote:8080`. เริ่ม capture prefix `serve` แบบ 20 วิถ้าต้องการบันทึกช่วง serve; train/eval capture ต้องเสร็จครบก่อน.

```bash
# HOST · phase 5 · ตั้ง phase ฝั่ง remote
ssh -i ~/.ssh/cwn76 -p "$PORT" "root@$IP" 'echo serve > ~/hw/PHASE'
```

```bash
# HOST · phase 5 · เปิดเว็บด้วย env ที่อ่านจาก shell
cd /workspace/cwn76-b/hw/app
export AI_MODE=gpu AI_BASE_URL=http://host.docker.internal:18080 AI_API_KEY VAST_INSTANCE_ID="$INSTANCE_ID"
docker compose up -d web
docker compose ps web
```

เปิด dashboard GIF ผ่าน `dashboard/record_gif.py` (CLI: `--url`, `--seconds`, `--out`, optional `--width`, `--state`, `--reload`; `.gif` suffix required). ทำ E2E ตามเว็บ/acceptance flow ของ Track B และบันทึกผลจริงใน `results/deploy/E2E.md`; ตรวจ request_id/upstream ใน NGINX access log. ห้ามใช้ชุดลับทั้ง 200 ผ่านเว็บ; ใช้เฉพาะรายการที่อนุญาตสำหรับ E2E.

```bash
# HOST · phase 5 · GIF dashboard
cd /workspace/cwn76-b/hw
export WEB_STATE
python3 app/dashboard/record_gif.py --url http://127.0.0.1:3430/telemetry --seconds 45 --out evidence/gif/gpu-e2e.gif --width 960 --state "$WEB_STATE" --reload 5
test -s evidence/gif/gpu-e2e.gif
```

### HOST · phase 5 · credit checkpoint

```bash
"$VASTAI" show user --raw
```

## 6 · Load c1 → c2 → c3 ด้วย loadgen streaming

`loadgen.py` flags จริง: `--config c1|c2|c3`, `--items` (alias `--images`), `--prompt`, `--key`, `--url`, `--output`, `--warmup` default 10, `--duration` default 60. เมื่อ input เป็น CSV, `load_items()` เลือกเฉพาะแถวที่ `split` เป็น `val`/`validation`; ดังนั้น training.csv ใช้ subset validation 800 แถว. c1 เปิด GPU0 port 8001 max seq 1; c2 GPU0 port 8001 max seq 256; c3 เปิดสอง GPU 8001/8002, 256. NGINX c1 และ c2 configs route เฉพาะ 8001; c3 route ทั้งคู่. ปิด listeners เก่าก่อนแต่ละ config.

```bash
# REMOTE · phase 6 · credit checkpoint แล้วเปลี่ยน phase
# ตรวจ credit บน HOST ก่อนรันบรรทัด remote
echo load > ~/hw/PHASE
```

```bash
# REMOTE · phase 6 · run c1, c2, c3; ใช้ train split CSV เป็นข้อความ load set
cd ~/hw
export AI_API_KEY
for cfg in c1 c2 c3; do
  fuser -k 8001/tcp || true
  fuser -k 8002/tcp || true
  sleep 2
  MODEL=Qwen/Qwen3-4B-Instruct-2507 ADAPTER=/root/hw/results/train/weights/adapter PYTHON=/root/hw/.venv/bin/python bash app/ai/serve/serve.sh "$cfg"
  if [ "$cfg" = c1 ]; then cp app/ai/serve/nginx_c1.conf /etc/nginx/nginx.conf; fi
  if [ "$cfg" = c2 ]; then cp app/ai/serve/nginx_c2.conf /etc/nginx/nginx.conf; fi
  if [ "$cfg" = c3 ]; then cp app/ai/serve/nginx.conf /etc/nginx/nginx.conf; fi
  nginx -t && nginx -s reload
  for port in 8001 8002; do
    if [ "$cfg" = c1 ] && [ "$port" = 8002 ]; then continue; fi
    if [ "$cfg" = c2 ] && [ "$port" = 8002 ]; then continue; fi
    for attempt in $(seq 1 120); do curl -fsS "http://127.0.0.1:$port/v1/models" >/dev/null && break; sleep 5; done
    curl -fsS "http://127.0.0.1:$port/v1/models" >/dev/null
  done
  /root/hw/.venv/bin/python app/ai/loadgen/loadgen.py --config "$cfg" --items /root/hw/results/train/training.csv --prompt /root/hw/results/train/prompt.md --key "$AI_API_KEY" --url http://127.0.0.1:8080/v1/chat/completions --output "/root/hw/results/serving/$cfg.jsonl"
done
/root/hw/.venv/bin/python app/ai/loadgen/summarize.py results/serving/c1.jsonl --output results/serving/c1-summary.json
/root/hw/.venv/bin/python app/ai/loadgen/summarize.py results/serving/c2.jsonl --output results/serving/c2-summary.json
/root/hw/.venv/bin/python app/ai/loadgen/summarize.py results/serving/c3.jsonl --output results/serving/c3-summary.json
cp results/serving/c3-summary.json results/serving/summary.json
test -s results/serving/c1-summary.json && test -s results/serving/c2-summary.json && test -s results/serving/summary.json
```

ระหว่าง c1/c2 ตรวจ GPU1 ไม่ถูกใช้; c3 ต้องมี process/memory บน GPU0 และ GPU1. ทุก load run บันทึก raw JSONL; summaries ต้องมี capacity และ latency metrics.

```bash
# HOST · phase 6 · GIF ขณะ c3 load ผ่าน telemetry
cd /workspace/cwn76-b/hw
python3 app/dashboard/record_gif.py --url http://127.0.0.1:3430/telemetry --seconds 60 --out evidence/gif/gpu-load.gif --width 960 --state "$WEB_STATE" --reload 3
test -s evidence/gif/gpu-load.gif
```

### HOST · phase 6 · credit checkpoint

```bash
"$VASTAI" show user --raw
```

## 7 · Failover: kill 8002 และส่งเว็บ 30 รายการช่วงวินาที 32–45

ใช้ `N_F=max(1,floor(capacity_c3/2))` จาก summary. `run_failover.py` รับ `--n-users`, `--items` (alias `--images`), `--prompt`, `--key`, `--url`, `--output`, `--raw-output`; มัน stream 90 วินาทีและเรียก `fuser -k 8002/tcp` เมื่อครบ 30 วินาที. เริ่ม telemetry recording ให้ช่วงหลัง kill เห็น upstream 8002 down. ในหน้าต่างวินาที 32–45 ให้ส่งชุดเว็บ 30 รายการตาม ORDER ผ่าน UI ของ B เพื่อให้ telemetry มี traffic ขณะ down; จดเวลาเริ่ม/จบ.

```bash
# REMOTE · phase 7 · ตั้ง failover แล้วเริ่ม 90s run
echo failover > ~/hw/PHASE
cd ~/hw
N_F="$(python3 -c 'import json,math; d=json.load(open("results/serving/summary.json")); print(max(1,math.floor(d["capacity"].get("c3",0)/2)))')"
/root/hw/.venv/bin/python app/ai/loadgen/run_failover.py --n-users "$N_F" --items /root/hw/scratch/hidden_eval-b --prompt /root/hw/results/train/prompt.md --key "$AI_API_KEY" --url http://127.0.0.1:8080/v1/chat/completions --output /root/hw/results/serving/failover_timeline.json --raw-output /root/hw/results/serving/failover_raw.jsonl
test -s results/serving/failover_timeline.json && test -s results/serving/failover_raw.jsonl
```

```bash
# HOST · phase 7 · GIF เน้น telemetry หลัง kill; เริ่มพร้อม failover run แล้วตรวจภาพหน้าเว็บช่วง 32–45s
cd /workspace/cwn76-b/hw
python3 app/dashboard/record_gif.py --url http://127.0.0.1:3430/telemetry --seconds 25 --out evidence/gif/gpu-failover.gif --width 960 --state "$WEB_STATE" --reload 2
test -s evidence/gif/gpu-failover.gif
```

ตรวจ timeline `stop_utc` (ประมาณ T+30), request stream ใน `failover_raw.jsonl`, NGINX error log และ dashboard ที่แสดง GPU1 down. ผลหลัง kill เป็นพฤติกรรมจริงของ routing; อย่าสรุปว่าไม่มี error จนตรวจ log. ตรวจว่า 30 รายการเว็บถูกส่งระหว่าง T+32 ถึง T+45 และมี request IDs ใน NGINX access log.

### HOST · phase 7 · credit checkpoint

```bash
"$VASTAI" show user --raw
```

## 8 · Teardown, ffmpeg timelapse และ final push

หยุด capture หลัง eval เสร็จและยืนยัน train/eval เฟรมครบ. สร้าง MP4 ทั้งสองไฟล์ด้วย ffmpeg, จากนั้นเก็บ end JSON. รอ recorder graceful shutdown ด้วย SIGTERM และ `final_push=ok` ก่อน destroy.

```bash
# REMOTE · phase 8 · teardown phase และ timelapse
echo teardown > ~/hw/PHASE
cd ~/evidence/evidence/live/timelapse
ffmpeg -y -framerate 1 -start_number 1 -i frames/train_%04d.jpg -vf scale=1280:-2 -c:v libx264 -crf 28 -preset slow -pix_fmt yuv420p train.mp4
ffmpeg -y -framerate 1 -start_number 1 -i frames/eval_%04d.jpg -vf scale=1280:-2 -c:v libx264 -crf 28 -preset slow -pix_fmt yuv420p eval.mp4
ls -lh train.mp4 eval.mp4
test -s train.mp4 && test -s eval.mp4
```

```bash
# HOST · phase 8 · end JSON scrub และส่งขึ้น remote
"$VASTAI" show instance "$INSTANCE_ID" --raw > ../scratch/end_raw.json
python3 -c 'import json; p="../scratch/end_raw.json"; d=json.load(open(p)); [d.pop(k,None) for k in ("extra_env","jupyter_token","onstart","ssh_key")]; json.dump(d,open("../scratch/vast_instance_end.json","w"),indent=1)'
scp -i ~/.ssh/cwn76 -P "$PORT" ../scratch/vast_instance_end.json "root@$IP:~/vast_instance_end.json"
scp -i ~/.ssh/cwn76 -P "$PORT" "root@$IP:~/evidence/evidence/live/timelapse/train.mp4" "root@$IP:~/evidence/evidence/live/timelapse/eval.mp4" ../scratch/
```

```bash
# REMOTE · phase 8 · persist end record และปิด recorder แบบ graceful
cp ~/vast_instance_end.json ~/evidence/evidence/live/vast_instance_end.json
recorder_pid="$(pgrep -f '^python3 /root/recorder.py' | head -1)"
test -n "$recorder_pid"
kill -TERM "$recorder_pid"
for attempt in $(seq 1 60); do
  grep -q 'final_push=ok' ~/recorder.log && break
  sleep 2
done
grep -q 'final_push=ok' ~/recorder.log
tail -n 20 ~/recorder.log
```

ห้าม destroy จน recorder ปิดด้วย SIGTERM, log มี `final_push=ok`, heartbeat สุดท้ายอยู่ใน evidence-live และไฟล์ผลครบ. ดึงผล/weights กลับ:

```bash
# HOST · phase 8 · ดึง results และ weights แยก
cd /workspace/cwn76-b/hw
mkdir -p results ../scratch/weights-b
rsync -a --exclude 'train/weights/' -e "ssh -i $HOME/.ssh/cwn76 -p $PORT" "root@$IP:~/hw/results/" results/
scp -i ~/.ssh/cwn76 -P "$PORT" -r "root@$IP:~/hw/results/train/weights" ../scratch/weights-b/
```

Backcheck hashes และ cost/credit; บันทึก checkpoint ก่อน destroy. ปิด host capture, vast_shot, host_server, tunnel และเว็บเมื่อหลักฐานอยู่ครบ.

### HOST · phase 8 · credit checkpoint

```bash
"$VASTAI" show user --raw
```

## 9 · Destroy ทันทีและ backcheck mp4 ภายใน 60 นาที

### HOST · phase 9

```bash
cd /workspace/cwn76-b/hw
"$VASTAI" destroy instance "$INSTANCE_ID" -y
"$VASTAI" show instances | tee ../scratch/instances_empty.txt
"$VASTAI" show user --raw
```

ยืนยัน instance ว่างทันที. ภายใน 60 นาทีสร้าง `evidence/live/vast_backcheck.mp4` ≤60 วินาที, 1280×720: Billing แสดง label `hw-76b-g4jy8g`, Instances ว่าง, UTC clock และ nonce เห็นชัด; เบลอ email, balance/key. บันทึก `instances_empty.txt`, backcheck MP4 และค่าใช้จ่ายจริงใน evidence-live. ตรวจ instances ว่างซ้ำหลัง backcheck. รายงานยอดรวม ≤$1.20 (เงินสำรอง $0.30 ไม่แตะ).

### HOST · phase 9 · credit checkpoint

```bash
"$VASTAI" show user --raw
```

## ขัดแย้งกับสคริปต์ใน repository

- `setup_remote.sh` ใช้ `apt-get` (รัน root โดยไม่ใช้ sudo) และสร้าง venv ด้วย `--system-site-packages`, จากนั้นติดตั้ง `vllm` ผ่าน `uv pip`; การดึง torch/CUDA ซ้ำขึ้นกับ resolver/image และไม่มีการ pin torch ในสคริปต์. ต้องจับเวลาและตรวจ disk ตาม phase 2; ไม่แก้สคริปต์.
- `nginx.conf` มี `include /etc/nginx/hw_key.conf`, ซึ่งต้องมี bearer secret เพื่อให้ NGINX รับ auth. นโยบาย runbook ห้ามเขียน secret ลงไฟล์ แต่ไม่มี env-only auth hook ใน config/script ที่ให้มา. ต้องจัดการความขัดแย้งนี้ก่อนเปิด NGINX; ไม่แก้ config/สคริปต์ในงานนี้.
- `make_split.py` สร้าง `split.json` และ `DATA-CARD.md` เท่านั้น; ไม่มีการสร้าง `training.csv`. Runbook ประกอบ CSV 8,000 train + 800 val จาก index ใน split ด้วย inline Python.
- `nginx_c1.conf` กับ `nginx_c2.conf` เหมือนกันและ route ไป 8001 เท่านั้น. การต่าง c1/c2 มาจาก `serve.sh` (max-num-seqs 1 กับ 256), ไม่ใช่ NGINX.
- `run_eval.py` concurrency 4 คงที่ ไม่มี CLI option. บันทึกเฉพาะ flags ที่ parser รองรับ; ส่ง baseline/trained แยก 200 รายการผ่าน 8080.
- `loadgen.py` บน CSV จะข้ามแถวที่ split ไม่ใช่ val/validation แม้โค้ดเรียก `training.csv`; load set จึงเป็น validation 800 แถว ไม่ใช่ train 8,000 แถว.
- `run_failover.py` kill 8002 ที่ T+30 และจบ T+90; ไม่มี hook/flag ให้สร้างเว็บ traffic 30 รายการที่ T+32–45. ต้องส่งเว็บจาก HOST ด้วยตนเองตามเวลาที่ระบุและตรวจ timeline/log.
- `dashboard/agent.py` คาดไฟล์ `val_predictions.jsonl` 800 แถวด้วย แต่ run_eval validation ไม่ได้ใช้ในขั้น hidden B; telemetry อาจแสดงไฟล์ val เป็น missing/0.
- ไม่พบ `recorder.py` ใน workspace ขณะจัดทำ runbook. ต้องตั้ง `RECORDER_SRC` ไปยังไฟล์ที่มี hash ที่กำหนดและยืนยันก่อนเช่า; ห้ามแก้/สร้างทดแทนไฟล์.
- ไม่พบสคริปต์ `web_batch.py` หรือ `e2e_report.py` ใน `app/ai` ของ B; ขั้น E2E และ failover web batch ต้องทำผ่านเว็บ B และตรวจผลที่ได้จริง.

## บทเรียนจากการรันจริง (21 ธ.ค. · แทร็ก B)

- หลัง `setup_remote.sh`: `uv pip install -U brotli` (brotli เก่าชน httpx2 ทำให้ huggingface_hub ดาวน์โหลดล้ม `process() takes no keyword arguments`) · `apt-get install -y gcc g++ python3-dev` (triton ต้องมี C compiler ก่อนเทรน)
- เทรน LoRA ใช้ `CUDA_VISIBLE_DEVICES=0` (หลาย GPU ทำให้ batch เป็น 2 และ triton พังข้ามอุปกรณ์) · `split.json` เป็น list ของ dict `{id, sha256}` ใช้ `item['id']`
- `fuser -k <port>/tcp` ฆ่าได้แค่ API server ของ vLLM · EngineCore ที่เป็นลูกยังถือ GPU memory → ก่อนเปลี่ยน config ต้อง `pkill -9 -f "VLLM::EngineCore"` ด้วย · `run_failover.py` ถูกแก้ให้ kill PID ทุกตัวบน GPU 1
- eval ระหว่างเทรนใช้ 100 แถว val ทุก 100 step (ทั้ง 800 แถวใช้ ~60 วิต่อครั้ง)
- เว็บ batch ช่วง failover ต้องส่งหลัง kill (วินาที 32–45) · GIF ครั้งแรกส่งทันก่อน kill จึงอัดซ้ำหลัง kill (8002 ยัง down)
