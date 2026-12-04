package com.skyplay.addons

import android.os.Parcel
import android.os.ResultReceiver

/** Send the platform parcelable, never the anonymous callback's application class. */
internal object AddonReply {
  fun remote(receiver: ResultReceiver): ResultReceiver {
    val parcel = Parcel.obtain()
    return try {
      receiver.writeToParcel(parcel, 0)
      parcel.setDataPosition(0)
      ResultReceiver.CREATOR.createFromParcel(parcel)
    } finally {
      parcel.recycle()
    }
  }
}
