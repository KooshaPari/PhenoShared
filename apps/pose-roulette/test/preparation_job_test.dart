import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/preparation_job.dart';

PreparationJob job()=>PreparationJob(jobId:'job-1',generation:2,
  sourceRevision:'immutable-reference.png',startedAt:1000,deadline:9000);

void main(){
  test('overlapping lanes record independent durations rather than serial stage time',(){
    final j=job();j.startLane('pose-extraction',1100);j.startLane('fast-segmentation',1150);
    j.finishLane('fast-segmentation','completed',1400);
    j.finishLane('pose-extraction','failed',1800);
    expect(j.lanes['fast-segmentation']!['durationMs'],250);
    expect(j.lanes['pose-extraction']!['durationMs'],700);
    expect(j.lanes['pose-extraction']!['outcome'],'failed');
    j.finish('ready-with-warning',1900);
    expect(PreparationJob.fromJson(j.json())!.json(),j.json());
    expect(j.json()['modelInitialization'],'indeterminate');
    expect(j.finishLane('pose-extraction','completed',2000),false);
  });
  test('terminal cancellation closes pending lane and rejects late timing',(){
    final j=job();j.startLane('quality-pose',1100);j.startLane('quality-matte',1100);
    j.finishLane('quality-pose','reused',1100);j.finish('cancelled',1500);
    expect(j.lanes['quality-pose']!['durationMs'],0);
    expect(j.lanes['quality-matte']!['outcome'],'cancelled');
    expect(j.lanes['quality-matte']!['durationMs'],400);
    expect(j.startLane('late-lane',1600),false);
    expect(j.finishLane('quality-matte','completed',1700),false);
    expect(PreparationJob.fromJson(j.json())!.json(),j.json());
  });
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
  test('invalid persisted lifecycle cannot resurrect fabricated progress',(){
    final valid=job().json();
    for(final patch in <Map<String,dynamic>>[
      {'generation':-1},{'startedAt':-1},{'deadline':999},{'attempt':0},
      {'lastProgressAt':999},{'stageStartedAt':1001},{'finishedAt':999},
      {'resultRevision':-1},{'attempt':'two'},
    ]){
      expect(PreparationJob.fromJson({...valid,...patch}),isNull,reason:'$patch');
    }
  });
  test('non-string persisted keys fail safely rather than crashing deck load',(){
    expect(PreparationJob.fromJson({1:'unexpected',...job().json()}),isNull);
    final restored=PreparationJob.fromJson({...job().json(),'stages':[
      {1:'unexpected','stage':'decode','durationMs':20},
      {'stage':'segmentation','durationMs':-20},
      {'stage':'cache-write','durationMs':30},
    ]})!;
    expect(restored.stages.length,1);expect(restored.stages.single['durationMs'],30);
  });
}
