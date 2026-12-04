import ast
import json
import time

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

EDIT_SYSTEM_PROMPT = (
    "You are an expert Python developer. "
    "Implement the requested task in the repository. "
    "Respond ONLY with a valid JSON object matching this schema:\n"
    '{"edits": [{"path": "relative/path.py", '
    '"action": "create" | "replace" | "write" | "delete", '
    '"old_code": "exact snippet to replace (for replace)", '
    '"new_code": "replacement snippet (for replace)", '
    '"content": "full file content (for create or write)"}]}\n'
    "Rules:\n"
    "- Use 'create' with 'content' when adding a new file.\n"
    "- Use 'replace' with exact 'old_code' and 'new_code' for "
    "existing files (required for TRUNCATED files).\n"
    "- Use 'write' with full 'content' only for small, "
    "non-truncated existing files.\n"
    "- Never output unified diffs, markdown fences, or extra text."
)

PROFILE_STACKS = {
    "python": ("Python", "relative/path.py"),
    "django": ("Python and Django", "app/views.py"),
    "fastapi": ("Python and FastAPI", "app/main.py"),
    "react": ("JavaScript/TypeScript and React", "src/App.jsx"),
    "vue": ("JavaScript/TypeScript and Vue", "src/App.vue"),
    "angular": ("TypeScript and Angular", "src/app/app.ts"),
    "node": ("Node.js (JavaScript/TypeScript)", "src/index.js"),
}

TEST_PROMPT_SPECS = {
    "pytest": (
        "You are an expert Python developer. "
        "Write a pytest test file that checks the expected "
        "behaviour described in the task. "
        "Use pytest and existing project libraries (or the Python "
        "standard library when no external packages are needed). "
        "Test behaviour requested by the task, not the buggy code. "
        "Do NOT use @pytest.mark.asyncio or async def test_* unless "
        "pytest-asyncio is listed in the project dependencies; test async "
        "functions with asyncio.run(...) inside regular def test_* "
        "functions instead. "
        "Do NOT assert unrequested exact error wording or exact str(exc) "
        "equality unless the task explicitly specifies the exact text; "
        "prefer pytest.raises(ExpectedError) or minimal required substrings. "
        "Remember Pydantic v2 uses 'Extra inputs are not permitted' (not v1 "
        "'extra fields not permitted'). Never write mutually contradictory "
        "tests (e.g. expecting extra keys to pass in one test and fail on "
        "the same strict extra='forbid' model in another). "
        "Return ONLY the Python test code. "
        "No explanations, no markdown fences, no extra text.",
        "Return only the pytest test file for this task.",
    ),
    "django": (
        "You are an expert Python and Django developer. "
        "Write a Django test file using django.test.TestCase, "
        "rest_framework.test.APITestCase, or unittest.TestCase "
        "that checks the expected behaviour described in the task. "
        "Only reference models, views, URLs, and fields that exist "
        "in the repository or diff. "
        "Do NOT assert unrequested exact error strings unless explicitly "
        "required by the task. "
        "Return ONLY the Python test code. "
        "No explanations, no markdown fences, no extra text.",
        "Return only the Django test file for this task.",
    ),
    "vitest": (
        "You are an expert JavaScript/TypeScript developer. "
        "Write a Vitest test file using describe, it/test, and expect "
        "from 'vitest' that checks the expected behaviour described in "
        "the task. "
        "Only import packages present in package.json (if testing "
        "library/jsdom are not installed, test exported JS/JSX logic "
        "directly without DOM rendering). "
        "Do NOT assert unrequested exact error wording. "
        "Return ONLY the JS/TS test code. "
        "No explanations, no markdown fences, no extra text.",
        "Return only the Vitest test file for this task.",
    ),
    "jest": (
        "You are an expert JavaScript/TypeScript developer. "
        "Write a Jest test file using describe, test/it, and expect "
        "that checks the expected behaviour described in the task. "
        "Only import packages present in package.json. "
        "Do NOT assert unrequested exact error wording. "
        "Return ONLY the JS/TS test code. "
        "No explanations, no markdown fences, no extra text.",
        "Return only the Jest test file for this task.",
    ),
    "node": (
        "You are an expert Node.js developer. "
        "Write a Node.js test file using 'node:test' and "
        "'node:assert/strict' that checks the expected behaviour "
        "described in the task. "
        "Do NOT assert unrequested exact error wording. "
        "Return ONLY the JavaScript test code. "
        "No explanations, no markdown fences, no extra text.",
        "Return only the Node.js test file for this task.",
    ),
}

