"""Trích ngữ pháp + bài tập + lời giải từ 2 file PDF Global Success (lớp 3, lớp 7),
ghép với từ vựng/đoạn văn tự soạn (tools/kids_extra.json5) -> kids_data.js

Chạy: python tools/build_kids.py "<pdf lớp 3>" "<pdf lớp 7>"
"""
import json, re, sys
from pathlib import Path

import json5
import pypdf

ROOT = Path(__file__).resolve().parent.parent
FOOT = re.compile(r"^Ngữ pháp trọng điểm & Bài tập .*\|\s*\d+\s*$")


def pdf_lines(path):
    out = []
    for p in pypdf.PdfReader(path).pages:
        for ln in (p.extract_text() or "").split("\n"):
            if FOOT.match(ln.strip()):
                continue
            out.append(ln.rstrip())
    return out


def join_wrapped(lines):
    """Nối các dòng bị ngắt giữa chừng (dòng sau bắt đầu bằng chữ thường / tiếp nối)."""
    res = []
    for ln in lines:
        s = ln.strip()
        if not s:
            continue
        if res and (res[-1].endswith((" ", "+", "/", ",", "–", "-", "(")) or (s[0].islower() and not s.startswith(("a.", "b.", "c.")))):
            res[-1] = res[-1].rstrip() + " " + s
        else:
            res.append(s)
    return res


def clean(s):
    return re.sub(r"\s+", " ", s).strip()


# ---------------------------------------------------------------- LỚP 3
def parse_g3(path):
    L = pdf_lines(path)
    text = "\n".join(L)
    key_start = text.index("ĐÁP ÁN")
    body, key = text[:key_start], text[key_start:]
    units = []
    chunks = re.split(r"UNIT (\d+)\s+·\s+NGỮ PHÁP TRỌNG ĐIỂM", body)[1:]
    keys = re.split(r"\nUnit (\d+) – [^\n]*\n", key)[1:]
    keymap = {int(keys[i]): keys[i + 1] for i in range(0, len(keys), 2)}
    for i in range(0, len(chunks), 2):
        n, chunk = int(chunks[i]), chunks[i + 1]
        g, ex = chunk.split("BÀI TẬP", 1)
        glines = [l for l in g.split("\n") if l.strip()]
        title, vi = glines[0].strip(), glines[1].strip()
        points, vocab_raw, notes = [], "", []
        cur = None
        mode = None
        for ln in glines[2:]:
            s = ln.strip()
            m = re.match(r"^(.*?)([①②③④⑤])$", s)
            if m and ln.startswith("  ") and not s.startswith("▸"):
                cur = {"title": m.group(1).strip(), "pattern": "", "meaning": "", "ex": []}
                points.append(cur); mode = "pat"; continue
            if s.startswith("Từ vựng trọng tâm:"):
                vocab_raw = s.split(":", 1)[1].strip(); mode = "voc"; continue
            if s.startswith("Ghi nhớ:"):
                notes.append(s.split(":", 1)[1].strip()); mode = "note"; continue
            if s.startswith("▸") and cur:
                parts = re.split(r"\s{3,}", s[1:].strip(), maxsplit=1)
                cur["ex"].append([clean(parts[0]), clean(parts[1]) if len(parts) > 1 else ""]); mode = "ex"; continue
            if s.startswith("→") and cur:
                cur["meaning"] = s[1:].strip(); mode = "mean"; continue
            if mode == "pat" and cur:
                cur["pattern"] = clean(cur["pattern"] + " " + s); continue
            if mode == "voc":
                vocab_raw = clean(vocab_raw + " " + s); continue
            if mode == "note":
                notes[-1] = clean(notes[-1] + " " + s); continue
            if mode == "mean" and cur:
                cur["meaning"] = clean(cur["meaning"] + " " + s); continue
            if mode == "ex" and cur and cur["ex"]:
                cur["ex"][-1][1] = clean(cur["ex"][-1][1] + " " + s)
        # bài tập
        k = keymap[n]
        ka = dict(re.findall(r"(\d+)-([abc])", k))
        kb = dict(re.findall(r"(\d+)\.\s+([^\d]+?)(?=\s{2,}\d+\.|\s*C:|\n|$)", k.split("B:", 1)[1].split("C:", 1)[0]))
        kc = dict(re.findall(r"(\d+)\.\s+(.+?)(?=\s{3,}\d+\.|\n|$)", k.split("C:", 1)[1]))
        exs = []
        secA = ex.split("A.", 1)[1].split("\nB.", 1)[0]
        for m in re.finditer(r"\n(\d)\.\s+(.+?)\na\.\s+(.+?)\s+b\.\s+(.+?)\s+c\.\s+(.+?)(?=\n)", secA + "\n"):
            q, opts = clean(m.group(2)), [clean(m.group(3)), clean(m.group(4)), clean(m.group(5))]
            exs.append({"t": "mcq", "q": q, "o": opts, "a": "abc".index(ka[m.group(1)])})
        secB = ex.split("\nB.", 1)[1].split("\nC.", 1)[0]
        bl = [l for l in secB.split("\n") if l.strip()]
        box = bl[1].split()
        # cụm 2 từ trong khung (vd: next to, music room) -> dựa vào đáp án
        answers = [clean(kb[str(i)]) for i in (5, 6, 7)]
        box = merge_box(box, answers)
        for l in bl[2:]:
            m = re.match(r"(\d+)\.\s+(.+)", l.strip())
            if m and m.group(1) in ("5", "6", "7"):
                exs.append({"t": "fill", "q": clean(m.group(2)), "box": box, "a": clean(kb[m.group(1)])})
        secC = ex.split("\nC.", 1)[1]
        for m in re.finditer(r"\n(\d+)\.\s+(.+?)\n", secC):
            if m.group(1) in ("8", "9", "10"):
                exs.append({"t": "order", "parts": [clean(p) for p in m.group(2).split("/")], "a": clean(kc[m.group(1)])})
        units.append({"n": n, "title": title, "vi": vi, "points": points, "vocabRaw": vocab_raw, "notes": notes, "ex": exs})
    return units


