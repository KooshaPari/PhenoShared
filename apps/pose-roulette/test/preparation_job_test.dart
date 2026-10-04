import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/preparation_job.dart';

PreparationJob job()=>PreparationJob(jobId:'job-1',generation:2,
  sourceRevision:'immutable-reference.png',startedAt:1000,deadline:9000);

void main(){
  test('measured stages and deadline do not create a percentage or ETA',(){
    final j=job();j.enter('segmentation',1300);j.enter('cache-write',2100);
    expect(j.stages.map((s)=>s['durationMs']).toList(),[300,800]);
    expect(j.overBudget(8999),false);expect(j.overBudget(9000),true);
    expect(j.json().containsKey('progress'),false);expect(j.json().containsKey('eta'),false);
  });
  test('all terminal states reject late publication and terminal replacement',(){
    for(final terminal in PreparationJob.terminalStates){
      final j=job();expect(j.finish(terminal,2300,revision:3),true);
      expect(j.enter('late-mask',2500),false);
      expect(j.finish('failed',2700),false);
      expect(j.terminalState,terminal);expect(j.resultRevision,3);
    }
  });
  test('round-trip retains lifecycle identity, timing and terminal outcome',(){
    final j=job();j.enter('pose-extraction',1600);j.finish('ready-with-warning',2400,revision:2);
    final restored=PreparationJob.fromJson(j.json())!;
    expect(restored.json(),j.json());
    expect(PreparationJob.fromJson({'jobId':'broken'}),null);
    expect(PreparationJob.fromJson({...j.json(),'terminalState':'processing'}),null);
  });
  test('backwards wall clock never invents negative measured durations',(){
    final j=job();j.enter('mask-validation',1200);j.enter('cache-write',1100);
    expect(j.lastProgressAt,1200);expect(j.stages.last['durationMs'],0);
  });
}
