package com.innolab.attendance

import android.app.Application
import com.innolab.attendance.util.ReminderScheduler

class InnoLabApp : Application() {
    override fun onCreate() {
        super.onCreate()
        ReminderScheduler.ensureNotificationChannel(this)
    }
}
