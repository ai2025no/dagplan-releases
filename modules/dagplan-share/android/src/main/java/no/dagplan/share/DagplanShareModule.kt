package no.dagplan.share

import android.content.Intent
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DagplanShareModule : Module() {
  private val consumed = "no.dagplan.share.CONSUMED"

  private fun textOf(intent: Intent?): String? {
    if (intent == null || intent.getBooleanExtra(consumed, false)) return null
    val text: String? = when (intent.action) {
      Intent.ACTION_SEND -> {
        val body = intent.getStringExtra(Intent.EXTRA_TEXT)
        val subject = intent.getStringExtra(Intent.EXTRA_SUBJECT)
        when {
          body.isNullOrBlank() -> subject
          subject.isNullOrBlank() || body.contains(subject) -> body
          else -> "$subject $body"
        }
      }
      Intent.ACTION_PROCESS_TEXT -> intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)?.toString()
      else -> null
    }
    if (text.isNullOrBlank()) return null
    intent.putExtra(consumed, true)
    return text.trim()
  }

  override fun definition() = ModuleDefinition {
    Name("DagplanShare")
    Events("onShare")

    Function("getInitial") {
      textOf(appContext.currentActivity?.intent)
    }

    OnNewIntent { intent ->
      textOf(intent)?.let { sendEvent("onShare", mapOf("text" to it)) }
    }
  }
}
