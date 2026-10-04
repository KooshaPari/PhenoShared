import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/domain.dart';
import 'package:pose_roulette/preparation_job.dart';
import 'package:pose_roulette/manual_mask_commit.dart';

PreparationJob job(int n)=>PreparationJob(jobId:'manual-$n',generation:n,
  sourceRevision:'reference',startedAt:0,deadline:30000);
void main(){
  test('timeout rollback precedes terminal snapshot despite queued candidate save',()async{
    final directory=await Directory.systemTemp.createTemp('manual-rollback-');
    final deck=Deck()..directory=directory;
    try{
      for(final name in ['123.png','123-mask.png','123-manual-1.png']){
        await File('${directory.path}/$name').writeAsBytes([1]);
      }
      final attempt=job(1),oldPath='${directory.path}/123-mask.png';
      final pose=Pose('123','Reference','${directory.path}/123.png',maskPath:oldPath);
      pose.prep.job=attempt;pose.prep.ready=true;pose.prep.stage='Prior ready';deck.poses.add(pose);
      final commit=ManualMaskCommit(pose,attempt,'${directory.path}/123-manual-1.png');commit.stage();
      final pending=deck.save();
      expect(commit.rollback(),true);
      attempt.finish('ready-with-warning',30000);
      final terminal=deck.save();
      await Future.wait([pending,terminal]);
      final reloaded=Deck();await reloaded.load(storageDirectory:directory);
      expect(reloaded.poses.single.maskPath,oldPath);
      expect(reloaded.poses.single.prep.job!.terminalState,'ready-with-warning');
      expect(reloaded.poses.single.prep.stage,'Prior ready');reloaded.dispose();
    }finally{deck.dispose();await directory.delete(recursive:true);}
  });
  test('late rollback cannot overwrite newer attempt candidate',(){
    final pose=Pose('123','Reference','ref',maskPath:'old');
    final first=job(1);pose.prep.job=first;
    final old=ManualMaskCommit(pose,first,'first');old.stage();old.rollback();
    final second=job(2);pose.prep.job=second;
    final newer=ManualMaskCommit(pose,second,'second');newer.stage();
    expect(old.rollback(),false);expect(pose.maskPath,'second');
    expect(pose.prep.job,same(second));
  });
  test('confirmed guide cannot be rolled back during page disposal',(){
    final pose=Pose('123','Reference','ref',maskPath:'old');
    final attempt=job(1);pose.prep.job=attempt;
    final commit=ManualMaskCommit(pose,attempt,'new');commit.stage();commit.confirm();
    attempt.finish('ready',100,revision:1);
    expect(commit.rollback(),false);expect(pose.maskPath,'new');
  });
  test('cancelled attempt cannot stage or confirm a late candidate',(){
    final pose=Pose('123','Reference','ref',maskPath:'old');
    final attempt=job(1);pose.prep.job=attempt;
    final commit=ManualMaskCommit(pose,attempt,'new');attempt.finish('cancelled',100);
    expect(commit.stage,throwsStateError);expect(commit.confirm,throwsStateError);
    expect(pose.maskPath,'old');
  });
}
