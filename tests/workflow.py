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

from simulator import destination
runtime='com.apple.CoreSimulator.SimRuntime.iOS-'
phone=dict(name='iPhone 16', isAvailable=True, udid='abcdef12-3456-7890-abcd-123456789012')
new=dict(phone, udid='11111111-2222-3333-4444-555555555555')
excluded={runtime+'16-4':[phone],runtime+'26-3':[dict(phone,isAvailable=False),dict(phone,name='iPad Pro'),dict(phone,udid='bad')], 'com.apple.CoreSimulator.SimRuntime.tvOS-26-1':[phone]}
try:
    destination(excluded)
except SystemExit:
    pass
else:
    raise AssertionError('Selected unsuitable simulator')
assert destination({**excluded,runtime+'18-4':[phone],runtime+'26-2':[new]})==new['udid']
assert destination({runtime+'26-2':[dict(phone,name='iPhone 17 Pro')],runtime+'26-2-1':[new]})==new['udid']
sdk, setup, device_build, smoke = jobs['compile']['steps'][1:5]
assert 'xcrun --sdk iphoneos --show-sdk-version' in sdk['run'] and 'GITHUB_ENV' in sdk['run']
assert 'xcodegen generate' in setup['run'] and 'xcodebuild' not in setup['run']
assert device_build['if'] == "github.event_name == 'push' || inputs.operation == 'compile'"
assert 'generic/platform=iOS' in device_build['run']
assert 'CODE_SIGNING_ALLOWED=NO archive' in beta
assert 'if' not in smoke and 'continue-on-error' not in smoke and 'env' not in smoke
assert 'xcodebuild test' in smoke['run'] and 'platform=iOS Simulator' in smoke['run']
project=yaml.safe_load(Path('project.yml').read_text())['targets']
assert project['SummitSketch']['scheme']['testTargets']==['SummitSketchUITests']
assert project['SummitSketchUITests']['type']=='bundle.ui-testing'
assert project['SummitSketchUITests']['settings']['base']['TEST_TARGET_NAME']=='SummitSketch'
assert 'SummitSketchUITests/LaunchTests/testBundledMeasurementInterface' in smoke['run']
assert 'func testBundledMeasurementInterface()' in Path('UITests/LaunchTests.swift').read_text()
print('Simulator selection, UI test wiring and required pre-upload gate passed')
observed = dict(phone, name="iPhone SE (3rd generation)", udid="223EC9CF-EABB-42DE-BEB3-C4F77EDC478F")
assert destination({runtime+"26-2":[observed]}) == observed["udid"]
assert destination({runtime+"26-2":[observed,phone]}) == phone["udid"].upper()
assert jobs['compile']['steps'][-1]['env']['OPERATION']=='${{ inputs.operation }}'

preflight=jobs['interface']['steps'][1]
assert preflight['if']==jobs['compile']['steps'][-1]['if']
assert 'node testflight.cjs access' in preflight['run']
assert 'AFTER_UPLOAD' not in jobs['compile']['steps'][-1]['run']
for attempt, expected in [('1',b'Missing Apple credentials'),('2',b'Re-running an upload')]:
    result=subprocess.run(['bash','-e','-c',preflight['run']],env=dict(env,GITHUB_RUN_ATTEMPT=attempt),capture_output=True)
    assert result.returncode==1 and expected in result.stdout and b'FAKE_CANARY' not in result.stdout+result.stderr
processing=jobs['processing']
assert processing['needs']=='compile' and "needs.compile.result == 'success'" in processing['if']
assert "inputs.operation == 'upload'" in processing['if']
assert processing['runs-on']=='ubuntu-latest'
assert len(processing['steps'])==2 and processing['steps'][1]['run']=='node testflight.cjs'
assert processing['steps'][1]['env']['STATUS_BUILD']=='${{ github.run_number }}'
assert processing['steps'][1]['env']['AFTER_UPLOAD']=='true'
assert all(job['steps'][0]['with']['persist-credentials']=='false' for job in jobs.values())
print('Pre-macOS credential gate, retry prevention and separate read-only processing passed')
concurrency=workflow['concurrency']
assert concurrency['cancel-in-progress']=='false'
upload_condition=preflight['if']
operation_check="github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main' && inputs.operation == 'upload'"
assert upload_condition==operation_check
assert concurrency['group']=="${{ "+operation_check+" && 'summitsketch-internal-upload' || github.run_id }}"
print('Internal uploads are serialized without blocking compile or status runs')