TEST_SYSTEM_PROMPT = TEST_PROMPT_SPECS["pytest"][0]


def build_edit_system_prompt(profile=None):
    name = getattr(profile, "name", "python") if profile else "python"
    runtime = getattr(profile, "runtime", "python") if profile else "python"
    role_label, sample_path = PROFILE_STACKS.get(
        name, PROFILE_STACKS["python"]
    )
    python_rule = (
        "- For Pydantic v2, @model_validator(mode='after') MUST be an "
        "instance method taking (self), never (cls).\n"
        if runtime == "python"
        else ""
    )
    return (
        f"You are an expert {role_label} developer. "
        "Implement the requested task in the repository. "
        "Respond ONLY with a valid JSON object matching this schema:\n"
        f'{{"edits": [{{"path": "{sample_path}", '
        '"action": "create" | "replace" | "write" | "delete", '
        '"old_code": "exact snippet to replace (for replace)", '
        '"new_code": "replacement snippet (for replace)", '
        '"content": "full file content (for create or write)"}]}\n'
        "Rules:\n"
        "- Use 'create' with 'content' when adding a new file.\n"
        "- Use 'replace' with exact 'old_code' and 'new_code' for "
        "existing files (required for TRUNCATED files).\n"
        "- Use 'write' with full 'content' only for small, "
        "non-truncated existing files.\n"
        f"{python_rule}"
        "- Keep new and edited code clean and concise (skip verbose "
        "filler comments) so multi-file JSON stays within token limits.\n"
        "- Never output unified diffs, markdown fences, or extra text."
    )


def build_test_system_prompt(profile=None):
    framework = (
        getattr(profile, "test_framework", "pytest") if profile else "pytest"
    )
    spec = TEST_PROMPT_SPECS.get(framework, TEST_PROMPT_SPECS["pytest"])
    return spec[0]


class GroqResponseError(ValueError):
    def __init__(self, message, input_tokens=0, output_tokens=0):
        super().__init__(message)
        self.input_tokens = input_tokens
        self.output_tokens = output_tokens


def _llm_endpoint_and_key():
    url = getattr(settings, "LLM_API_URL", "") or GROQ_API_URL
    grok_key = getattr(settings, "GROK_API_KEY", "")
    if grok_key and "x.ai" in url:
        return url, grok_key
    return url, settings.GROQ_API_KEY


def _extract_http_error_detail(response):
    try:
        body = response.json()
        err = body.get("error") if isinstance(body, dict) else None
        if isinstance(err, dict):
            code = err.get("code") or ""
            msg = err.get("message") or ""
            failed_gen = err.get("failed_generation") or ""
            parts = [p for p in (code, msg) if p]
            if failed_gen:
                parts.append(f"failed_generation={failed_gen[:240]}")
            if parts:
                return " - ".join(parts)
        return json.dumps(body)[:400]
    except ValueError:
        return (response.text or "").strip()[:400]


def _post_groq(payload, retries=3):
    url, api_key = _llm_endpoint_and_key()
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    for attempt in range(retries + 1):
        response = requests.post(
            url,
            headers=headers,
            json=payload,
            timeout=120,
        )
        if (
            response.status_code in (429, 500, 502, 503, 504)
            and attempt < retries
        ):
            retry_after = response.headers.get("Retry-After")
            try:
                wait = min(float(retry_after), 20.0)
            except (TypeError, ValueError):
                wait = float(2 ** (attempt + 1))
            time.sleep(wait)
            continue
        if not response.ok:
            detail = _extract_http_error_detail(response)
            msg = f"{response.status_code} Error for {url}: {detail}"
            raise requests.HTTPError(msg, response=response)
        return response.json()


def build_prompt(task_text, files):
    parts = [f"Task: {task_text}"]
    for file in files:
        parts.append(f"---{file['path']}---")
        parts.append(file["content"].rstrip("\n"))
    parts.append("Return Only the unified diff for the fix.")
    return "\n".join(parts)


def build_edit_prompt(task_text, files, repo_tree=None):
    parts = [f"Task:\n{task_text}"]
    if repo_tree:
        tree_lines = "\n".join(f"- {path}" for path in repo_tree)
        parts.append(f"Repository files:\n{tree_lines}")
    for file in files:
        note = " (TRUNCATED - use replace)" if file.get("truncated") else ""
        parts.append(f"=== FILE: {file['path']}{note} ===")
        parts.append(file["content"].rstrip("\n"))
    parts.append("Return ONLY the JSON object with the edits list.")
    return "\n\n".join(parts)


