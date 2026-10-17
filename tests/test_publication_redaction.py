import copy
import json
import unittest
from tools.publication_redaction import project_document


class PublicationRedactionTests(unittest.TestCase):
    def test_nested_argv_projection_preserves_input_and_other_proof(self):
        sensitive = "/fake/private/state/forks/never-publish-this-profile"
        source = {"renderer_sandbox": [{"argv": "chrome --user-data-dir=" + sensitive},
                                       {"argv": sensitive + " " + sensitive}],
                  "target": "ORIGINAL", "url": "about:blank", "cleanup": True}
        original = copy.deepcopy(source)
        projected, locations = project_document(source, {sensitive: "<LEASE_PROFILE_PATH>"})
        self.assertEqual(source, original)
        self.assertNotIn(sensitive, json.dumps(projected))
        self.assertEqual(projected["target"], "ORIGINAL")
        self.assertEqual(projected["url"], "about:blank")
        self.assertIs(projected["cleanup"], True)
        self.assertEqual(locations, [
            {"json_pointer": "/renderer_sandbox/0/argv", "replacement_label": "<LEASE_PROFILE_PATH>", "occurrences": 1},
            {"json_pointer": "/renderer_sandbox/1/argv", "replacement_label": "<LEASE_PROFILE_PATH>", "occurrences": 2}])
        self.assertNotIn(sensitive, json.dumps(locations))

    def test_unmatched_proof_is_unchanged_and_empty_rule_is_rejected(self):
        source = {"x": [1, False, None, "unchanged"], "a/b~c": "/private/fake"}
        projected, locations = project_document(source, {"/private/fake": "<PRIVATE>"})
        self.assertEqual(projected["x"], source["x"])
        self.assertEqual(locations[0]["json_pointer"], "/a~1b~0c")
        for rules in [{}, {"": "label"}, {"same": "same"}, {1: "counter"}]:
            with self.assertRaises(ValueError):
                project_document(source, rules)


if __name__ == "__main__":
    unittest.main()
