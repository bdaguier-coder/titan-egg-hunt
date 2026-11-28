import XCTest
final class SafariTests: XCTestCase {
    func testPublishedGameOnIPad() {
        XCUIDevice.shared.orientation = .landscapeLeft
        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        safari.activate()
        let solo = safari.buttons.matching(NSPredicate(format: "label CONTAINS[c] %@", "Solo")).firstMatch
        if !solo.waitForExistence(timeout: 20) {
            for title in ["Continue", "Not Now", "Start Browsing"] {
                let button = safari.buttons[title]
                if button.exists && button.isHittable { button.tap() }
            }
        }
        XCTAssertTrue(solo.waitForExistence(timeout: 120), String(safari.debugDescription.prefix(4000)))
        let enabled = expectation(for: NSPredicate(format: "enabled == true"), evaluatedWith: solo)
        wait(for: [enabled], timeout: 120)
        solo.tap()
        let pov = safari.buttons.matching(NSPredicate(format: "label CONTAINS[c] %@", "POV")).firstMatch
        XCTAssertTrue(pov.waitForExistence(timeout: 30))
        pov.tap()
        let pause = safari.buttons["Pause"].firstMatch
        XCTAssertTrue(pause.exists)
        pause.tap()
        XCTAssertTrue(safari.buttons.matching(NSPredicate(format: "label CONTAINS[c] %@", "Reprendre")).firstMatch.waitForExistence(timeout: 20))
    }
}
