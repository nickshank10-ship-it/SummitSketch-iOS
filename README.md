# SummitSketch
Private alpha. Apple app 6851378373. Generate with swift icon.swift and xcodegen generate on macOS. Open SummitSketch.xcodeproj. Test with node tests/math.cjs, node tests/perspective.cjs and Python Playwright with Chromium installed, python tests/ui.py. Open App/index.html directly for the offline interface without RealityKit or StoreKit.

Start a new project before field use. One local draft stored in IndexedDB. Captures are downsampled JPEGs. Fit one rectangular gable or equal pitch hip building. Trace a known length in each face plane on straight-on photos, then target edges. Use a symmetric gable end for pitch. Use a licensed orthorectified satellite image with scale bar and mark all four corners in sequence, starting along the front roof edge. The 5% comparison is an engineering screen, not an accuracy claim. Check all dimensions independently. No automatic imagery feed, mesh fitting or automatic feature detection yet. Test on real supported devices before relying on reconstruction.

Prior work adapted from Roof Measure Pro and XLS to ESX Converter. Footprint XML is an experimental intermediate document for the converter. No native roof records or ESX packaging yet. Validate through authorized Xactimate integration and round-trip in desktop Sketch. Plans preview only, monthly product suffixes field, pro and unlimited. Need App Store Connect product setup, transaction verification and account report metering before sales.

Choose the upload operation of iOS beta manually from main for TestFlight after configuring approved ASC_PRIVATE_KEY (raw PEM), ASC_KEY_ID and ASC_ISSUER_ID as Actions secrets and provisioning signing assets. Verify the archive, Apple processing and internal group access independently. Never commit credentials.


## Oblique wall photographs

Choose Model → Measure from image → Angled. Supply the measured width and height of a large rectangle directly on the wall. Mark its corners clockwise starting at top left. Choose an edge, rectangular opening or centered gable in that same plane. The four-point transform corrects planar perspective only. Avoid lens distortion, recessed features and roof edges projecting beyond the wall. The data export retains the calibration points, image dimensions, target and raw result. Verify readings against an independent physical measurement. Synthetic tests do not establish field accuracy.

Only a manual run on main attempts signing after the mobile interface and calculation tests, iPhone simulator smoke test, and unsigned device archive succeed. An absent credential fails the manual upload step. Push checks never read signing secrets.

## Internal build checks

Run node tests/capture.cjs and python3 -B tests/archive.py alongside the geometry tests. The photo mesh requires eight distinct ground photo slots. Exact repeats among additional photos are excluded. Unique files do not establish correct camera direction, overlap or accurate scale. Satellite slot 8 stays outside the reconstruction.

The manual workflow checks that Xcode supports internal-only exports and verifies the signed device archive against the expected app, team, build number, device families, camera and photo usage descriptions and current bundled interface. It requests TestFlight internal testing only and retains the workflow build number. A successful upload command still requires Apple processing and confirmation of an eligible internal tester assigned to that build.

## Roof plan and quantities

For a single rectangular building, the printable report includes the roof perimeter with overhangs, ridge and hip geometry and a table of projected and sloped areas before waste. The front is at the bottom. Data JSON includes roofSchedule with facet IDs, zero-based mesh vertex references, surface and plan areas in square feet, squares and unique edges in feet. Shared edges reference both adjoining facet IDs. A square hip roof has one shared peak and no ridge segment. The model checks the facet areas and edge totals against the separate takeoff formulas. This checks internal agreement only. Field measurements still require verification.

Run node tests/roof.cjs for 216 combinations of shape, pitch and overhang, including square and nearly square footprints, and JSON and OBJ export checks.

## Exterior elevations

The report and JSON export contain four wall profiles. Coordinates use local feet from each elevation's lower left, viewed from outside. Gable rise is measured at the wall plane. Width and wall height exclude roof overhangs. Opening deductions describe areas only, without assumed locations.

Older projects retain a single unassigned opening deduction. Assign area moves all or part of that deduction to a wall without changing the building total. Editing a wall amount or tracing a new opening changes the total. Select the wall for corner photographs. Per-wall net areas remain pending until the unassigned balance is zero. Invalid wall deductions prevent a report. Run node tests/elevations.cjs for wall outlines, assignment, legacy drafts and export checks.


## Satellite comparison

Tap both ends of a scale bar with a known length in feet, then four consecutive roof corners including overhangs. Apply stores the points, image dimensions, scale, and trace timestamp. Reopening Compare restores the applied points. A replacement image clears the prior check and source label. Legacy three-corner traces require a fresh four-corner trace.

Each side and the traced polygon area must be within 5% of the model for the screen to pass. The comparison uses horizontal plan area. It can run as soon as building width, depth, and overhang are entered, even if pitch, height, or wall deductions are still pending. Width and depth are opposing-edge averages. Signed changes are relative to model values. A possible front-edge mix-up is flagged without changing the building. This beta requires each side and the reference to span at least 32 image pixels, opposing sides to agree within 5% of their mean and angles within 5 degrees of square. These are screening choices, not measured accuracy. The app cannot check imagery freshness, source authenticity, height or pitch. Run node tests/satellite.cjs for synthetic geometry and data checks.

## TestFlight verification

The manual workflow defaults to compile. Only upload on main signs a build. It then checks the Apple processing state up to five times. If processing is pending or the status step fails after export, use status with the original numeric build number. Status skips interface tests, macOS, signing and upload. Confirm included runner capacity before dispatch. Never supply a key as a workflow input.

