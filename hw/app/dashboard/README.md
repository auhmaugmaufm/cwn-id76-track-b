# SupportTriage GPU dashboard

บนเครื่องเช่า: `cd ~/hw && HW_ROOT=~/hw /root/hw/.venv/bin/uvicorn app.dashboard.agent:app --host 127.0.0.1 --port 9000`

บนเครื่องเรา เปิด SSH tunnel `-L 19000:127.0.0.1:9000`; จาก `hw/` รัน `python3 app/dashboard/host_server.py --vast-dir results/dashboard/vast` และ `python3 app/dashboard/vast_shot.py --state /path/to/vast-state.json --vast-dir results/dashboard/vast`. หน้าอยู่ที่ `http://127.0.0.1:9001/`. ใช้ `capture.py --prefix train|eval|serve` สำหรับภาพตามช่วง และ `record_gif.py --reload 5` สำหรับบันทึก GIF ที่หน้า telemetry เปลี่ยนเนื้อหาเป็นระยะ.
