import plistlib
import tempfile
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from verify_archive import options, TEAM, BUNDLE

with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    source = root / 'source.html'
    source.write_bytes(b'measurements')
    app = root / 'Products/Applications/SummitSketch.app'
    app.mkdir(parents=True)
    (app / 'index.html').write_bytes(source.read_bytes())
    props = dict(Team=TEAM, CFBundleIdentifier=BUNDLE, CFBundleVersion="27")
    info = dict(CFBundleIdentifier=BUNDLE, CFBundleVersion="27", CFBundleShortVersionString="0.1.0", CFBundleExecutable="SummitSketch", UIDeviceFamily=[1,2],
                CFBundleSupportedPlatforms=["iPhoneOS"], NSCameraUsageDescription="Capture",
                NSPhotoLibraryUsageDescription="Select")

    def run(meta=props, product=info):
        (root / 'Info.plist').write_bytes(plistlib.dumps(dict(ApplicationProperties=meta)))
        (app / 'Info.plist').write_bytes(plistlib.dumps(product, fmt=plistlib.FMT_BINARY))
        return options(root, "27", source)

    def rejected(*args):
        try:
            run(*args)
        except ValueError:
            return
        raise AssertionError("Incorrect archive accepted")

    rejected()
    executable = app / "SummitSketch"
    executable.touch()
    rejected()
    executable.write_bytes(b"fixture binary")
    export = run()
    assert export['testFlightInternalTestingOnly'] is True
    assert export['manageAppVersionAndBuildNumber'] is False
    assert export['teamID'] == TEAM and export['destination'] == "upload"
    unsigned = {k:v for k,v in props.items() if k != "Team"}
    assert run(unsigned) == export
    assert run(dict(unsigned, Team="")) == export
    rejected(dict(unsigned, Team=" "))
    rejected(dict(unsigned, SigningIdentity="unexpected"))
    for key in props:
        rejected({**props, key:"wrong"})
    rejected(props, dict(info, CFBundleShortVersionString="0.2.0"))
    for key in info:
        rejected(props, {k:v for k,v in info.items() if k != key})
    rejected(props, dict(info, CFBundleSupportedPlatforms=['iPhoneSimulator']))
    rejected(props, dict(info, UIDeviceFamily=[1]))
    (app / 'index.html').write_bytes(b'old')
    rejected()
    print('Internal export settings verified. All 19 invalid archive fixtures rejected.')

from verify_archive import check_settings
settings = dict(PRODUCT_BUNDLE_IDENTIFIER=BUNDLE, DEVELOPMENT_TEAM=TEAM,
                CONFIGURATION="Release", PLATFORM_NAME="iphoneos",
                FULL_PRODUCT_NAME="SummitSketch.app", MARKETING_VERSION="0.1.0",
                PRODUCT_TYPE="com.apple.product-type.application")
target = dict(target="SummitSketch", buildSettings=settings)
check_settings([target])
bad = [[], [target, target], [dict(target, target="Other")]]
for name in settings:
    bad.append([dict(target, buildSettings={**settings, name:"wrong"})])
for rows in bad:
    try:
        check_settings(rows)
    except ValueError:
        continue
    raise AssertionError("Unexpected signing target accepted")
print(f'All {len(bad)} invalid release target fixtures rejected before provisioning.')
