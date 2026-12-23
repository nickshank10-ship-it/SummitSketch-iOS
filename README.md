# SummitSketch
Private alpha. Apple app 6851378373. Generate with swift icon.swift and xcodegen generate on macOS. Open SummitSketch.xcodeproj. Test with node tests/math.cjs, node tests/perspective.cjs and Python Playwright with Chromium installed, python tests/ui.py. Open App/index.html directly for the offline interface without RealityKit or StoreKit.

Start a new project before field use. One local draft stored in IndexedDB. Captures are downsampled JPEGs. Fit one rectangular gable or equal pitch hip building. Trace a known length in each face plane on straight-on photos, then target edges. Use a symmetric gable end for pitch. Use a licensed orthorectified satellite image with scale bar and mark front then side roof edges. The 5% comparison is an engineering screen, not an accuracy claim. Check all dimensions independently. No automatic imagery feed, mesh fitting or automatic feature detection yet. Test on real supported devices before relying on reconstruction.

Prior work adapted from Roof Measure Pro and XLS to ESX Converter. Footprint XML is experimental. No native roof records or ESX packaging yet. Validate through authorized Xactimate integration and round-trip in desktop Sketch. Plans preview only, monthly product suffixes field, pro and unlimited. Need App Store Connect product setup, transaction verification and account report metering before sales.

Run iOS beta manually from main for TestFlight after configuring approved ASC_PRIVATE_KEY (raw PEM), ASC_KEY_ID and ASC_ISSUER_ID as Actions secrets and provisioning signing assets. Verify the archive, Apple processing and internal group access independently. Never commit credentials.


## Oblique wall photographs

Choose Model → Measure from image → Angled. Supply the measured width and height of a large rectangle directly on the wall. Mark its corners clockwise starting at top left. Choose an edge, rectangular opening or centered gable in that same plane. The four-point transform corrects planar perspective only. Avoid lens distortion, recessed features and roof edges projecting beyond the wall. The data export retains the calibration points, image dimensions, target and raw result. Verify readings against an independent physical measurement. Synthetic tests do not establish field accuracy.

Only a manual run on main attempts signing after the mobile interface, calculation tests and unsigned compile pass. An absent credential fails the manual upload step. Push checks never read signing secrets.

## Internal build checks

Run node tests/capture.cjs and python3 -B tests/archive.py alongside the geometry tests. The photo mesh requires eight distinct ground photo slots. Exact repeats among additional photos are excluded. Unique files do not establish correct camera direction, overlap or accurate scale. Satellite slot 8 stays outside the reconstruction.

The manual workflow checks that Xcode supports internal-only exports and verifies the signed device archive against the expected app, team, build number, device families, camera and photo usage descriptions and current bundled interface. It requests TestFlight internal testing only and retains the workflow build number. A successful upload command still requires Apple processing and confirmation of an eligible internal tester assigned to that build.
