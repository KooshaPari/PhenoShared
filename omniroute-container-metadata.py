import subprocess,json,pathlib
x=json.loads(subprocess.check_output(['podman','inspect','omniroute']))[0]
print('Relevant explicit container env names:',[v.split('=',1)[0] for v in x['Config']['Env'] if any(s in v.split('=',1)[0] for s in ['SECRET','ENCRYPT','DATA','AUTH','PASSWORD'])])
print('Entrypoint',x['Config']['Entrypoint'],'Cmd',x['Config']['Cmd'])
