import importlib.util
import pathlib
import unittest

PATH = pathlib.Path(__file__).resolve().parents[1] / "tools/e0_interest_snapshot.py"
SPEC = importlib.util.spec_from_file_location("snapshot", PATH)
snapshot = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(snapshot)


def issue(number, created="2026-10-08T00:46:31Z", login="buyer", kind="User", **extra):
    return dict(
        number=number, created_at=created, user={"login": login, "type": kind}, **extra
    )


def envelope(issues=None, **extra):
    return dict(
        repository=snapshot.REPOSITORY,
        observed_at="2026-10-11T00:00:00Z",
        complete=True,
        issues=issues or [],
        **extra,
    )


class SnapshotTests(unittest.TestCase):
    def test_boundaries(self):
        result = snapshot.classify(
            envelope(
                [
                    issue(1, "2026-10-08T00:46:30Z"),
                    issue(2),
                    issue(3, "2026-10-10T00:46:30Z"),
                    issue(4, "2026-10-10T00:46:31Z"),
                ]
            )
        )
        self.assertEqual([x["number"] for x in result["candidates"]["pre_window"]], [1])
        self.assertEqual(
            [x["number"] for x in result["candidates"]["in_window"]], [2, 3]
        )
        self.assertEqual(
            [x["number"] for x in result["candidates"]["post_window"]], [4]
        )

    def test_excludes_owner_bots_prs(self):
        result = snapshot.classify(
            envelope(
                [
                    issue(1, login="KOOSHAPARI"),
                    issue(2, kind="Bot"),
                    issue(3, login="automation[bot]"),
                    issue(4, pull_request={"url": "ignored"}),
                ]
            )
        )
        self.assertFalse(result["candidates"]["in_window"])
        self.assertEqual(len(result["excluded"]["bots"]), 2)
        self.assertEqual(len(result["excluded"]["owner"]), 1)
        self.assertEqual(len(result["excluded"]["pull_requests"]), 1)

    def test_incomplete_error_or_malformed_never_zero(self):
        cases = [
            None,
            {},
            envelope(),
            envelope([issue(1), issue(1)]),
            envelope([issue(1, kind="Unknown")]),
            envelope([issue(True)]),
            envelope([issue(1, "2026-10-12T00:00:00Z")]),
        ]
        cases[2]["complete"] = False
        errored = envelope(error="rate limited")
        cases.append(errored)
        for data in cases:
            with self.subTest(data=data):
                result = snapshot.classify(data)
                self.assertEqual(result["response_verdict"], "unknown")
                self.assertEqual(result["status"], "unusable")

    def test_no_body_title_or_login_in_output(self):
        result = snapshot.classify(envelope([issue(1, body="secret", title="secret")]))
        self.assertNotIn("secret", str(result))
        self.assertNotIn("buyer", str(result))
        self.assertEqual(result["economic_success_inference"], "not_permitted")
        self.assertEqual(result["audience"], "unknown")

    def test_open_window_and_empty_snapshot(self):
        data = envelope()
        data["observed_at"] = "2026-10-08T01:00:00Z"
        result = snapshot.classify(data)
        self.assertEqual(result["window_status"], "still_open")
        self.assertEqual(
            result["response_verdict"], "no_candidate_issues_observed_in_snapshot"
        )

    def test_non_utc_or_naive_timestamp_rejected(self):
        for timestamp in [
            "2026-10-08T01:00:00",
            "2026-10-08T01:00:00-07:00",
            "invalid",
        ]:
            data = envelope()
            data["observed_at"] = timestamp
            self.assertEqual(snapshot.classify(data)["status"], "unusable")

    def test_not_started_and_named_rejection(self):
        data = envelope()
        data["observed_at"] = "2026-10-07T00:00:00Z"
        self.assertEqual(snapshot.classify(data)["window_status"], "not_started")
        data["complete"] = False
        self.assertEqual(
            snapshot.classify(data)["rejection_reason"],
            "incomplete or errored snapshot",
        )

    def test_bad_timestamp_does_not_echo_private_input(self):
        result = snapshot.classify(envelope([issue(1, "private customer text")]))
        self.assertNotIn("private customer text", str(result))
        self.assertEqual(result["response_verdict"], "unknown")


if __name__ == "__main__":
    unittest.main()
