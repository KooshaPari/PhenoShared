"""Read-only synthetic routing contract; never invokes a harness or terminal."""
from dataclasses import dataclass
import uuid
import json
from project import project


@dataclass(frozen=True)
class Route:
    host: str
    harness: str
    conversation: str
    pane: str
    virtual_session: str
    label: str


class FixtureRouter:
    def __init__(self):
        self._routes = {}

    def register(self, harness, conversation, host, pane):
        if not all(isinstance(value, str) and value.startswith('synthetic-')
                   and len(value) > len('synthetic-')
                   for value in (conversation, host, pane)):
            raise ValueError('Only explicitly synthetic identities are accepted')
        manifest, _ = project(harness, conversation)
        # Host and pane are part of the projection identity, not interchangeable IDs.
        identity = str(uuid.uuid5(uuid.UUID(manifest['sessionId']), json.dumps([host, pane], ensure_ascii=True, separators=(',', ':'))))
        route = Route(host, harness, conversation, pane, identity, manifest['label'])
        if identity in self._routes:
            raise ValueError('Route already registered')
        if any(old.host == host and old.pane == pane for old in self._routes.values()):
            raise ValueError('Pane already bound')
        self._routes[identity] = route
        return route

    def resolve(self, virtual_session, host, harness, conversation, pane,
                action='transcript'):
        if action != 'transcript':
            raise ValueError('All prompt/cancel/decision/terminal actions are disabled')
        route = self._routes.get(virtual_session)
        if route is None or (route.host, route.harness, route.conversation, route.pane) != (
                host, harness, conversation, pane):
            raise ValueError('Unknown or mismatched synthetic route')
        return route

    def projection(self, virtual_session, host, harness, conversation, pane):
        route = self.resolve(virtual_session, host, harness, conversation, pane)
        manifest, rows = project(route.harness, route.conversation)
        manifest.update(sessionId=route.virtual_session, hostId=route.host,
                        paneId=route.pane, nativeSessionId=route.conversation,
                        origin='harnessdesk-synthetic-fixture')
        rows[0]['payload'].update(id=route.virtual_session,
                                  session_id=route.virtual_session)
        return manifest, rows

    def revoke(self, virtual_session):
        if self._routes.pop(virtual_session, None) is None:
            raise ValueError('Unknown synthetic route')
