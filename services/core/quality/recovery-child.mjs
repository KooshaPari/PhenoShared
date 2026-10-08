// Disposable test subprocess only. No fault controls exist in production routes.
import { nativeDatabase } from '../src/database.mjs';
import { createCoreServer } from '../src/service.mjs';
const url=new URL(process.env.CORE_QA_RUNTIME_DATABASE_URL);
if(url.hostname!=='127.0.0.1'||!/^shopping_home_qa_[a-z0-9_]+$/.test(url.pathname.slice(1)))throw new Error('unsafe_qa_configuration');
const native=nativeDatabase(url.href),fault=process.env.CORE_QA_PRIVATE_FAULT;
const hold=()=>new Promise(()=>{});
const database={
  close:()=>native.close(),
  async transaction(fn){
    const result=await native.transaction(async tx=>{
      const out=await fn(tx);
      if(fault==='before_commit'&&out.status===200&&out.body?.version===2){process.send({event:'before_commit'});await hold();}
      return out;
    });
    if(fault==='after_commit'&&result.status===200&&result.body?.version===2){process.send({event:'after_commit'});await hold();}
    return result;
  }
};
const server=createCoreServer(database);
server.listen(0,'127.0.0.1',()=>process.send({event:'listening',port:server.address().port}));
process.on('message',async message=>{
  if(message.event==='stop'){await new Promise(r=>server.close(r));await database.close();process.exit(0);}
});
