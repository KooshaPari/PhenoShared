import 'domain.dart';
import 'preparation_job.dart';

/// Owns the in-memory candidate while its first durable snapshot is pending.
/// Rollback is synchronous, so a terminal save never snapshots that candidate.
class ManualMaskCommit {
  ManualMaskCommit(this.pose,this.job,this.candidate)
    :previousPath=pose.maskPath,previousReady=pose.prep.ready,previousStage=pose.prep.stage;
  final Pose pose;
  final PreparationJob job;
  final String candidate;
  final String? previousPath;
  final bool previousReady;
  final String previousStage;
  bool confirmed=false;
  bool get ownsCandidate=>identical(pose.prep.job,job)&&pose.maskPath==candidate;
  void stage(){
    if(!identical(pose.prep.job,job)||!job.active)throw StateError('Superseded manual mask.');
    pose.maskPath=candidate;pose.prep.ready=true;pose.prep.stage='Ready';
  }
  void confirm(){
    if(!ownsCandidate||!job.active)throw StateError('Superseded manual mask.');
    confirmed=true;
  }
  bool rollback(){
    if(confirmed||!ownsCandidate)return false;
    pose.maskPath=previousPath;pose.prep.ready=previousReady;pose.prep.stage=previousStage;
    return true;
  }
}
