"""Exercise the complete real attach function with fake process/CDP transports."""
import importlib.util,io,json,sys,tempfile,types,unittest
from pathlib import Path
from unittest.mock import AsyncMock,patch

PAGE={'id':'ORIGINAL','type':'page','url':'about:blank'}
ROOT=Path(__file__).resolve().parent

class ActualAttachPath(unittest.IsolatedAsyncioTestCase):
 async def exercise(self,output=None,returncode=0,post=None):
  if output is None:
   output=json.dumps({'success':True,'data':{'tabs':[{**PAGE,'targetId':'ORIGINAL','active':True}]}})
  calls=[]
  class Poison(types.ModuleType):
   __file__='/poisoned/attach_contract.py'
   def __getattr__(self,name):calls.append(name);raise AssertionError('bare import consulted poisoned module')
  class Process:
   async def communicate(self):return output.encode(),b'CLI diagnostic'
  process=Process();process.returncode=returncode
  with tempfile.TemporaryDirectory() as raw,tempfile.TemporaryDirectory() as shadow:
   directory=Path(raw).resolve();run=directory/('a'*32);run.mkdir();socket=directory/'socket';socket.mkdir(mode=0o700)
   (Path(shadow)/'attach_contract.py').write_text("raise AssertionError('shadow file executed')")
   spec=importlib.util.spec_from_file_location('actual_candidate_worker',ROOT/'worker.py');worker=importlib.util.module_from_spec(spec)
   # Import defines functions only; __main__ browser path is never entered.
   spec.loader.exec_module(worker)
   runtime={'ws_url':'ws://127.0.0.1:123/devtools/browser/owned','cdp_url':'http://127.0.0.1:123'}
   observations=[io.BytesIO(json.dumps([PAGE]).encode()),io.BytesIO(json.dumps(post if post is not None else [PAGE]).encode())]
   error=None
   with patch.dict(sys.modules,{'attach_contract':Poison('attach_contract')}),patch.object(sys,'path',[shadow,*sys.path]),patch('urllib.request.urlopen',side_effect=observations) as cdp,patch('asyncio.create_subprocess_exec',new=AsyncMock(return_value=process)) as spawn:
    try:await worker.attach_pinned_target({'binary':'/owned/agent-browser'},runtime,run,socket)
    except Exception as exc:error=exc
   self.assertEqual(calls,[])
   self.assertEqual(spawn.await_count,1)
   self.assertEqual(spawn.await_args.args,('/owned/agent-browser','--session','public-'+run.name,'--cdp',runtime['ws_url'],'--pin-tab','--json','tab','list'))
   self.assertNotIn('AGENT_BROWSER_NAMESPACE',spawn.await_args.kwargs['env'])
   result=json.loads((run/'attach-preflight.json').read_text())
   self.assertEqual(result['returncode'],returncode)
   self.assertEqual(result['stderr'],'CLI diagnostic')
   if error is None:
    self.assertEqual(runtime['target_id'],'ORIGINAL')
    self.assertEqual(cdp.call_count,2)
    self.assertEqual(json.loads((run/'target-correlation.json').read_text())['target_id'],'ORIGINAL')
    self.assertEqual(json.loads((run/'import-provenance.json').read_text())['contract']['path'],str(ROOT/'attach_contract.py'))
   else:
    self.assertFalse((run/'target-correlation.json').exists())
   return error

 async def test_success_uses_verified_contract_despite_poisoned_import(self):
  self.assertIsNone(await self.exercise())
 async def test_exit_zero_unchanged_seed_without_response_is_rejected(self):
  self.assertIsInstance(await self.exercise(output='{}'),ValueError)
 async def test_cli_nonzero_retains_diagnostics(self):
  self.assertIsInstance(await self.exercise(returncode=7),RuntimeError)
 async def test_independent_post_cdp_wrong_target_is_rejected(self):
  self.assertIsInstance(await self.exercise(post=[{**PAGE,'id':'WRONG'}]),ValueError)
 async def test_additional_blank_target_is_rejected(self):
  self.assertIsInstance(await self.exercise(post=[PAGE,{**PAGE,'id':'EXTRA'}]),ValueError)

if __name__=='__main__':unittest.main()