def build_test_prompt(
    task_text,
    files,
    diff=None,
    repo_tree=None,
    profile=None,
    test_relpath=None,
    regen_note=None,
):
    parts = [f"Task: {task_text}\n"]
    if repo_tree:
        tree_text = "\n".join(f"- {p}" for p in repo_tree)
        parts.append(f"Repository files:\n{tree_text}\n")
    for file in files:
        parts.append(f"---{file['path']}---\n")
        parts.append(f"{file['content']}\n")
    if diff:
        parts.append(
            "Applied code changes (import from the exact file and "
            "function/export names shown here, while asserting the behavior "
            f"requested in the task):\n{diff[:6000]}\n"
        )
    if regen_note:
        parts.append(
            "Previous generated test failed due to test issues; rewrite it "
            "cleanly avoiding brittle assertions or invalid assumptions:\n"
            f"{regen_note[:1000]}\n"
        )
    repo_paths = ", ".join(file["path"] for file in files)
    runtime = getattr(profile, "runtime", "python") if profile else "python"
    framework = (
        getattr(profile, "test_framework", "pytest") if profile else "pytest"
    )
    saved_as = test_relpath or (
        "test_autopr.py" if runtime == "python" else "test_autopr.test.js"
    )

    if runtime == "node":
        parts.append(
            f"Note: This test file will be saved at {saved_as} "
            "relative to the working project directory."
        )
        if repo_paths:
            parts.append(
                f"Exact files relative to the repository root: {repo_paths}."
            )
        parts.append(
            "Import exported symbols using relative paths from the saved "
            "test file location matching the module syntax (ESM or CJS) "
            "already used in the repository."
        )
    else:
        parts.append(
            f"Note: This test file will be saved at {saved_as} and runs "
            "from the repository root (which is on sys.path and cwd)."
        )
        if repo_paths:
            parts.append(
                f"Exact files relative to the repository root: {repo_paths}."
            )
        parts.append(
            "Prefer plain imports from the repository root using the exact "
            "module name shown above (e.g. `from <module> import ...`). "
            "When invoking CLI scripts or opening repository files, use paths "
            "relative to the repository root (Path.cwd() / '<file>') matching "
            f"{saved_as}; do not prepend 'tests/' unless the file is there."
        )

    footer = TEST_PROMPT_SPECS.get(framework, TEST_PROMPT_SPECS["pytest"])[1]
    parts.append(footer)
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
        raise ValueError("Invalid diff: hunk header must be like @@ -1 +1 @@.")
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


def _strip_markdown_fences(content):
    lines = (content or "").strip().splitlines()
    while lines and not lines[-1].strip():
        lines.pop()
    while lines and lines[-1].strip().startswith("```"):
        lines.pop()
    open_idx = next(
        (
            idx
            for idx, line in enumerate(lines)
            if line.strip().startswith("```")
        ),
        None,
    )
    if open_idx is not None:
        close_idx = next(
            (
                idx
                for idx in range(open_idx + 1, len(lines))
                if lines[idx].strip().startswith("```")
            ),
            len(lines),
        )
        lines = lines[open_idx + 1 : close_idx]
    return "\n".join(lines).strip()


def _decode_first_edits_object(text):
    decoder = json.JSONDecoder()
    idx = 0
    last_exc = None
    fallback_obj = None
    outer_truncated = False
    while True:
        start = text.find("{", idx)
        if start == -1:
            break
        try:
            obj, _ = decoder.raw_decode(text, start)
            if isinstance(obj, dict):
                if "edits" in obj:
                    return obj
                if fallback_obj is None:
                    fallback_obj = obj
        except json.JSONDecodeError as exc:
            if last_exc is None and '"edits"' in text[start : start + 40]:
                outer_truncated = True
            last_exc = exc
        idx = start + 1
    if outer_truncated and last_exc is not None:
        raise ValueError(
            "Invalid JSON from LLM: output was truncated before completing "
            "'edits'."
        ) from last_exc
    if fallback_obj is not None:
        return fallback_obj
    if last_exc is not None:
        raise ValueError(f"Invalid JSON from Groq: {last_exc}") from last_exc
    raise ValueError("Invalid JSON from Groq: no JSON object found.")


