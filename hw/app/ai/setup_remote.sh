#!/usr/bin/env bash
set -euo pipefail
ROOT=${ROOT:-/root/hw}
PYTHON=${PYTHON:-python3}
mkdir -p "$ROOT/results/serving" "$ROOT/results/train" "$ROOT/data"
apt-get update
apt-get install -y nginx psmisc curl ffmpeg
"$PYTHON" -m venv --system-site-packages "$ROOT/.venv"
"$ROOT/.venv/bin/python" -m pip install --upgrade uv
"$ROOT/.venv/bin/uv" pip install --python "$ROOT/.venv/bin/python" \
  vllm peft trl transformers datasets accelerate bitsandbytes \
  fastapi uvicorn python-multipart requests pandas numpy matplotlib
if [[ -n "${HF_TOKEN:-}" ]]; then
  HF_TOKEN="$HF_TOKEN" "$ROOT/.venv/bin/python" -c 'import os; from datasets import load_dataset; ds=load_dataset("bitext/Bitext-customer-support-llm-chatbot-training-dataset", split="train", token=os.environ["HF_TOKEN"]); ds.to_csv("/root/hw/data/bitext.csv")'
  unset HF_TOKEN
else
  "$ROOT/.venv/bin/python" -c 'from datasets import load_dataset; ds=load_dataset("bitext/Bitext-customer-support-llm-chatbot-training-dataset", split="train"); ds.to_csv("/root/hw/data/bitext.csv")'
fi
