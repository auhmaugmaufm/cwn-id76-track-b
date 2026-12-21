#!/usr/bin/env bash
set -euo pipefail
ROOT=${ROOT:-/root/hw}
PYTHON=${PYTHON:-$ROOT/.venv/bin/python}
MODEL=${MODEL:-Qwen/Qwen3-4B-Instruct-2507}
ADAPTER=${ADAPTER:-$ROOT/results/train/weights/adapter}
CONFIG=${1:-c3}
mkdir -p "$ROOT/results/serving"
launch() {
  local gpu=$1 port=$2 seqs=$3 logfile=$4
  CUDA_VISIBLE_DEVICES="$gpu" nohup "$PYTHON" -m vllm.entrypoints.openai.api_server \
    --model "$MODEL" --served-model-name baseline --port "$port" --host 127.0.0.1 \
    --enable-lora --lora-modules "trained=$ADAPTER" \
    --max-num-seqs "$seqs" --gpu-memory-utilization 0.90 --max-model-len 2048 \
    >"$ROOT/results/serving/$logfile" 2>&1 < /dev/null &
  echo $! > "$ROOT/results/serving/vllm-$port.pid"
}
case "$CONFIG" in
  c1) launch 0 8001 1 vllm-8001.log ;;
  c2) launch 0 8001 256 vllm-8001.log ;;
  c3) launch 0 8001 256 vllm-8001.log; launch 1 8002 256 vllm-8002.log ;;
  *) echo "usage: $0 c1|c2|c3" >&2; exit 2 ;;
esac
