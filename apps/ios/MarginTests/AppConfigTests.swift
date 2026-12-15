import Foundation
import Testing

/// Pins the app settings from the iOS setup design. Hosted in the app, so
/// `Bundle.main` is Margin.app.
struct AppConfigTests {
  private func info(_ key: String) -> Any? {
    Bundle.main.object(forInfoDictionaryKey: key)
  }

  @Test func displayNameIsMargin() {
    #expect(info("CFBundleDisplayName") as? String == "Margin")
  }

  @Test func bundleIdIsPlaceholder() {
    #expect(Bundle.main.bundleIdentifier == "app.margin.ios")
  }

  @Test func minimumOSIs17() {
    #expect(info("MinimumOSVersion") as? String == "17.0")
  }

  @Test func iPhonePortraitOnly() {
    #expect(info("UIDeviceFamily") as? [Int] == [1])
    #expect(
      info("UISupportedInterfaceOrientations") as? [String] == ["UIInterfaceOrientationPortrait"])
  }
}
