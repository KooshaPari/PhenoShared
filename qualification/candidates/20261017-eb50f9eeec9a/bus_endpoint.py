import os
from pathlib import Path

def bounded_bus_endpoint(runtime_dir, run_id):
    if len(run_id)!=32 or any(c not in '0123456789abcdef' for c in run_id):
        raise ValueError('Expected UUID hex run identity')
    target=Path(runtime_dir)/('bq-'+run_id)/'no-bus'
    if len(os.fsencode(str(target)))>107:
        raise ValueError('Unix socket path exceeds Linux sockaddr_un pathname budget')
    return 'unix:path='+str(target)
