import requests
from django.conf import settings

GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"

SYSTEM_PROMPT = (
    "You are an expert Python developer. "
    "Fix the given task in the given files. "
    "Return ONLY a unified diff in git diff format. "
    "Include at least 3 unchanged context lines before "
    "every change, and any unchanged lines after it, "
    "so the hunk can be located. "
    "The hunk header line numbers must match the actual "
    "file: the first context line is where the hunk "
    "starts in the file. "
    "Example format:\n"
    "--- a/README.md\n"
    "+++ b/README.md\n"
    "@@ -1,3 +1,4 @@\n"
    " line one\n"
    " line two\n"
    " line three\n"
    "+new line\n"
    "No explanations, no markdown fences, no extra text. "
    "Do not change unrelated code."
)

TEST_SYSTEM_PROMPT = (
    "You are an expert Python developer. "
    "Write a pytest test file that checks the expected "
    "behaviour described in the task. "
    "Use ONLY the Python standard library. "
    "Return ONLY the Python test code. "
    "No explanations, no markdown fences, no extra text. "
    "Test the behaviour the task asks for, "
    "not the current code."
)


def build_prompt(task_text, files):
    parts = [f"Task: {task_text}"]
    for file in files:
        parts.append(f"---{file['path']}---")
        parts.append(file["content"].rstrip("\n"))
    parts.append("Return Only the unified diff for the fix.")
    return "\n".join(parts)


def build_test_prompt(task_text, files):
    parts = [f"Task: {task_text}\n"]
    for file in files:
        parts.append(f"---{file['path']}---\n")
        parts.append(f"{file['content']}\n")
    repo_paths = ", ".join(file["path"] for file in files)
    parts.append(
        "Note: This test file will be saved in tests/ and pytest runs from "
        "the repository root (which is on sys.path)."
    )
    if repo_paths:
        parts.append(
            f"Exact files relative to the repository root: {repo_paths}."
        )
    parts.append(
        "Prefer plain imports from the repository root using the exact "
        "module name shown above (e.g. `from <module> import ...`). "
        "If you build a file path for open() or importlib, resolve it from "
        "the repository root via "
        'os.path.join(os.path.dirname(__file__), "..", "<exact_path>"), '
        "never os.path.dirname(__file__) alone. "
        "Use the exact filenames shown above without altering them."
    )
    parts.append("Return only the pytest test file for this task.")
    return "\n".join(parts)


def _normalize_diff_path(raw_path):
    cleaned = raw_path.strip().strip('"')
    if cleaned.startswith("a/") or cleaned.startswith("b/"):
        cleaned = cleaned[2:]
    return cleaned.replace("\\", "/").lstrip("./")


def _extract_diff_path(header_line):
    raw = header_line[4:].split("\t", 1)[0].strip().strip('"')
    if raw == "/dev/null":
        return None
    return _normalize_diff_path(raw)


def _match_sequence(file_lines, seq, start_idx, end_idx, normalize=False):
    seq_len = len(seq)
    target = [item.strip() for item in seq] if normalize else seq
    for pos in range(start_idx, end_idx):
        end = pos + seq_len
        window = file_lines[pos:end]
        if normalize:
            window = [item.strip() for item in window]
        if window == target:
            return pos + 1
    return None


def _find_hunk_start(file_lines, old_seq, search_from=0):
    if not old_seq:
        return 0 if not file_lines else None
    seq_len = len(old_seq)
    max_start = len(file_lines) - seq_len + 1
    if max_start <= 0:
        return None
    ranges = (
        (search_from, max_start),
        (0, min(search_from, max_start)),
    )
    has_text = any(item.strip() for item in old_seq)
    modes = (False, True) if has_text else (False,)
    for normalize in modes:
        for start_idx, end_idx in ranges:
            if start_idx < end_idx:
                match = _match_sequence(
                    file_lines,
                    old_seq,
                    start_idx,
                    end_idx,
                    normalize=normalize,
                )
                if match is not None:
                    return match
    return None


def _scan_bare_hunk(lines, index):
    old_count = 0
    new_count = 0
    old_seq = []
    look = index + 1
    while look < len(lines):
        body = lines[look]
        if body.startswith("diff --git"):
            break
        if body.startswith("--- ") or body.startswith("+++ "):
            break
        if body.startswith("@@"):
            break
        if body.startswith("\\"):
            look += 1
            continue
        if body.startswith("-"):
            old_count += 1
            old_seq.append(body[1:].rstrip("\r"))
        elif body.startswith("+"):
            new_count += 1
        elif body.startswith(" "):
            old_count += 1
            new_count += 1
            old_seq.append(body[1:].rstrip("\r"))
        elif body == "":
            if look == len(lines) - 1:
                break
            old_count += 1
            new_count += 1
            old_seq.append("")
        else:
            break
        look += 1
    return old_count, new_count, old_seq


