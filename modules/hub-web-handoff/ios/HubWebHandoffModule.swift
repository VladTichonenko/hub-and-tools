import ExpoModulesCore
import UIKit

public final class HubWebHandoffModule: Module {
  public func definition() -> ModuleDefinition {
    Name("HubWebHandoff")

    AsyncFunction("open") { (value: String, _: String?, promise: Promise) in
      guard let url = URL(string: value), let scheme = url.scheme?.lowercased(), scheme != "http" else {
        promise.resolve(false)
        return
      }

      let isAppLink = scheme == "https"
      guard !isAppLink || url.host?.isEmpty == false else {
        promise.resolve(false)
        return
      }

      DispatchQueue.main.async {
        let options: [UIApplication.OpenExternalURLOptionsKey: Any] = isAppLink ? [.universalLinksOnly: true] : [:]
        UIApplication.shared.open(url, options: options) { opened in
          promise.resolve(opened)
        }
      }
    }
  }
}
