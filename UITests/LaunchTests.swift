import XCTest

final class LaunchTests: XCTestCase {
    @MainActor
    func testBundledMeasurementInterface() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()
        let web = app.webViews.firstMatch
        XCTAssertTrue(web.waitForExistence(timeout: 20))
        func button(_ name: String) -> XCUIElement {
            let result = web.buttons[name]
            XCTAssertTrue(result.waitForExistence(timeout: 12), "Missing button \(name)")
            return result
        }
        func expectText(_ text: String) {
            let predicate = NSPredicate(format: "label CONTAINS[c] %@", text)
            let result = web.descendants(matching: .any).matching(predicate).firstMatch
            XCTAssertTrue(result.waitForExistence(timeout: 12), "Missing content \(text)")
        }
        // WKWebView can exist well before IndexedDB and WebKit finish startup.
        // Capture is inserted by render(), never by the static HTML shell.
        XCTAssertTrue(web.buttons["Capture"].waitForExistence(timeout: 60),
                      "Measurement interface did not finish startup")
        expectText("Building dimensions")
        button("Capture").tap()
        expectText("Walk the perimeter")
        button("Compare").tap()
        expectText("Satellite cross-check")
        button("Report").tap()
        expectText("Exterior elevations")
        XCTAssertTrue(button("Print / PDF").exists)
        button("Plans").tap()
        expectText("Monthly plans")
        // Only rendered when the native WebKit bridge exists. Never tap it.
        XCTAssertTrue(button("Check Apple prices").exists)
        button("Model").tap()
        expectText("Building dimensions")
        XCTAssertEqual(app.state, .runningForeground)
    }
}
