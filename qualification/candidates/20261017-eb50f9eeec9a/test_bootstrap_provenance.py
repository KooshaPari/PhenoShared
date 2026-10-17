import ast,os,sys,tempfile,unittest
from pathlib import Path
from unittest.mock import patch

class BootstrapProvenance(unittest.TestCase):
 def test_both_entrypoints_ignore_shadow_and_reject_substitution(self):
  root=Path(__file__).parent
  for filename in ['worker.py','attach_controller.py']:
   with self.subTest(filename=filename),tempfile.TemporaryDirectory() as raw,tempfile.TemporaryDirectory() as shadow:
    directory=Path(raw).resolve()
    contract=directory/'attach_contract.py';contract.write_bytes((root/'attach_contract.py').read_bytes())
    (Path(shadow)/'attach_contract.py').write_text("raise AssertionError('shadow executed')")
    source=ast.parse((root/filename).read_text())
    bootstrap=next(n for n in source.body if isinstance(n,ast.FunctionDef) and n.name=='pinned_contract')
    namespace={'__file__':str(directory/filename),'os':os}
    exec(compile(ast.Module(body=[bootstrap],type_ignores=[]),'<bootstrap>','exec'),namespace)
    with patch.object(sys,'path',[shadow,*sys.path]),patch.dict(sys.modules,{'attach_contract':object()}):
     result=namespace['pinned_contract']()
     self.assertEqual(result.__file__,str(contract))
     self.assertTrue(callable(result.attach_argv))
    contract.write_text("raise AssertionError('substitution executed')")
    with self.assertRaisesRegex(RuntimeError,'hash mismatch'):
     namespace['pinned_contract']()

if __name__=='__main__':unittest.main()
