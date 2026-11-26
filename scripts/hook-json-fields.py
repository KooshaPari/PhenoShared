import json
import shlex
import sys

FIELDS = {
    "cwd": "_RHJ_CWD",
    "session_id": "_RHJ_SESSION_ID",
    "transcript_path": "_RHJ_TRANSCRIPT_PATH",
    "source": "_RHJ_SOURCE",
    "reason": "_RHJ_REASON",
}


def main():
    raw = sys.stdin.buffer.read()
    payload = json.loads(raw.decode("utf-8")) if raw else {}
    if not isinstance(payload, dict):
        return 2
    assignments = []
    for key, variable in FIELDS.items():
        value = payload.get(key)
        if value is None or not isinstance(value, str):
            value = ""
        if "\x00" in value or (key in ("cwd", "transcript_path") and ("\n" in value or "\r" in value)):
            return 2
        value.encode("utf-8")
        assignments.append(variable + "=" + shlex.quote(value))
    sys.stdout.write("\n".join(assignments))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (UnicodeError, ValueError, RecursionError):
        sys.exit(2)
