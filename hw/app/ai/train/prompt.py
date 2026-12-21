from pathlib import Path

PROMPT_PATH = Path(__file__).with_name("prompt.md")
SYSTEM_PROMPT = PROMPT_PATH.read_text(encoding="utf-8").strip()


def messages(text):
    return [{"role": "system", "content": SYSTEM_PROMPT}, {"role": "user", "content": text}]
