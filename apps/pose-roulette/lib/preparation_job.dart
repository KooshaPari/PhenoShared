/// Lifecycle evidence for one active reference-processing attempt. Durations
/// are measured; deadlines are engineering budgets, never progress or ETA.
class PreparationJob {
  PreparationJob({required this.jobId, required this.generation,
    required this.sourceRevision, required this.startedAt,
    required this.deadline, this.attempt=1, this.stage='decode'})
    : lastProgressAt=startedAt, _stageStartedAt=startedAt;

  static const terminalStates={
    'ready','ready-with-warning','failed','cancelled','superseded'};
  final String jobId, sourceRevision;
  final int generation, startedAt, deadline, attempt;
  int lastProgressAt, _stageStartedAt;
  String stage;
  String? terminalState;
  int? resultRevision, finishedAt;
  final List<Map<String,dynamic>> stages=[];
  final Map<String,Map<String,dynamic>> lanes={};
  bool get active=>terminalState==null;
  bool overBudget(int now)=>active&&now>=deadline;
  bool startLane(String name,int now){
    if(!active||lanes.containsKey(name))return false;
    lanes[name]={'startedAt':now<startedAt?startedAt:now,'finishedAt':null,
      'durationMs':null,'outcome':null};return true;
  }
  bool finishLane(String name,String outcome,int now){
    final lane=lanes[name];
    if(!active||lane==null||lane['outcome']!=null)return false;
    final begin=lane['startedAt'] as int,at=now<begin?begin:now;
    lane['finishedAt']=at;lane['durationMs']=at-begin;lane['outcome']=outcome;
    if(at>lastProgressAt)lastProgressAt=at;return true;
  }

  bool enter(String next,int now) {
    if(!active)return false;
    final at=now<lastProgressAt?lastProgressAt:now;
    if(next!=stage){
      stages.add({'stage':stage,'startedAt':_stageStartedAt,
        'endedAt':at,'durationMs':at-_stageStartedAt});
      stage=next;_stageStartedAt=at;
    }
    lastProgressAt=at;
    return true;
  }
  bool finish(String state,int now,{int? revision}) {
    if(!terminalStates.contains(state))throw ArgumentError.value(state,'state');
    if(!active)return false;
    for(final name in lanes.keys){
      if(lanes[name]!['outcome']==null)finishLane(name,
        state=='superseded'?'superseded':state=='cancelled'?'cancelled':'interrupted',now);
    }
    enter('complete',now);terminalState=state;
    finishedAt=lastProgressAt;resultRevision=revision;
    return true;
  }
  Map<String,dynamic> json()=>{
    'jobId':jobId,'generation':generation,'sourceRevision':sourceRevision,
    'stage':stage,'startedAt':startedAt,'lastProgressAt':lastProgressAt,
    'attempt':attempt,'deadline':deadline,'resultRevision':resultRevision,
    'terminalState':terminalState,'finishedAt':finishedAt,
    'modelInitialization':'indeterminate',
    'lanes':{for(final entry in lanes.entries)entry.key:Map<String,dynamic>.from(entry.value)},
    'stageStartedAt':_stageStartedAt,'stages':stages.map((s)=>Map<String,dynamic>.from(s)).toList()};

  static PreparationJob? fromJson(Object? raw) {
    if(raw is! Map||raw.keys.any((key)=>key is! String))return null;
    final j=Map<String,dynamic>.from(raw);
    if(j['jobId'] is! String||j['sourceRevision'] is! String||
       j['generation'] is! int||j['startedAt'] is! int||j['deadline'] is! int)return null;
    if((j['generation'] as int)<0||(j['startedAt'] as int)<0||
       (j['deadline'] as int)<(j['startedAt'] as int))return null;
    final attempt=j['attempt']??1,last=j['lastProgressAt']??j['startedAt'],
      stageStart=j['stageStartedAt']??j['startedAt'];
    if(attempt is! int||attempt<1||last is! int||last<(j['startedAt'] as int)||
       stageStart is! int||stageStart<(j['startedAt'] as int)||stageStart>last)return null;
    final revision=j['resultRevision'],finished=j['finishedAt'];
    if(revision!=null&&(revision is! int||revision<0))return null;
    if(finished!=null&&(finished is! int||finished<last))return null;
    final terminal=j['terminalState'];
    if(terminal!=null&&!terminalStates.contains(terminal))return null;
    final job=PreparationJob(jobId:j['jobId'],sourceRevision:j['sourceRevision'],
      generation:j['generation'],startedAt:j['startedAt'],deadline:j['deadline'],
      attempt:j['attempt'] is int?j['attempt']:1,stage:j['stage'] is String?j['stage']:'decode');
    job.lastProgressAt=j['lastProgressAt'] is int?j['lastProgressAt']:job.startedAt;
    job._stageStartedAt=j['stageStartedAt'] is int?j['stageStartedAt']:job.startedAt;
    job.terminalState=terminal;
    job.resultRevision=j['resultRevision'] is int?j['resultRevision']:null;
    job.finishedAt=j['finishedAt'] is int?j['finishedAt']:null;
    if(j['stages'] is List){
      for(final s in (j['stages'] as List).take(100)){
        if(s is Map&&s.keys.every((key)=>key is String)&&s['stage'] is String&&
            s['durationMs'] is int&&(s['durationMs'] as int)>=0){
          job.stages.add(Map<String,dynamic>.from(s));
        }
      }
    }
    if(j['lanes'] is Map){
      for(final entry in (j['lanes'] as Map).entries.take(20)){
        if(entry.key is! String||entry.value is! Map)continue;
        final lane=entry.value as Map,begin=lane['startedAt'],end=lane['finishedAt'],
          duration=lane['durationMs'],outcome=lane['outcome'];
        if(begin is! int||begin<job.startedAt)continue;
        if(outcome==null){
          if(end!=null||duration!=null||terminal!=null)continue;
        }else if(outcome is! String||end is! int||end<begin||
            duration is! int||duration!=end-begin)continue;
        job.lanes[entry.key as String]={'startedAt':begin,'finishedAt':end,
          'durationMs':duration,'outcome':outcome};
      }
    }
    return job;
  }
}
