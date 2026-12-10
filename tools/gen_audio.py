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
    for t in kids_texts():
        add("T", t)
    return items


def fill_q(q, a):
    """Giống fillQ() trong kids.js."""
    s = re.sub(r"_{2,}", lambda m: a, q, count=1)
    s = re.sub(r"\s*\([^)]*[^\x00-\x7F][^)]*\)", "", s)
    return re.sub(r"\s+", " ", s).strip()


def full_of(e):
    """Giống fullOf() trong kids.js."""
    if e.get("full"):
        return e["full"]
    if e["t"] == "mcq" and "=" not in e["q"]:
        return fill_q(e["q"], e["o"][e["a"]])
    if e["t"] == "fill":
        return fill_q(e["q"], e["a"])
    if e["t"] in ("order", "build"):
        return e["a"]
    return ""


def kids_texts():
    p = ROOT / "kids_data.js"
    if not p.exists():
        return []
    src = p.read_text(encoding="utf-8")
    data = json.loads(src[src.index("=") + 1: src.rindex(";")])
    out = []
    for units in data.values():
        for u in units:
            out += [w[0] for w in u.get("words", [])]
            out += [x[0] for x in u.get("wex", {}).values()]
            out += [x[0] for x in u.get("story", [])]
            out += [x[0] for p_ in u.get("points", []) for x in p_["ex"]]
            out += [r[2] for r in u.get("table", [])]
            for e in u["ex"]:
                out.append(e["q"] if e["t"] == "tf" else full_of(e))
    return [t for t in out if t]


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
