"""Exercise beta.sh without Apple connections, real credentials or Xcode."""
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

fake = r'''#!/usr/bin/env python3
import json, os, plistlib, sys
from pathlib import Path
tool = Path(sys.argv[0]).name
args = sys.argv[1:]
fail = os.environ["FAIL"]
def record(stage):
    with open("calls", "a") as f:
        print(stage, file=f)
    if stage == fail:
        sys.exit(7)
if tool == "node":
    assert args == ["testflight.cjs", "access"]
    assert os.environ["KEY"] == "synthetic-canary"
    record("access")
    sys.exit()
assert all(k not in os.environ for k in ("KEY","ID","ISSUER"))
team="69UM8GNTG3"
bundle="com.nickshank.summitsketch"
if tool == "codesign":
    assert args == ["--verify","--strict","--deep","Summit.xcarchive/Products/Applications/SummitSketch.app"]
    record("signature")
elif "-showBuildSettings" in args:
    record("settings")
    settings=dict(PRODUCT_BUNDLE_IDENTIFIER=bundle, DEVELOPMENT_TEAM=team,
                  CONFIGURATION="Release", PLATFORM_NAME="iphoneos",
                  FULL_PRODUCT_NAME="SummitSketch.app", MARKETING_VERSION="0.1.0",
                  PRODUCT_TYPE="com.apple.product-type.application")
    print(json.dumps([dict(target="Other" if fail=="target" else "SummitSketch",buildSettings=settings)]))
elif args == ["-help"]:
    record("help")
    if fail!="unsupported":
        print("testFlightInternalTestingOnly")
else:
    if args[-1]=="archive":
        assert "CURRENT_PROJECT_VERSION=27" in args
        assert "CODE_SIGNING_ALLOWED=NO" in args
        assert "-allowProvisioningUpdates" not in args and "-authenticationKeyPath" not in args
        assert not list(Path(os.environ["RUNNER_TEMP"]).rglob("*.p8"))
        record("archive")
        root=Path("Summit.xcarchive")
        app=root/"Products/Applications/SummitSketch.app"
        app.mkdir(parents=True)
        (app/"SummitSketch").write_bytes(b"fixture binary")
        props=dict(CFBundleIdentifier=bundle,CFBundleVersion="27")
        (root/"Info.plist").write_bytes(plistlib.dumps(dict(ApplicationProperties=props)))
        info=dict(CFBundleIdentifier=bundle,CFBundleVersion="27", CFBundleShortVersionString="0.1.0", CFBundleExecutable="SummitSketch",UIDeviceFamily=[1,2],
                  CFBundleSupportedPlatforms=["iPhoneOS"],NSCameraUsageDescription="Photo",
                  NSPhotoLibraryUsageDescription="Select")
        (app/"Info.plist").write_bytes(plistlib.dumps(info))
        (app/"index.html").write_text("wrong" if fail=="content" else "test")
    else:
        key=Path(args[args.index("-authenticationKeyPath")+1])
        assert key.stat().st_mode & 0o777 == 0o600
        assert key.read_text().strip()=="synthetic-canary"
        assert "-allowProvisioningUpdates" in args
        assert args[0]=="-exportArchive"
        opts=plistlib.loads(Path(args[args.index("-exportOptionsPlist")+1]).read_bytes())
        assert opts["testFlightInternalTestingOnly"] is True
        assert opts["teamID"]==team and opts["destination"]=="upload"
        assert opts["manageAppVersionAndBuildNumber"] is False
        record("export")
'''

stages = ["access","settings","help","archive","export"]
cases = {"operation":0,"branch":0,"missing":0,"target":2,"unsupported":3,"content":4,
         **{stage:i+1 for i,stage in enumerate(stages)}, "success":5}
for case, count in cases.items():
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        for name in ("node","xcodebuild","codesign"):
            tool=root/name
            tool.write_text(fake)
            tool.chmod(0o700)
        for name in ("beta.sh","verify_archive.py"):
            shutil.copy(name,root)
        (root/"App").mkdir()
        (root/"App/index.html").write_text("test")
        (root/"calls").touch()
        env=dict(PATH=tmp+os.pathsep+os.environ["PATH"],RUNNER_TEMP=tmp,
                 GITHUB_REPOSITORY="nickshank10-ship-it/SummitSketch-iOS",
                 GITHUB_REF="refs/heads/main" if case!="branch" else "refs/heads/other",
                 GITHUB_EVENT_NAME="workflow_dispatch",GITHUB_RUN_NUMBER="27",
                 OPERATION="compile" if case=="operation" else "upload",
                 KEY="" if case=="missing" else "synthetic-canary",ID="TEST",ISSUER="fixture",FAIL=case)
        result=subprocess.run(["bash","beta.sh"],cwd=root,env=env,capture_output=True,timeout=15)
        assert (result.returncode==0)==(case=="success"), case
        assert (root/"calls").read_text().splitlines()==stages[:count], case
        assert not list(root.glob("summit.*")) and not list(root.rglob("*.p8")), case
        assert b"synthetic-canary" not in result.stdout+result.stderr, case
print(f"{len(cases)} simulated beta.sh release paths passed, including key cleanup")
