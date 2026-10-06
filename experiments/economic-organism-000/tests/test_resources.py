import copy
import unittest

from economic_organism.resources import project_resources


def event(kind, **data):
    return {"kind": kind, "data": data}


class ResourceTests(unittest.TestCase):
    def test_subsidy_is_neither_cash_nor_verified_bill(self):
        events = [event("initialized", initial_cash_cents=0,
                        owner_stated_ai_subsidy_cents_per_30d=38000),
                  event("resource", name="AI subscription", stated_cents=38000,
                        period_days=30, status="verified", units=12, unit="requests",
                        marginal_cost_cents=0)]
        original = copy.deepcopy(events)
        result = project_resources(events)
        baseline = result["subscription_baseline"]
        self.assertEqual(baseline["stated_cents_per_30d"], 38000)
        self.assertEqual(baseline["cash_effect_cents"], 0)
        self.assertIsNone(baseline["verified_paid_bills_cents"])
        self.assertIsNone(baseline["measured_usage"])
        resource = result["resource_observations"][0]
        self.assertEqual(resource["marginal_cost_cents"], 0)
        self.assertEqual(resource["status"], "owner_stated_unverified")
        self.assertNotIn("cash_cents", result)
        self.assertEqual(events, original)
        self.assertEqual(project_resources(events), result)

    def test_usage_units_stay_distinct_and_cost_is_unknown(self):
        result = project_resources([
            event("resource", name="agent execution", stated_cents=0,
                  units=11, unit="requests"),
            event("resource", name="agent execution", stated_cents=0,
                  units=900, unit="tokens"),
            event("minutes", minutes=7, category="KYC"),
        ])
        resources = result["resource_observations"]
        self.assertEqual([(r["units"], r["unit"]) for r in resources],
                         [(11, "requests"), (900, "tokens")])
        self.assertTrue(all(r["marginal_cost_cents"] is None for r in resources))
        self.assertEqual(result["owner_minutes"], 7)
        self.assertIsNone(result["estimated_owner_cost_cents"])
        self.assertEqual(result["interventions_with_unknown_rate"], 1)

    def test_owner_categories_and_shadow_cost_are_visible(self):
        result = project_resources([
            event("owner_minutes", minutes=15, category="KYC", hourly_rate_cents=6000),
            event("intervention", minutes=30, category="strategy", hourly_rate_cents=6000),
            event("minutes", minutes=5, category="setup", hourly_rate_cents=6000),
        ])
        self.assertEqual(result["owner_minutes"], 50)
        self.assertEqual(result["owner_minutes_by_category"],
                         {"KYC": 15, "strategy": 30, "setup": 5})
        self.assertEqual(result["estimated_owner_cost_cents"], 5000)
        self.assertEqual(result["known_estimated_owner_cost_cents"], 5000)
        self.assertEqual(result["subscription_baseline"]["cash_effect_cents"], 0)

    def test_partial_cost_does_not_hide_unknown_rate(self):
        result = project_resources([
            event("minutes", minutes=30, category="sales", hourly_rate_cents=6000),
            event("minutes", minutes=10, category="rescue"),
        ])
        self.assertEqual(result["known_estimated_owner_cost_cents"], 3000)
        self.assertIsNone(result["estimated_owner_cost_cents"])
        self.assertEqual(result["owner_minutes"], 40)


if __name__ == "__main__":
    unittest.main()
