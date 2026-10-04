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
  bool get active=>terminalState==null;
  bool overBudget(int now)=>active&&now>=deadline;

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
    enter('complete',now);terminalState=state;
    finishedAt=lastProgressAt;resultRevision=revision;
    return true;
  }
  Map<String,dynamic> json()=>{
    'jobId':jobId,'generation':generation,'sourceRevision':sourceRevision,
    'stage':stage,'startedAt':startedAt,'lastProgressAt':lastProgressAt,
    'attempt':attempt,'deadline':deadline,'resultRevision':resultRevision,
    'terminalState':terminalState,'finishedAt':finishedAt,
    'stageStartedAt':_stageStartedAt,'stages':stages.map((s)=>Map<String,dynamic>.from(s)).toList()};

  static PreparationJob? fromJson(Object? raw) {
    if(raw is! Map)return null;
    final j=Map<String,dynamic>.from(raw);
    if(j['jobId'] is! String||j['sourceRevision'] is! String||
       j['generation'] is! int||j['startedAt'] is! int||j['deadline'] is! int)return null;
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
        if(s is Map&&s['stage'] is String&&s['durationMs'] is int){
          job.stages.add(Map<String,dynamic>.from(s));
        }
      }
    }
    return job;
  }
}
