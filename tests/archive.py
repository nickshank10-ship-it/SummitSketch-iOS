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
    info = dict(CFBundleIdentifier=BUNDLE, CFBundleVersion="27", UIDeviceFamily=[1,2],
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

    export = run()
    assert export['testFlightInternalTestingOnly'] is True
    assert export['manageAppVersionAndBuildNumber'] is False
    assert export['teamID'] == TEAM and export['destination'] == "upload"
    for key in props:
        rejected({**props, key:"wrong"})
    for key in info:
        rejected(props, {k:v for k,v in info.items() if k != key})
    rejected(props, dict(info, CFBundleSupportedPlatforms=['iPhoneSimulator']))
    rejected(props, dict(info, UIDeviceFamily=[1]))
    (app / 'index.html').write_bytes(b'old')
    rejected()
    print('Internal export settings verified. All 12 invalid archive fixtures rejected.')