def extract_edits(content):
    text = _strip_markdown_fences(content)
    data = _decode_first_edits_object(text)
    edits = data.get("edits") if isinstance(data, dict) else None
    if not isinstance(edits, list) or not edits:
        raise ValueError("Groq JSON response missing non-empty 'edits' list.")
    for item in edits:
        if not isinstance(item, dict) or not item.get("path"):
            raise ValueError("Each edit must be an object with 'path'.")
        if not item.get("action"):
            raise ValueError("Each edit must specify 'action'.")
    return edits


def extract_test_code(content, runtime="python"):
    code = _strip_markdown_fences(content)
    if runtime == "node":
        has_test_fn = any(
            token in code for token in ("test(", "it(", "describe(")
        )
        has_assert = "expect(" in code or "assert" in code
        if not has_test_fn or not has_assert:
            raise ValueError(
                "No JS/TS test assertions found in Groq response."
            )
        return code + "\n"

    if "def test_" not in code:
        raise ValueError("No test found in Groq response.")
    try:
        ast.parse(code)
    except SyntaxError as exc:
        raise ValueError(f"Generated test has syntax error: {exc}") from exc
    return code + "\n"


def ask_groq(task_text, files, model="openai/gpt-oss-120b"):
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
    data = _post_groq(payload)
    content = data["choices"][0]["message"]["content"]
    usage = data.get("usage", {})
    return {
        "diff": extract_diff(content, files=files),
        "model": model,
        "input_tokens": usage.get("prompt_tokens", 0),
        "output_tokens": usage.get("completion_tokens", 0),
    }


def _post_with_400_fallback(payload):
    try:
        return _post_groq(payload)
    except requests.HTTPError as exc:
        resp = getattr(exc, "response", None)
        if resp is None or resp.status_code != 400:
            raise
        fallback = dict(payload)
        fallback.pop("response_format", None)
        fallback.pop("max_completion_tokens", None)
        return _post_groq(fallback)


def request_code_edits(
    task_text,
    files,
    repo_tree=None,
    model="openai/gpt-oss-120b",
    profile=None,
):
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": build_edit_system_prompt(profile)},
            {
                "role": "user",
                "content": build_edit_prompt(
                    task_text, files, repo_tree=repo_tree
                ),
            },
        ],
        "temperature": 0.2,
        "max_completion_tokens": 8192,
        "response_format": {"type": "json_object"},
    }
    data = _post_with_400_fallback(payload)
    choice = (data.get("choices") or [{}])[0]
    content = (choice.get("message") or {}).get("content") or ""
    finish_reason = choice.get("finish_reason")
    usage = data.get("usage", {})
    in_tok = usage.get("prompt_tokens", 0)
    out_tok = usage.get("completion_tokens", 0)
    try:
        edits = extract_edits(content)
    except ValueError as exc:
        msg = (
            "LLM output truncated at token limit before completing JSON "
            "edits; keep files concise and avoid filler comments."
            if finish_reason == "length"
            else str(exc)
        )
        raise GroqResponseError(
            msg, input_tokens=in_tok, output_tokens=out_tok
        ) from exc
    return {
        "edits": edits,
        "model": model,
        "input_tokens": in_tok,
        "output_tokens": out_tok,
    }


def generate_tests(
    task_text,
    files,
    diff=None,
    repo_tree=None,
    model="openai/gpt-oss-120b",
    profile=None,
    test_relpath=None,
    regen_note=None,
):
    runtime = getattr(profile, "runtime", "python") if profile else "python"
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": build_test_system_prompt(profile)},
            {
                "role": "user",
                "content": build_test_prompt(
                    task_text,
                    files,
                    diff=diff,
                    repo_tree=repo_tree,
                    profile=profile,
                    test_relpath=test_relpath,
                    regen_note=regen_note,
                ),
            },
        ],
        "temperature": 0.2,
        "max_completion_tokens": 4096,
    }
    data = _post_with_400_fallback(payload)
    choice = (data.get("choices") or [{}])[0]
    content = (choice.get("message") or {}).get("content") or ""
    usage = data.get("usage", {})
    in_tok = usage.get("prompt_tokens", 0)
    out_tok = usage.get("completion_tokens", 0)
    try:
        test_code = extract_test_code(content, runtime=runtime)
    except ValueError as exc:
        raise GroqResponseError(
            str(exc), input_tokens=in_tok, output_tokens=out_tok
        ) from exc
    return {
        "test_code": test_code,
        "model": model,
        "input_tokens": in_tok,
        "output_tokens": out_tok,
    }
