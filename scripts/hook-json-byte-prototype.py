import json
import os
import shlex
import sys
import threading

LIMIT = 8 * 1024 * 1024
TIMEOUT = 1.0
FIELDS = {"cwd": "_RHJ_CWD", "session_id": "_RHJ_SESSION_ID",
          "transcript_path": "_RHJ_TRANSCRIPT_PATH", "source": "_RHJ_SOURCE",
          "reason": "_RHJ_REASON"}


def main():
    global LIMIT
    if len(sys.argv) > 1:
        LIMIT = int(sys.argv[1])
    result = []
    def reader():
        data = bytearray()
        while len(data) <= LIMIT:
            chunk = os.read(0, min(65536, LIMIT + 1 - len(data)))
            if not chunk:
                break
            data.extend(chunk)
        result.append(bytes(data))
    thread = threading.Thread(target=reader, daemon=True)
    thread.start()
    thread.join(TIMEOUT)
    if thread.is_alive() or not result or len(result[0]) > LIMIT:
        return 2
    raw = result[0]
    if b"\x00" in raw:
        return 2
    class ObjectPairs(list):
        pass
    def invalid_constant(value):
        raise ValueError("invalid JSON constant: " + value)
    payload = json.loads(raw.decode("utf-8"), object_pairs_hook=ObjectPairs,
                         parse_constant=invalid_constant) if raw else ObjectPairs()
    if not isinstance(payload, ObjectPairs):
        return 2
    seen = set()
    for key, _ in payload:
        if key in seen:
            return 2
        seen.add(key)
    payload = dict(payload)
    assignments = []
    for key, variable in FIELDS.items():
        value = payload.get(key)
        if value is None:
            value = ""
        if not isinstance(value, str):
            if key in ("source", "reason"):
                value = ""
            else:
                return 2
        if "\x00" in value or (key in ("cwd", "transcript_path") and ("\n" in value or "\r" in value)):
            return 2
        value.encode("utf-8")
        assignments.append(variable + "=" + shlex.quote(value))
    assignments.append("_RHJ_RAW=" + shlex.quote(raw.decode("utf-8")))
    sys.stdout.buffer.write("\n".join(assignments).encode("utf-8"))
    return 0


if __name__ == "__main__":
    if sys.version_info < (3, 9):
        sys.exit(3)
    try:
        sys.exit(main())
    except (UnicodeError, ValueError, RecursionError, OSError):
        sys.exit(2)
