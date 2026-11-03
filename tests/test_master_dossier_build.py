"""Tests for pure logic in scripts/init_master_dossier.py and scripts/sync_master_traceability.py."""
import importlib.util
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).parents[1]
SCRIPTS = ROOT / "scripts"
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))

_spec_i = importlib.util.spec_from_file_location("init_master_dossier", SCRIPTS / "init_master_dossier.py")
imd = importlib.util.module_from_spec(_spec_i)
_spec_i.loader.exec_module(imd)

_spec_s = importlib.util.spec_from_file_location("sync_master_traceability", SCRIPTS / "sync_master_traceability.py")
smt = importlib.util.module_from_spec(_spec_s)
_spec_s.loader.exec_module(smt)


def mk_cat(domains, criteria):
    return {"domains": [{"id": d} for d in domains], "criteria": criteria}


class TestSelectCriteria(unittest.TestCase):
    def test_one_per_domain_plus_extras_dedup(self):
        crit = [
            {"id": "C1", "domain_id": "D1", "revision": "r1"},
            {"id": "C2", "domain_id": "D2", "revision": "r1"},
            {"id": "X", "domain_id": "D1", "revision": "r2"},  # extra but already? no
        ]
        cat = mk_cat(["D1", "D2"], crit)
        # extra X not in selected initially -> appended
        sel = imd.select_criteria(cat, ["X"])
        self.assertEqual([c["id"] for c in sel], ["C1", "C2", "X"])

    def test_extra_already_selected_not_duplicated(self):
        crit = [
            {"id": "C1", "domain_id": "D1", "revision": "r1"},
        ]
        cat = mk_cat(["D1"], crit)
        sel = imd.select_criteria(cat, ["C1"])
        self.assertEqual([c["id"] for c in sel], ["C1"])

    def test_default_extra_ids_used(self):
        # Build a catalog where default extras exist
        crit = [{"id": "C%d" % i, "domain_id": "D%d" % i, "revision": "r"} for i in range(1, 4)]
        for eid in imd.EXTRA_CRITERION_IDS:
            crit.append({"id": eid, "domain_id": "DX", "revision": "r"})
        domains = ["D1", "D2", "D3"]
        cat = mk_cat(domains, crit)
        sel = imd.select_criteria(cat)
        # 3 domains + 8 extras = 11
        self.assertEqual(len(sel), 3 + len(imd.EXTRA_CRITERION_IDS))


class TestApplicability(unittest.TestCase):
    def test_d11_unresolved(self):
        app, reason = imd.applicability_for("D11")
        self.assertEqual(app, "UNRESOLVED")
        self.assertIn("no-capture", reason)

    def test_other_applicable(self):
        app, reason = imd.applicability_for("D01")
        self.assertEqual(app, "APPLICABLE")
        self.assertIn("Mature browser", reason)


class TestBuildSubject(unittest.TestCase):
    def test_observed_at_set(self):
        s = imd.build_subject("2026-01-01T00:00:00+00:00")
        self.assertEqual(s["observed_at"], "2026-01-01T00:00:00+00:00")
        self.assertEqual(s["subject_id"], "browser-computer-use-full-intent")


class TestMakeInstanceAndBinding(unittest.TestCase):
    def test_instance_fields(self):
        c = {"id": "PEP-1", "domain_id": "D02", "revision": "rev9",
             "modality": "m", "procedure": "proc", "predicate": "pred",
             "positive_control": "pc", "negative_control": "nc",
             "evidence_requirements": ["e1"]}
        inst, binding, iid, rel = imd.make_instance_and_binding(3, c, "BOUNDARY", "NOW", "OP")
        self.assertEqual(iid, "B-I03")
        self.assertEqual(inst["id"], "B-I03")
        self.assertEqual(inst["criterion_id"], "PEP-1")
        self.assertEqual(inst["applicability"], "APPLICABLE")
        self.assertEqual(rel, "measurement-bindings/B-I03.json")
        self.assertEqual(binding["id"], "MB-B-I03")
        self.assertEqual(binding["method"], "Proposed unqualified instrument: proc")
        self.assertEqual(binding["expected_behavior"], "pred")


