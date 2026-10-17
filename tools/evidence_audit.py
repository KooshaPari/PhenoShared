"""Offline integrity/disposition audit; never launches a browser or trusts exit alone."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile

VERSION = "1.0.0"
REQUIRED = ("reservation.json", "remote-files/outcome.json", "remote-files/cleanup.json")


def digest(path):
    hasher = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            hasher.update(chunk)
    return hasher.hexdigest()


def audit(bundle):
    root = Path(bundle).resolve(strict=True)
    manifest_path = root / "RESULT-HASHES.json"
    errors = []
    records = {}
    payloads = {}
    manifest_hash = None
    try:
        if manifest_path.is_symlink():
            raise ValueError("manifest symlink is forbidden")
        manifest_bytes = manifest_path.read_bytes()
        manifest_hash = hashlib.sha256(manifest_bytes).hexdigest()
        manifest = json.loads(manifest_bytes)
        if not isinstance(manifest, dict) or not manifest:
            raise ValueError("manifest must be a nonempty path/hash object")
        for name, expected in manifest.items():
            if not isinstance(name, str) or not isinstance(expected, str):
                raise ValueError("manifest keys and hashes must be strings")
            relative = Path(name)
            if relative.is_absolute() or ".." in relative.parts:
                raise ValueError("unsafe manifest path: " + name)
            if not re.fullmatch(r"[0-9a-f]{64}", expected):
                raise ValueError("invalid SHA256: " + name)
            path = root / relative
            if any(part.is_symlink() for part in [path, *path.parents] if part != root.parent):
                raise ValueError("symlink path forbidden: " + name)
            if not path.is_file() or not path.resolve().is_relative_to(root):
                raise ValueError("missing or unsafe record: " + name)
            if name in REQUIRED:
                payload = path.read_bytes()
                payloads[name] = payload
                actual = hashlib.sha256(payload).hexdigest()
            else:
                actual = digest(path)
            if actual != expected:
                errors.append("hash mismatch: " + name)
            records[name] = {"sha256": actual, "matches": actual == expected}
        for name in REQUIRED:
            if name not in records:
                errors.append("required record absent from manifest: " + name)
    except (OSError, ValueError, TypeError) as exc:
        errors.append(str(exc))

    integrity_valid = not errors
    disposition = "UNKNOWN"
    cleanup = "UNKNOWN"
    invocations = None
    returncode = None
    if not errors:
        try:
            reservation, outcome, clean = [json.loads(payloads[n]) for n in REQUIRED]
            if not all(isinstance(x, dict) for x in (reservation, outcome, clean)):
                raise ValueError("required records must be objects")
            invocations = reservation.get("actual_cli_invocations")
            if type(invocations) is not int or invocations not in (0, 1):
                raise ValueError("bounded CLI invocation count must be exactly 0 or 1")
            if type(reservation.get("limit")) is not int or reservation["limit"] != 1 or reservation.get("consumed") is not True:
                raise ValueError("expected a consumed one-attempt reservation")
            reported_cleanup = outcome.get("cleanup_confirmed")
            cleanup = "RECORDED_CONFIRMED" if (
                reported_cleanup is True and clean.get("confirmed") is True
                and clean.get("errors") == [] and clean.get("stop_returncode") == 0
                and clean.get("service", {}).get("MainPID") == "0"
                and clean.get("service", {}).get("ActiveState") in ("inactive", "failed")
            ) else "UNKNOWN"
            result = outcome.get("result")
            if invocations == 0:
                if outcome.get("attach_dispatched") is True or result is not None or outcome.get("passed") is True or reservation.get("cli_returncode") is not None:
                    raise ValueError("zero invocations contradicts dispatch/result/success")
                disposition = "NOT_INVOKED"
            else:
                if outcome.get("attach_dispatched") is not True or not isinstance(result, dict):
                    raise ValueError("invocation lacks dispatched result")
                returncode = result.get("returncode")
                if type(returncode) is not int or reservation.get("cli_returncode") != returncode:
                    raise ValueError("returncode missing or contradicts reservation")
                if returncode == 0 and reservation.get("result") == "attach_failed":
                    raise ValueError("successful CLI contradicts failed reservation result")
                if returncode != 0:
                    if reservation.get("result") in ("attach_passed", "success"):
                        raise ValueError("failed CLI contradicts successful reservation result")
                    if outcome.get("passed") is not False:
                        raise ValueError("failed CLI contradicts passed flag")
                    disposition = "ATTACH_FAILED"
                else:
                    # A successful exit and arbitrary binding are not identity proof.
                    disposition = "UNQUALIFIED_SUCCESS_EXIT"
            if cleanup == "UNKNOWN":
                errors.append("cleanup records incomplete or inconsistent")
                disposition = "UNKNOWN"
        except (OSError, ValueError, TypeError, AttributeError) as exc:
            errors.append(str(exc))
            disposition = "UNKNOWN"
    return {
        "schema": "browser-evidence-audit/v1", "evaluator_version": VERSION,
        "observed_at": datetime.now(timezone.utc).isoformat(),
        "subject": {"bundle": str(root), "manifest_sha256": manifest_hash},
        "integrity": "MATCHED_LOCAL_MANIFEST" if integrity_valid else "INVALID_OR_INCOMPLETE",
        "disposition": disposition, "confidence": "recorded_evidence_only",
        "actual_cli_invocations": invocations, "cli_returncode": returncode,
        "cleanup": cleanup, "records": records, "errors": errors,
        "limitations": ["Local manifest matching is not authentication or provenance attestation.",
                       "No source/binary equivalence, live state, browser identity, navigation or product acceptance inferred."],
    }


def write_atomic(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary = tempfile.mkstemp(prefix=".evidence-audit-", dir=path.parent)
    try:
        with os.fdopen(fd, "w") as stream:
            json.dump(value, stream, indent=2, sort_keys=True)
            stream.write("\n")
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, path)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("bundle", type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    root = args.bundle.resolve()
    output = Path(os.path.abspath(args.output))
    if output.is_relative_to(root) or output.resolve().is_relative_to(root):
        parser.error("output must be outside the input bundle")
    if any(part.is_symlink() for part in (output, *output.parents)):
        parser.error("output path and parents must not be symlinks")
    try:
        report = audit(root)
    except OSError as exc:
        parser.error(str(exc))
    write_atomic(output, report)
    print(json.dumps({k: report[k] for k in ("disposition", "cleanup", "integrity")}))
    return 0 if report["disposition"] == "NOT_INVOKED" else (1 if report["disposition"] == "ATTACH_FAILED" else 2)


if __name__ == "__main__":
    raise SystemExit(main())