def merge_box(words, answers):
    out, i = [], 0
    multi = [a for a in answers if " " in a]
    while i < len(words):
        two = " ".join(words[i:i + 2])
        if two in multi:
            out.append(two); i += 2
        else:
            out.append(words[i]); i += 1
    return out


# ---------------------------------------------------------------- LỚP 7
ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"]


def parse_g7(path):
    L = pdf_lines(path)
    text = "\n".join(L)
    sol_at = text.index("HƯỚNG DẪN GIẢI CHI TIẾT")
    body, sol = text[:sol_at], text[sol_at:]
    units = []
    chunks = re.split(r"UNIT (\d+)\s+·\s+NGỮ PHÁP TRỌNG ĐIỂM", body)[1:]
    sols = re.split(r"HƯỚNG DẪN GIẢI CHI TIẾT\nUnit (\d+) – [^\n]*\n", sol)[1:]
    solmap = {int(sols[i]): sols[i + 1] for i in range(0, len(sols), 2)}
    for i in range(0, len(chunks), 2):
        n, chunk = int(chunks[i]), chunks[i + 1]
        g, ex = chunk.split("BÀI TẬP", 1)
        glines = [l for l in g.split("\n") if l.strip()]
        title, vi, gname = glines[0].strip(), glines[1].strip(), glines[2].strip()
        bullets, notes = [], []
        mode = None
        for ln in glines[3:]:
            s = ln.strip()
            if s.startswith("▸"):
                bullets.append(clean(s[1:])); mode = "b"
            elif s.startswith("Lưu ý:"):
                notes.append(clean(s.split(":", 1)[1])); mode = "n"
            elif mode == "b":
                bullets[-1] = clean(bullets[-1] + " " + s)
            elif mode == "n":
                notes[-1] = clean(notes[-1] + " " + s)
        S = solmap[n]
        traps = []
        tm = re.search(r"KIẾN THỨC THEN CHỐT & BẪY THƯỜNG GẶP\n(.*?)\nCách đọc lời giải", S, re.S)
        if tm:
            for s in tm.group(1).split("\n"):
                s = fix_x(s.strip())
                if s.startswith("▸"):
                    traps.append(clean(s[1:]).replace("( ", "("))
                elif traps:
                    traps[-1] = clean(traps[-1] + " " + s)
        units.append({"n": n, "title": title, "vi": vi, "gname": gname, "bullets": bullets, "notes": notes,
                      "traps": traps, "ex": parse_g7_ex(n, ex, S)})
    return units


def fix_x(s):
    """PDF đẩy các dấu ✗ xuống cuối dòng; đặt lại vào chỗ hai dấu cách (trước từ sai)."""
    m = re.search(r"[✗\s]+$", s)
    n = m.group(0).count("✗") if m else 0
    if not n:
        return s
    s = s[:m.start()]
    for _ in range(n):
        s = s.replace("  ", " ✗", 1)
    return s


def items(block):
    """Tách các câu đánh số trong một khối -> {số: văn bản}"""
    out, cur = {}, None
    for ln in block.split("\n"):
        s = ln.strip()
        m = re.match(r"^(\d{1,2})\.\s*(.*)$", s)
        if m and 1 <= int(m.group(1)) <= 55 and (cur is None or int(m.group(1)) > cur):
            cur = int(m.group(1)); out[cur] = m.group(2)
        elif cur is not None and s:
            out[cur] += "\n" + s
    return out


