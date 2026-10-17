import ast,asyncio,json,sys,tempfile,types,unittest,urllib.request
from pathlib import Path
from unittest.mock import AsyncMock,patch
sys.path.insert(0,str(Path(__file__).parent))

class Interruptions(unittest.IsolatedAsyncioTestCase):
 async def exercise(self,exception):
  tree=ast.parse((Path(__file__).parent/'worker.py').read_text())
  function=next(n for n in tree.body if isinstance(n,ast.AsyncFunctionDef) and n.name=='attach_pinned_target')
  bootstrap=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='pinned_contract')
  records={}
  namespace={'__file__':str(Path(__file__).parent/'worker.py'),'asyncio':asyncio,'json':json,'os':__import__('os'),'urllib':__import__('urllib'),'atomic':lambda p,v:records.update({p.name:v})}
  exec(compile(ast.Module(body=[bootstrap,function],type_ignores=[]),'<candidate-function>','exec'),namespace)
  class Process:
   returncode=None
   terminated=False
   async def communicate(self):return b'partial output',b'partial error'
   def terminate(self):self.terminated=True;self.returncode=-15
   def kill(self):self.returncode=-9
  proc=Process();real_wait_for=asyncio.wait_for;calls=0
  async def bounded(awaitable,timeout):
   nonlocal calls
   calls+=1
   if calls==1:
    # Allow the mocked communicate task to start; no real process is launched.
    await asyncio.sleep(0)
    raise exception
   return await real_wait_for(awaitable,timeout)
  import io
  response=io.BytesIO(json.dumps([{'id':'A','type':'page','url':'about:blank'}]).encode())
  with tempfile.TemporaryDirectory() as raw:
   root=Path(raw).resolve();run=root/('a'*32);run.mkdir();socket=root/'socket';socket.mkdir(mode=0o700)
   module=types.SimpleNamespace(select_pinned_target=lambda *x:None)
   with patch.dict(sys.modules,{'target_correlation':module}),patch('urllib.request.urlopen',return_value=response),patch('asyncio.create_subprocess_exec',new=AsyncMock(return_value=proc)) as spawn,patch('asyncio.wait_for',new=bounded):
    with self.assertRaises(type(exception)):
     await namespace['attach_pinned_target']({'binary':'/p/agent-browser'},{'ws_url':'ws://127.0.0.1:123/devtools/browser/a','cdp_url':'http://127.0.0.1:123'},run,socket)
    self.assertEqual(spawn.await_count,1)
    self.assertTrue(proc.terminated)
    result=records['attach-interruption.json']
    self.assertTrue(result['cli_reaped']);self.assertEqual(result['stdout'],'partial output');self.assertEqual(result['stderr'],'partial error')
 async def test_timeout_retains_output_and_reaps_one_cli(self):await self.exercise(asyncio.TimeoutError())
 async def test_cancel_retains_output_and_reaps_one_cli(self):await self.exercise(asyncio.CancelledError())
if __name__=='__main__':unittest.main()
