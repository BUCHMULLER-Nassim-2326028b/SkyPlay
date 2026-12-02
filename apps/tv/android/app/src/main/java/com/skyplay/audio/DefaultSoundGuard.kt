package com.skyplay.audio

import android.view.View
import android.view.ViewGroup

/** ViewRoot and intermediate containers can emit effects independently of a button. */
object DefaultSoundGuard {
  fun silenceTree(view: View) {
    if (view.isSoundEffectsEnabled) view.isSoundEffectsEnabled = false
    if (view is ViewGroup) {
      for (index in 0 until view.childCount) silenceTree(view.getChildAt(index))
    }
  }

  fun silencePath(view: View?) {
    var current = view
    while (current != null) {
      if (current.isSoundEffectsEnabled) current.isSoundEffectsEnabled = false
      current = current.parent as? View
    }
  }
}