def sol_items(S):
    out, cur = {}, None
    for ln in S.split("\n"):
        s = ln.strip()
        m = re.match(r"^(\d{1,2})\.\s+(.*)$", s)
        if m and 1 <= int(m.group(1)) <= 55 and (cur is None or int(m.group(1)) == abs(cur) + 1):
            cur = int(m.group(1)); out[cur] = [m.group(2)]
        elif re.match(r"^(I|II|III|IV|V|VI|VII|VIII|IX)\. ", s) or s.startswith("HƯỚNG DẪN"):
            cur = None if not out else -max(out)  # dừng nối dòng cho đến câu đánh số kế tiếp
        elif cur is not None and cur > 0 and s:
            out[cur].append(s)
    return out


def field(lines, name):
    buf, on = [], False
    for l in lines:
        if re.match(r"^(Dịch|Giải thích|Công thức|Trật tự câu|Dẫn chứng|Phiên âm|Câu đúng):", l):
            on = l.startswith(name + ":")
            if on:
                buf.append(l.split(":", 1)[1].strip())
            continue
        if on:
            buf.append(l)
    return clean(" ".join(buf))


def parse_g7_ex(n, ex, S):
    secs = re.split(r"\n(I|II|III|IV|V|VI|VII|VIII|IX)\. ", "\n" + ex)
    sec = {secs[i]: secs[i + 1] for i in range(1, len(secs), 2)}
    sol = sol_items(S)
    out = []
    # I. trắc nghiệm
    for num, t in items(sec["I"].split("\n", 1)[1]).items():
        t = t.replace("\n", " ")
        m = re.match(r"(.*?)\s*A\.\s*(.*?)\s+B\.\s*(.*?)\s+C\.\s*(.*?)\s+D\.\s*(.*)$", t)
        if not m or num not in sol:
            continue
        head = sol[num][0]
        am = re.match(r"\[([A-D])\]\s+(.*)", head)
        out.append({"t": "mcq", "id": num, "q": clean(m.group(1)), "o": [clean(m.group(k)) for k in range(2, 6)],
                    "a": "ABCD".index(am.group(1)), "full": clean(am.group(2)) if am else "",
                    "vi": field(sol[num], "Dịch"), "why": field(sol[num], "Giải thích")})
    # II. cho dạng đúng -> gõ đáp án
    for num, t in items(sec["II"].split("\n", 1)[1]).items():
        if num not in sol:
            continue
        q = clean(t.replace("\n", " "))
        full = clean(sol[num][0])
        bl = blanks_of(q, full)
        if bl is None:
            print("WARN blanks", n, num, file=sys.stderr)
        out.append({"t": "type", "id": num, "q": q, "full": re.sub(r"\s*\(không[^)]*\)", "", full),
                    "a": " … ".join(bl) if bl else blank_answer(q, full), "bl": bl or [blank_answer(q, full)],
                    "vi": field(sol[num], "Dịch"), "why": field(sol[num], "Giải thích")})
    # III. tìm lỗi sai
    for num, t in items(sec["III"].split("\n", 1)[1]).items():
        if num not in sol:
            continue
        q = clean(t.split("Lỗi sai:")[0].replace("\n", " "))
        head = sol[num][0]
        m = re.match(r"Lỗi ([A-D]):\s*(.*?)\s*→\s*(.*)", head)
        if not m:
            continue
        out.append({"t": "err", "id": num, "q": q, "a": "ABCD".index(m.group(1)), "wrong": clean(m.group(2)),
                    "fix": clean(m.group(3)), "full": field(sol[num], "Câu đúng"),
                    "vi": field(sol[num], "Dịch"), "why": field(sol[num], "Giải thích")})
    # IV. viết lại câu
    for num, t in items(sec["IV"].split("\n", 1)[1]).items():
        if num not in sol:
            continue
        parts = [clean(x) for x in t.split("\n") if x.strip()]
        orig = parts[0]
        start = clean(" ".join(parts[1:]).replace("→", "").replace("_", "")).strip()
        full = ""
        for l in sol[num]:
            if l.startswith("→"):
                full = clean(l[1:]); break
        out.append({"t": "rewrite", "id": num, "q": orig, "start": start, "full": full,
                    "a": full[len(start):].strip() if full.lower().startswith(start.lower()) else full,
                    "vi": field(sol[num], "Dịch"), "why": field(sol[num], "Công thức")})
    # V. sắp xếp câu
    for num, t in items(sec["V"].split("\n", 1)[1]).items():
        if num not in sol:
            continue
        full = next((clean(l[1:]) for l in sol[num] if l.startswith("→")), "")
        out.append({"t": "order", "id": num, "parts": [clean(p) for p in t.split("\n")[0].split("/")], "a": full,
                    "vi": field(sol[num], "Dịch"), "why": field(sol[num], "Trật tự câu")})
    # VI. điền từ vào đoạn văn + VII đúng/sai
    vi_block = sec["VI"].split("\n", 1)[1]
    vl = [l for l in vi_block.split("\n") if l.strip()]
    box = vl[0].split()
    para = clean(" ".join(vl[1:]))
    pm = re.search(r"VI\. Điền từ vào đoạn văn.*?\n(.*?)\nDịch:(.*?)\n(27\..*?)Từ không dùng đến:\s*(\S+)", S, re.S)
    answers, hints, pvi, unused = {}, {}, "", ""
    if pm:
        pvi = clean(pm.group(2))
        for m in re.finditer(r"(\d{2})\.\s+(.+?)\s+–\s+(.+?)(?=\n\d{2}\.\s|\Z)", pm.group(3), re.S):
            answers[m.group(1)] = clean(m.group(2)); hints[m.group(1)] = clean(m.group(3))
        unused = pm.group(4)
    out.append({"t": "para", "id": 27, "text": para, "box": box, "ans": answers, "hints": hints, "vi": pvi})
    for num, t in items(sec["VII"].split("\n", 1)[1]).items():
        if num not in sol:
            continue
        head = sol[num][0]
        m = re.match(r"(TRUE|FALSE)\s+(.*)", head)
        if not m:
            continue
        out.append({"t": "tf", "id": num, "q": clean(t.split("PHÁT ÂM")[0].replace("_", "")), "a": m.group(1) == "TRUE",
                    "vi": field(sol[num], "Dịch"), "why": field(sol[num], "Dẫn chứng")})
    # IX. viết câu từ gợi ý
    for num, t in items(sec["IX"].split("\n", 1)[1]).items():
        if num not in sol:
            continue
        full = next((clean(l[1:]) for l in sol[num] if l.startswith("→")), "")
        out.append({"t": "build", "id": num, "cue": clean(t.split("\n")[0]), "a": full,
                    "vi": field(sol[num], "Dịch"), "why": field(sol[num], "Giải thích")})
    return out