The read-only probe filters by Apple app ID 6851378373 and build number, requires the expected bundle, iOS version 0.1.0, internal-only audience, valid processing, future expiry, active internal testing and a nonempty SummitSketch Internal group linked to that build. Update the version guard and fixtures with the project marketing version. The probe requests tester relationship IDs only, prints no tester details and makes no changes to groups. Pending, ambiguous or incomplete results return a nonzero exit. Verify the intended tester can install the matching build separately. Group membership alone does not establish installation.

Run node tests/testflight.cjs locally. Tests use an ephemeral signing key and simulated Apple responses. No production credentials are required.


## Footprint XML and converter tests

The Footprint XML export follows the XLS to ESX Converter sketch writer with a minimal synthetic GROUP. It wraps SKETCHDOCUMENT and the linked GRP1 dimensions in SKETCHDOC_WRAPPER. F and C represent the rectangular footprint area, PF and PC the perimeter, W the perimeter times wall height and V the footprint times wall height. Input dimensions are used as centerlines. The converter uses 1,524 coordinate units per foot and a fixed 508-unit wall thickness. This is a modeling assumption, not a field determination of wall thickness. Gable triangles, opening deductions and roof planes are excluded from this intermediate file.

Run node --experimental-strip-types tests/footprint.mjs on Node 22.6+ or Node 24. The test-only TypeScript file contains the native sketch reader excerpt from the connected converter. The tests exercise both generated geometry and intentionally broken references. No client estimates, private keys or ESX containers are test inputs. Desktop import, roof sketch compatibility and ESX packaging remain unverified. Never rename this XML to .esx.

### Reconstruction photo transfer

The initial scan message carries a token and frame count. The iOS controller pulls one JPEG at a time from the WebView and awaits its temporary file write before requesting another. A scan uses the ground photos selected at start, even if a photo is replaced during staging. Starting another project waits until the scan finishes. The WebView still holds the working draft. This change only bounds the amount of photo data transferred per call.

Run `node tests/capture.cjs` for the simulated bridge. On a supported iPhone, test a full perimeter with overlapping images, compare peak memory during staging, verify a USDZ opens, and check that an unsuccessful scan permits retry. The simulated tests do not verify native memory use, model quality or scale.

### Verify access before signing

The manual **access** operation checks the configured App Store Connect key against the SummitSketch app record, bundle identifier and app-specific beta groups. Both access and upload require the configured internal group with at least one tester. They stop if any internal group has automatic access to all builds or that setting cannot be confirmed. The checks read tester IDs without logging them and never change group settings. Membership alone does not verify a particular tester’s identity or installation. It runs on Linux without Xcode, provisioning, or upload. A successful lookup confirms read access only. Use it only with credentials authorized for SummitSketch and available no-cost runner capacity.

The **upload** operation repeats the lookup and checks the resolved Xcode Release target, bundle, team, device platform, product and marketing version before writing the temporary key or allowing provisioning. A mismatch stops the command. Neither check establishes that Apple will accept a signature or make the build available to internal testers.

### Comparing ground measurements

Width, depth, wall height and pitch use the latest trace per distinct ground photo. When the largest reading exceeds the smallest by more than 5%, the model keeps its previous value. Remeasure the suspect view or enter the field value manually. The model and printable report show the disagreement until the readings agree or the suspect photo is replaced. Replacing a photo discards its active comparison values and preserves the model and historical log. JSON includes groundComparison. The 5% threshold is a review aid and does not certify accuracy. Older drafts start comparison tracking with their next trace.

### iPhone launch check

The compile and upload operations run the Release UI test on a fresh GitHub-hosted iPhone simulator. The test opens the bundled WebKit interface, checks the sample model, capture, satellite comparison, report and plans, then returns to the model. The Apple price button is checked for presence only. No purchase, camera or Apple account is required. The test assumes the default sample draft on a fresh simulator. A missing simulator or failed test stops the macOS job before the step that receives Apple signing credentials. Push checks and manual compile runs also perform a separate unsigned device build. Manual upload compiles the device app while creating the archive and checks its contents before requesting distribution signing.

Run python3 -B tests/workflow.py to check configuration and synthetic simulator selection. This check alone cannot prove an iPhone launch, device reconstruction or TestFlight availability.

The SummitSketch Internal group uses manual distribution. After processing, assign the intended internal build to that group in App Store Connect. The status check ignores unrelated groups. Group membership alone does not verify a device installation.

### Satellite trace sensitivity

The comparison and printed report distinguish agreement at the marked points from agreement throughout a conservative two-image-pixel sensitivity range. JSON retains the nominal status and adds satelliteComparison.sensitivity with individual edge intervals in feet and a plan area interval in square feet. Check allInside before treating a nominal match as stable under this assumption. The two-pixel radius is a test scenario, not a measured error rate. These bounds assume the scale length is correct and do not account for parallax, image age, occlusions, roof shape or field measurement error.

### Gable pitch checks

On an upright straight-on photo, mark either end of the gable base first, the opposite end second and the peak last. The base must span at least 40 image pixels with no more than 10% vertical displacement relative to its length. The peak must be above both ends, at least 8 pixels from the baseline and within 5% of the span from its midpoint along the base. These are screening heuristics for a symmetric gable. Use measured rectangle calibration for oblique images. Switching to hip removes active gable comparisons and clears a photo-derived pitch while retaining manual pitch entries. Older drafts without explicit pitch provenance and with saved gable readings are treated as photo-derived.

### Upload and processing retries

A manual upload checks credentials, the SummitSketch app identity and the proposed build number on Linux before starting macOS. The signing script repeats the Apple lookup before provisioning. A missing key, ambiguous response, previously used build number or repeated upload attempt stops the release. If an upload fails, check the build in App Store Connect before dispatching a fresh upload with a new run number.

The separate processing job is read-only. If the upload succeeded, retry only the failed processing job or use the status operation with the original build number. A pending group assignment requires adding the processed build to SummitSketch Internal.