class TestBuildEvidence(unittest.TestCase):
    def test_evidence_shape(self):
        eid, ev = imd.build_evidence(2, "sd", "NOW", "name.json", "digest123")
        self.assertEqual(eid, "B-E02")
        self.assertEqual(ev["path"], "raw/name.json")
        self.assertEqual(ev["digest"], "digest123")
        self.assertEqual(ev["subject_digest"], "sd")


class TestBuildResult(unittest.TestCase):
    def test_result_shape(self):
        i = {"id": "B-I01"}
        c = {"id": "PEP-1", "modality": "m"}
        r = imd.build_result(i, c, "AID", "EID", "sd", "NOW", "ad", "ed")
        self.assertEqual(r["id"], "B-R-B-I01")
        self.assertEqual(r["verdict"], "UNKNOWN")
        self.assertEqual(r["assignment_digest"], "ad")
        self.assertEqual(r["evaluator_digest"], "ed")


class TestBuildRowNote(unittest.TestCase):
    def test_row_note(self):
        i = {"id": "B-I01"}
        c = {"predicate": "pred"}
        rn = imd.build_row_note(i, c)
        self.assertEqual(rn["instance_id"], "B-I01")
        self.assertEqual(rn["title"], "pred")


class TestBuildInventory(unittest.TestCase):
    def test_inventory_count(self):
        inv = imd.build_inventory()
        self.assertEqual(len(inv), len(imd.INVENTORY_ITEMS))
        self.assertEqual(inv[0]["id"], "INV-1")


class TestSyncPure(unittest.TestCase):
    def test_build_scope_for_instance(self):
        m = {"work_packages": ["W1", "W2"], "requirement_ids": ["R1"], "obligation_ids": ["O1"]}
        i = {"id": "B-I01"}
        scope = smt.build_scope_for_instance(i, m)
        self.assertIn("W1,W2", scope)
        self.assertIn("R R1", scope)  # matches actual "R R1" formatting
        self.assertIn("O1", scope)

    def test_rebind_instance_scope_mutates_binding(self):
        i = {"id": "B-I01", "scope": "old"}
        m = {"work_packages": ["W1"], "requirement_ids": ["R1"], "obligation_ids": ["O1"]}
        b = {"subject_scope": "old", "environment_ref": "x"}
        out = smt.rebind_instance_scope(i, m, b)
        self.assertEqual(out["subject_scope"], i["scope"])
        self.assertEqual(out["environment_ref"], "raw/subject-environment.json")

    def test_update_row_note(self):
        note = {"instance_id": "B-I01", "interpretation": "old"}
        m = {"work_packages": ["W1"], "requirement_ids": ["R2"]}
        smt.update_row_note(note, m)
        self.assertIn("W1", note["interpretation"])
        self.assertIn("R2", note["interpretation"])

    def test_build_record(self):
        d = {"snapshot_id": "snap1", "requirement_crosswalk": {"a": 1},
             "master_criterion_mapping": {"x": {}},
             "unfinished_obligations": [{"id": "O1"}]}
        rec = smt.build_record(d, "p", "h")
        self.assertEqual(rec["canonical_sfd_snapshot_id"], "snap1")
        self.assertEqual(rec["canonical_source_sha256"], "h")
        self.assertEqual(rec["obligation_ids"], ["O1"])

    def test_update_context_limitation(self):
        ctx = {"subject_identity": {"limitation": "old"}}
        smt.update_context_limitation(ctx)
        self.assertIn("pinned", ctx["subject_identity"]["limitation"])

    def test_coverage_statement_constant(self):
        self.assertIn("Phase A:26", smt.COVERAGE_STATEMENT)

    def test_no_argparse_at_import(self):
        # importing already succeeded; sanity
        self.assertTrue(hasattr(smt, "main"))
        self.assertTrue(hasattr(imd, "main"))


if __name__ == "__main__":
    unittest.main()