def blanks_of(q, full):
    """Tách từng chỗ trống: ghép các đoạn cố định của câu hỏi thành regex rồi lấy phần ở giữa."""
    segs = [re.sub(r"\([^)]*\)", " ", s).strip() for s in re.split(r"_{3,}", q)]
    full2 = re.sub(r"\s*\(không[^)]*\)", "", full).strip()
    pat = r"\s*(.*?)\s*".join(re.escape(s).replace(r"\ ", r"\s+") for s in segs)
    m = re.fullmatch(pat, full2, re.I)
    if not m:
        return None
    return [g if g else "Ø" for g in m.groups()]


def blank_answer(q, full):
    """Lấy phần chữ điền vào chỗ trống: so tiền tố/hậu tố giữa câu hỏi và câu đầy đủ."""
    qw = re.sub(r"\([^)]*\)", " ", q).replace("_", " ").split()
    fw = full.split()
    i = 0
    while i < len(qw) and i < len(fw) and qw[i] == fw[i]:
        i += 1
    j = 0
    while j < len(qw) - i and j < len(fw) - i and qw[-1 - j] == fw[-1 - j]:
        j += 1
    return " ".join(fw[i:len(fw) - j])


def main():
    g3 = parse_g3(sys.argv[1])
    g7 = parse_g7(sys.argv[2])
    extra = json5.loads((ROOT / "tools" / "kids_extra.json5").read_text(encoding="utf-8")) \
        if (ROOT / "tools" / "kids_extra.json5").exists() else {}
    wex = json5.loads((ROOT / "tools" / "kids_wex.json5").read_text(encoding="utf-8"))
    for grade, units in (("g3", g3), ("g7", g7)):
        for u in units:
            e = extra.get(grade, {}).get(str(u["n"]), {})
            u.update(e)
            u["wex"] = wex.get(grade, {}).get(str(u["n"]), {})
    data = {"g3": g3, "g7": g7}
    js = "/* Sinh tự động bởi tools/build_kids.py – không sửa tay */\nwindow.KIDS = " + json.dumps(data, ensure_ascii=False) + ";\n"
    (ROOT / "kids_data.js").write_text(js, encoding="utf-8")
    stats = {g: [(u["n"], len(u["ex"]), len(u.get("words", []))) for u in data[g]] for g in data}
    print(json.dumps(stats))


if __name__ == "__main__":
    main()
