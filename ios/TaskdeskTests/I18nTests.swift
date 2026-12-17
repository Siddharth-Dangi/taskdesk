import XCTest
@testable import Taskdesk

/// The app's translations (I18n.swift): German from the bundled i18n-de-*.json, English fallback, {marks}, ## contexts.
final class I18nTests: XCTestCase {
    func testTranslate() {
        let de = ["Settings": "Einstellungen", "Hi {name}": "Hallo {name}", "Archive##verb": "Archivieren"]
        XCTAssertEqual(translate(.de, "Settings", german: de), "Einstellungen")
        XCTAssertEqual(translate(.en, "Settings", german: de), "Settings")
        XCTAssertEqual(translate(.de, "Not in the list", german: de), "Not in the list")
        XCTAssertEqual(translate(.de, "Hi {name}", ["name": "Alice"], german: de), "Hallo Alice")
        XCTAssertEqual(translate(.en, "Hi {name}", ["name": "Alice"], german: de), "Hi Alice")
        XCTAssertEqual(translate(.en, "Archive##verb", german: de), "Archive")
        XCTAssertEqual(translate(.de, "Archive##verb", german: de), "Archivieren")
        XCTAssertEqual(translate(.de, "Unknown##x", german: de), "Unknown")
    }

    func testBundleHasGerman() {
        let de = L10n.loadGerman(bundle: Bundle(for: Store.self))
        XCTAssertEqual(de["Settings"], "Einstellungen")
    }

    func testBundleHasSpanish() {
        let es = L10n.load(.es, bundle: Bundle(for: Store.self))
        XCTAssertEqual(es["Settings"], "Ajustes")
        XCTAssertEqual(translate(.es, "Settings", dict: es), "Ajustes")
        XCTAssertEqual(translate(.es, "Archive##verb", dict: es), "Archivar")
    }
}
