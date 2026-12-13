package expo.modules.hubwebhandoff

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Build
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class HubWebHandoffModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("HubWebHandoff")

    AsyncFunction("open") { url: String, packageName: String? ->
      val activity = appContext.currentActivity ?: return@AsyncFunction false
      val uri = Uri.parse(url).normalizeScheme()
      val scheme = uri.scheme ?: return@AsyncFunction false
      if (scheme == "http") return@AsyncFunction false
      val isAppLink = scheme == "https"
      if (isAppLink && uri.host.isNullOrEmpty()) return@AsyncFunction false

      val supportsNonBrowserFlag = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
      // Earlier Android versions need a trusted target package to avoid opening a browser.
      if (isAppLink && !supportsNonBrowserFlag && packageName == null) return@AsyncFunction false

      val intent = Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE)
      if (packageName != null) intent.setPackage(packageName)
      if (isAppLink && supportsNonBrowserFlag) {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REQUIRE_NON_BROWSER)
      }

      try {
        activity.startActivity(intent)
        true
      } catch (_: ActivityNotFoundException) {
        false
      } catch (_: SecurityException) {
        false
      }
    }.runOnQueue(Queues.MAIN)
  }
}
