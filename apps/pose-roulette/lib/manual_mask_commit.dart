import 'domain.dart';
import 'preparation_job.dart';

/// Owns the in-memory candidate while its first durable snapshot is pending.
/// Rollback is synchronous, so a terminal save never snapshots that candidate.
class ManualMaskCommit {
  ManualMaskCommit(this.pose,this.job,[this.candidate])
    :previousPath=pose.maskPath,previousReady=pose.prep.ready,previousStage=pose.prep.stage,
      previousQuality=pose.prep.quality,previousError=pose.prep.error;
  final Pose pose;
  final PreparationJob job;
  String? candidate;
  final String? previousPath;
  final bool previousReady;
  final String previousStage;
  final String previousQuality;
  final String? previousError;
  bool confirmed=false;
  bool get ownsCandidate=>identical(pose.prep.job,job)&&pose.maskPath==(candidate??previousPath);
  void claim(){
    if(!identical(pose.prep.job,job)||!job.active)throw StateError('Superseded manual mask.');
    pose.prep.quality='manual';
  }
  void stage([String? path]){
    if(!identical(pose.prep.job,job)||!job.active)throw StateError('Superseded manual mask.');
    candidate??=path;
    if(candidate==null)throw StateError('Missing manual mask candidate.');
    pose.maskPath=candidate;pose.prep.ready=true;pose.prep.stage='Ready';
    pose.prep.quality='manual';pose.prep.error=null;
  }
  void confirm(){
    if(candidate==null||!ownsCandidate||!job.active)throw StateError('Superseded manual mask.');
    confirmed=true;
  }
  bool rollback(){
    if(confirmed||!ownsCandidate)return false;
    pose.maskPath=previousPath;pose.prep.ready=previousReady;pose.prep.stage=previousStage;
    pose.prep.quality=previousQuality;pose.prep.error=previousError;
    return true;
  }
}