def _fix_bare_headers(diff, files=None):
    file_lines_map = {}
    for item in files or []:
        norm = _normalize_diff_path(item["path"])
        file_lines_map[norm] = item["content"].splitlines()

    lines = diff.split("\n")
    fixed = []
    current_path = None
    is_new_file = False
    last_end_idx = 0
    delta = 0

    for index, line in enumerate(lines):
        if line.startswith("diff --git "):
            tokens = line.split()
            if len(tokens) >= 4:
                current_path = _normalize_diff_path(tokens[2])
            is_new_file = False
            last_end_idx = 0
            delta = 0
            fixed.append(line)
            continue
        if line.startswith("--- "):
            old_path = _extract_diff_path(line)
            if old_path is not None:
                current_path = old_path
                is_new_file = False
            else:
                is_new_file = True
            last_end_idx = 0
            delta = 0
            fixed.append(line)
            continue
        if line.startswith("+++ "):
            new_path = _extract_diff_path(line)
            if current_path is None and new_path is not None:
                current_path = new_path
            fixed.append(line)
            continue
        if line.strip() == "@@":
            old_count, new_count, old_seq = _scan_bare_hunk(lines, index)
            if is_new_file:
                old_start = 0
            elif current_path is not None and current_path in file_lines_map:
                old_start = _find_hunk_start(
                    file_lines_map[current_path],
                    old_seq,
                    search_from=last_end_idx,
                )
            else:
                old_start = None
            if old_start is None:
                fixed.append(line)
                continue
            if old_start == 0:
                new_start = 1 if new_count > 0 else 0
                last_end_idx = 0
            else:
                new_start = old_start + delta
                if new_count == 0 and new_start > 0:
                    new_start -= 1
                last_end_idx = old_start - 1 + old_count
            delta += new_count - old_count
            fixed.append(
                f"@@ -{old_start},{old_count} +{new_start},{new_count} @@"
            )
            continue
        fixed.append(line)
    return "\n".join(fixed)


def extract_diff(content, files=None):
    start = content.find("diff --git")
    if start == -1:
        start = content.find("---")
    if start == -1:
        raise ValueError("No diff found in Groq response.")
    diff = content[start:].strip()
    diff = _fix_bare_headers(diff, files=files)
    if any(line.strip() == "@@" for line in diff.split("\n")):
        raise ValueError(
            "Invalid diff: could not locate bare @@ hunk in target file."
        )
    if "@@ -" not in diff:
        raise ValueError(
            "Invalid diff: hunk header must be like " "@@ -1 +1 @@."
        )
    lines = diff.split("\n")
    in_hunk = False
    for number, line in enumerate(lines, start=1):
        if line.startswith("@@ "):
            in_hunk = True
        elif line.startswith("diff --git"):
            in_hunk = False
        elif line.startswith("--- ") or line.startswith("+++ "):
            continue
        elif line.startswith("```"):
            continue
        elif in_hunk and line and line[0] not in " +-\\":
            raise ValueError(
                "Invalid diff: line " + str(number) + " "
                "must start with + or -: " + line
            )
    return diff + "\n"


def extract_test_code(content):
    lines = content.strip().splitlines()
    while lines and not lines[-1].strip():
        lines.pop()
    while lines and lines[-1].strip().startswith("```"):
        lines.pop()
    test_line = next(
        (idx for idx, line in enumerate(lines) if "def test_" in line),
        None,
    )
    open_idx = next(
        (
            idx
            for idx, line in enumerate(lines)
            if line.strip().startswith("```")
        ),
        None,
    )
    if open_idx is not None and (
        test_line is None or open_idx < test_line
    ):
        start = open_idx + 1
        close_idx = next(
            (
                idx
                for idx in range(start, len(lines))
                if lines[idx].strip().startswith("```")
            ),
            len(lines),
        )
        lines = lines[start:close_idx]
    elif open_idx is not None:
        lines = lines[:open_idx]
    code = "\n".join(lines).strip()
    if "def test_" not in code:
        raise ValueError("No test found in Groq response.")
    return code + "\n"


def ask_groq(task_text, files, model="openai/gpt-oss-120b"):
    headers = {
        "Authorization": f"Bearer {settings.GROQ_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {
                "role": "user",
                "content": build_prompt(task_text, files),
            },
        ],
        "temperature": 0.2,
    }
    response = requests.post(
        GROQ_API_URL,
        headers=headers,
        json=payload,
        timeout=120,
    )
    response.raise_for_status()
    data = response.json()
    content = data["choices"][0]["message"]["content"]
    usage = data.get("usage", {})
    return {
        "diff": extract_diff(content, files=files),
        "model": model,
        "input_tokens": usage.get("prompt_tokens", 0),
        "output_tokens": usage.get("completion_tokens", 0),
    }


def generate_tests(task_text, files, model="openai/gpt-oss-120b"):
    headers = {
        "Authorization": f"Bearer {settings.GROQ_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": TEST_SYSTEM_PROMPT},
            {
                "role": "user",
                "content": build_test_prompt(task_text, files),
            },
        ],
        "temperature": 0.2,
    }
    response = requests.post(
        GROQ_API_URL,
        headers=headers,
        json=payload,
        timeout=120,
    )
    response.raise_for_status()
    data = response.json()
    content = data["choices"][0]["message"]["content"]
    usage = data.get("usage", {})
    return {
        "test_code": extract_test_code(content),
        "model": model,
        "input_tokens": usage.get("prompt_tokens", 0),
        "output_tokens": usage.get("completion_tokens", 0),
    }
