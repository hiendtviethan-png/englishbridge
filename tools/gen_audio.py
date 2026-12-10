"""Tạo file MP3 giọng đọc cho mọi câu trong data.js (chạy lại khi sửa nội dung).

Cách chạy (từ thư mục dự án):  python tools/gen_audio.py
Tên file = FNV-1a 32 bit của "<giọng>|<câu>", trùng với hàm fnv() trong app.js.
"""
import asyncio, json, re, sys
from pathlib import Path

import edge_tts
import json5

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "audio"
RATE = "-8%"  # đọc chậm hơn chuẩn một chút cho người học

VOICES = {"T": "en-US-AvaNeural", "S": "en-US-AndrewNeural",
          "B": "en-US-AnaNeural", "G": "en-GB-MaisieNeural"}
PARENT = {"mom": "en-US-MichelleNeural", "dad": "en-US-GuyNeural"}
# câu cố định trong app.js (nút "Nghe thử")
EXTRA = [("T", "Good morning, class! How are you today?"), ("B", "Good morning, {P}! I'm still sleepy.")]


def fnv(s: str) -> str:
    h = 0x811C9DC5
    for b in s.encode("utf-8"):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


def clean(t: str) -> str:
    return re.sub(r'[“”"]', "", t).strip()


def load_lessons():
    src = (ROOT / "data.js").read_text(encoding="utf-8")
    body = src[src.index("["): src.rindex("]") + 1]
    return json5.loads(body)


def jobs():
    items = {}
    def add(spk, text):
        for parent in ("mom", "dad"):
            if parent == "dad" and "{P}" not in text and spk != "P":
                continue
            t = clean(text.replace("{P}", "Dad" if parent == "dad" else "Mom"))
            voice = PARENT[parent] if spk == "P" else VOICES.get(spk, VOICES["T"])
            items[fnv(f"{voice}|{t}")] = (voice, t)
    for les in load_lessons():
        for spk, en, _ in les["school"] + les["home"]:
            add(spk, en)
        for en, _ in les["phrases"]:
            add("T", en)
    for spk, en in EXTRA:
        add(spk, en)
    return items


async def make(h, voice, text, sem):
    path = OUT / f"{h}.mp3"
    if path.exists() and path.stat().st_size > 0:
        return "skip"
    async with sem:
        for attempt in range(4):
            try:
                await edge_tts.Communicate(text, voice, rate=RATE).save(str(path))
                return "new"
            except Exception as e:  # mạng chập chờn: thử lại
                if attempt == 3:
                    print("FAILED", voice, text.encode("ascii", "replace").decode(), e, file=sys.stderr)
                    return "fail"
                await asyncio.sleep(2 + attempt * 2)


async def main():
    OUT.mkdir(exist_ok=True)
    items = jobs()
    sem = asyncio.Semaphore(6)
    res = await asyncio.gather(*(make(h, v, t, sem) for h, (v, t) in items.items()))
    ok = sorted(h for h, r in zip(items, res) if r != "fail")
    (OUT / "index.json").write_text(json.dumps(ok), encoding="utf-8")
    # xóa file cũ không còn dùng
    keep = set(ok)
    for f in OUT.glob("*.mp3"):
        if f.stem not in keep:
            f.unlink()
    print(f"total {len(items)} | new {res.count('new')} | existing {res.count('skip')} | failed {res.count('fail')}")


if __name__ == "__main__":
    asyncio.run(main())
