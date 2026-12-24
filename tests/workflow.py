from pathlib import Path
import shutil
import subprocess
import yaml

workflow=yaml.load(Path('.github/workflows/ios.yml').read_text(),Loader=yaml.BaseLoader)
assert workflow['on']['workflow_dispatch']['inputs']['operation']['default']=='compile'
jobs=workflow['jobs']
assert "inputs.operation == 'upload'" in jobs['compile']['steps'][-1]['if']
assert "inputs.operation != 'status'" in jobs['interface']['if']
assert jobs['compile']['needs']=='interface'
assert "inputs.operation == 'status'" in jobs['status']['if']
assert jobs['status']['steps'][-1]['run']=='node testflight.cjs'
assert len(jobs['status']['steps'])==2
env=dict(GITHUB_REPOSITORY='nickshank10-ship-it/SummitSketch-iOS',GITHUB_REF='refs/heads/main',GITHUB_EVENT_NAME='workflow_dispatch',STATUS_BUILD='5',KEY='FAKE_CANARY')
result=subprocess.run([shutil.which('node'),'testflight.cjs'],env=env,capture_output=True)
assert result.returncode==1 and b'FAKE_CANARY' not in result.stderr+result.stdout
assert b'Unable to confirm' in result.stderr
print('Workflow gates and missing credentials check passed')
assert "inputs.operation == 'access'" in jobs['status']['if']
assert "inputs.operation != 'access'" in jobs['interface']['if']
assert jobs['status']['steps'][-1]['env']['OPERATION']=='${{ inputs.operation }}'
beta=Path('beta.sh').read_text()
assert beta.index('node testflight.cjs access') < beta.index('verify_archive.py --settings') < beta.index('mktemp') < beta.index('-allowProvisioningUpdates')
result=subprocess.run([shutil.which('node'),'testflight.cjs','access'],env=dict(env,ID='fixture',ISSUER='fixture'),capture_output=True)
assert result.returncode==1 and b'FAKE_CANARY' not in result.stderr+result.stdout
print('Read-only access isolation and pre-provisioning order passed')
