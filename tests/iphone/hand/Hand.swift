import XCTest

// real touches in Safari: the page can't tell them from a hand
final class Hand: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")

  func at(_ x: Double, _ y: Double) -> XCUICoordinate {
    safari.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y))
  }
  func swipe(_ x: Double, _ from: Double, _ to: Double, _ speed: Double) {
    print("HAND swipe \(from) \(to) \(speed) \(Date().timeIntervalSince1970)")
    at(x, from).press(forDuration: 0, thenDragTo: at(x, to), withVelocity: XCUIGestureVelocity(speed), thenHoldForDuration: 0)
  }
  func testList() {
    XCUIDevice.shared.system.open(URL(string: "http://localhost:8788/alphabet/")!)
    XCTAssert(safari.wait(for: .runningForeground, timeout: 30))
    sleep(5)
    let button = safari.webViews.buttons["Chapters"].firstMatch
    print("HAND button \(button.exists) \(button.frame) \(safari.frame)")
    button.tap()
    sleep(2)
    for speed in [5000.0, 2500.0, 1200.0] {
      swipe(0.6, 0.80, 0.15, speed); sleep(3)
      swipe(0.6, 0.20, 0.85, speed); sleep(3)
    }
  }
}
