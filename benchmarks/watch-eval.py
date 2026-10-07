import sys,time,json,platform,re
rows=[tuple(map(int,x.split('\t'))) for x in open(sys.argv[1]).read().strip().splitlines()]
def run():
 count=total=0
 for _ in range(20):
  for p,b,stock,confirmed,fresh,currency in rows:
   if p>=0 and p<b and stock==confirmed==fresh==currency==1:
    count+=1;total+=p
 return {'count':count,'sum':total}
for _ in range(3):run()
times=[]
for _ in range(9):
 start=time.perf_counter_ns();answer=run();times.append((time.perf_counter_ns()-start)/1e6)
print(json.dumps({'runtime':platform.python_version(),'answer':answer,'batch_ms':times,'operations_per_batch':len(rows)*20,'rss_method':'Linux /proc/self/status VmHWM','max_rss_kib':int(re.search(r'^VmHWM:\s+(\d+)',open('/proc/self/status').read(),re.M).group(1))}))
