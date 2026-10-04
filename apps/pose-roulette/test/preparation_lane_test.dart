import 'dart:async';
import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/preparation_lane.dart';

void main() {
  test('mask publishes while pose is still pending, then survives pose failure', () async {
    final mask = Completer<String>(), pose = Completer<String>();
    final published = <String>[];
    final poseLane = observePreparationLane(pose.future,
        publish: (value) async { published.add(value); });
    final maskLane = observePreparationLane(mask.future,
        publish: (value) async { published.add(value); });
    mask.complete('usable mask');
    expect((await maskLane).error, isNull);
    expect(published, ['usable mask']);
    pose.completeError(StateError('landmarks unavailable'));
    expect((await poseLane).error, isA<StateError>());
    expect(published, ['usable mask']);
  });

  test('pose publishes before slow mask and mask errors are observed immediately', () async {
    final mask = Completer<String>(), pose = Completer<String>();
    final published = <String>[];
    final maskLane = observePreparationLane(mask.future);
    final poseLane = observePreparationLane(pose.future,
        publish: (value) async { published.add(value); });
    mask.completeError(StateError('cutout failed'));
    pose.complete('joints');
    expect((await poseLane).value, 'joints');
    expect((await maskLane).error, isA<StateError>());
    expect(published, ['joints']);
  });

  test('cache publication failure does not reject or suppress the other lane', () async {
    final broken = observePreparationLane(Future.value('mask'),
        publish: (_) async { throw StateError('disk full'); });
    final healthy = observePreparationLane(Future.value('pose'));
    expect((await broken).error, isA<StateError>());
    expect((await healthy).value, 'pose');
  });
}
