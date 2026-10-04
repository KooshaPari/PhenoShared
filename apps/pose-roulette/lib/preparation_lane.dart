/// Observes an independent preparation lane immediately and publishes its
/// result without waiting for another detector. Publication errors are outcomes
/// too, so a failed lane cannot leave an unhandled asynchronous error.
class PreparationLane<T> {
  const PreparationLane(this.value, this.error);
  final T? value;
  final Object? error;
}

Future<PreparationLane<T>> observePreparationLane<T>(Future<T> future,
    {Future<void> Function(T value)? publish}) async {
  try {
    final value = await future;
    if (publish != null) await publish(value);
    return PreparationLane(value, null);
  } catch (error) {
    return PreparationLane(null, error);
  }
}
