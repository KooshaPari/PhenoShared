import unittest
from routing import FixtureRouter


class RoutingTests(unittest.TestCase):
    def setUp(self):
        self.router = FixtureRouter()
        self.args = ('Jcode', 'synthetic-chat', 'synthetic-host', 'synthetic-pane')
        self.route = self.router.register(*self.args)

    def resolve(self, **changes):
        params = dict(virtual_session=self.route.virtual_session,
                      host=self.route.host, harness=self.route.harness,
                      conversation=self.route.conversation, pane=self.route.pane)
        params.update(changes)
        return self.router.resolve(**params)

    def test_exact_route_and_visible_label(self):
        self.assertEqual(self.resolve(), self.route)
        self.assertEqual(self.route.label, 'Jcode [virtual Codex]')

    def test_each_identity_must_match(self):
        for field in ('virtual_session', 'host', 'harness', 'conversation', 'pane'):
            with self.subTest(field=field), self.assertRaises(ValueError):
                self.resolve(**{field: 'wrong'})

    def test_all_mutations_denied(self):
        for action in ('prompt', 'cancel', 'approve', 'reject', 'terminal', '', None):
            with self.subTest(action=action), self.assertRaises(ValueError):
                self.resolve(action=action)

    def test_no_real_or_duplicate_panes(self):
        with self.assertRaises(ValueError):
            self.router.register(*self.args)
        with self.assertRaises(ValueError):
            self.router.register('Forge', *self.args[1:])
        with self.assertRaises(ValueError):
            self.router.register('Jcode', 'actual', 'host', '%1')

    def test_host_and_pane_separate_namespaces(self):
        other = FixtureRouter().register('Jcode', 'synthetic-chat',
                                         'synthetic-other', 'synthetic-pane')
        self.assertNotEqual(other.virtual_session, self.route.virtual_session)

    def test_projection_preserves_exact_binding(self):
        route = self.route
        manifest, rows = self.router.projection(route.virtual_session, route.host,
                            route.harness, route.conversation, route.pane)
        self.assertEqual(manifest['sessionId'], rows[0]['payload']['id'])
        self.assertEqual(manifest['paneId'], route.pane)
        self.assertEqual(manifest['nativeSessionId'], route.conversation)
        self.assertEqual(manifest['origin'], 'harnessdesk-synthetic-fixture')
        self.assertFalse(manifest['actionsEnabled'])

    def test_colon_containing_components_do_not_collide(self):
        first = self.router.register('Forge', 'synthetic-chat',
                                     'synthetic-a:synthetic-b', 'synthetic-c')
        second = self.router.register('Forge', 'synthetic-chat',
                                      'synthetic-a', 'synthetic-b:synthetic-c')
        self.assertNotEqual(first.virtual_session, second.virtual_session)
        for route in (first, second):
            self.assertEqual(self.router.resolve(route.virtual_session, route.host,
                             route.harness, route.conversation, route.pane), route)

    def test_revoked_route_fails(self):
        self.router.revoke(self.route.virtual_session)
        with self.assertRaises(ValueError):
            self.resolve()


if __name__ == '__main__':
    unittest.main()
