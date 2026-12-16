package com.innolab.attendance.util

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.CoroutineWorker
import androidx.work.Data
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.innolab.attendance.MainActivity
import com.innolab.attendance.data.FirebaseClient
import kotlinx.coroutines.tasks.await
import java.util.concurrent.TimeUnit

object ReminderScheduler {
    const val CHANNEL_ID = "innolab_checkout_reminders"
    private const val NOTIFICATION_ID = 4102

    fun ensureNotificationChannel(context: Context) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val channel = NotificationChannel(
            CHANNEL_ID,
            "Lab Check-Out Reminders",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Reminds students to check out of the Innovation Lab."
        }
        manager.createNotificationChannel(channel)
    }

    fun hasNotificationPermission(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    fun scheduleCheckOutReminder(
        context: Context,
        studentId: String,
        logId: String,
        purpose: String,
        delayMinutes: Int,
    ) {
        val cleanDelay = delayMinutes.coerceIn(5, 720).toLong()
        val data = Data.Builder()
            .putString(CheckOutReminderWorker.KEY_STUDENT_ID, studentId)
            .putString(CheckOutReminderWorker.KEY_LOG_ID, logId)
            .putString(CheckOutReminderWorker.KEY_PURPOSE, purpose)
            .putInt(CheckOutReminderWorker.KEY_MINUTES, cleanDelay.toInt())
            .build()

        val request = OneTimeWorkRequestBuilder<CheckOutReminderWorker>()
            .setInitialDelay(cleanDelay, TimeUnit.MINUTES)
            .setInputData(data)
            .addTag(workName(studentId))
            .build()

        WorkManager.getInstance(context.applicationContext).enqueueUniqueWork(
            workName(studentId),
            ExistingWorkPolicy.REPLACE,
            request
        )
    }

    fun cancelCheckOutReminder(context: Context, studentId: String) {
        if (studentId.isBlank()) return
        WorkManager.getInstance(context.applicationContext).cancelUniqueWork(workName(studentId))
        NotificationManagerCompat.from(context.applicationContext).cancel(NOTIFICATION_ID)
    }

    private fun workName(studentId: String) = "checkout_reminder_$studentId"

    class CheckOutReminderWorker(
        appContext: Context,
        params: WorkerParameters,
    ) : CoroutineWorker(appContext, params) {

        override suspend fun doWork(): Result {
            val studentId = inputData.getString(KEY_STUDENT_ID).orEmpty()
            val expectedLogId = inputData.getString(KEY_LOG_ID).orEmpty()
            val purpose = inputData.getString(KEY_PURPOSE).orEmpty()
            val minutes = inputData.getInt(KEY_MINUTES, 120)

            if (studentId.isBlank()) return Result.success()

            val currentUser = runCatching { FirebaseClient.auth(applicationContext).currentUser }.getOrNull()
            if (currentUser == null || currentUser.uid != studentId) {
                return Result.success()
            }

            // Confirm the visit is still open before showing notification
            val stillOpen = runCatching {
                val snap = FirebaseClient.db(applicationContext)
                    .collection("openVisits")
                    .document(studentId)
                    .get()
                    .await()
                if (!snap.exists()) {
                    false
                } else {
                    val activeLogId = snap.getString("logId").orEmpty()
                    expectedLogId.isBlank() || activeLogId == expectedLogId
                }
            }.getOrDefault(false)

            if (!stillOpen) {
                return Result.success()
            }

            if (!hasNotificationPermission(applicationContext)) {
                return Result.success()
            }

            ensureNotificationChannel(applicationContext)

            val openIntent = Intent(applicationContext, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            val pendingIntent = PendingIntent.getActivity(
                applicationContext,
                0,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val durationText = if (minutes >= 60) {
                val h = minutes / 60
                val m = minutes % 60
                if (m == 0) "${h}h" else "${h}h ${m}m"
            } else {
                "${minutes}m"
            }

            val body = if (purpose.isNotBlank()) {
                "You've been checked in for $durationText (\"$purpose\"). Remember to check out before leaving the Innovation Lab."
            } else {
                "You've been checked in for $durationText. Remember to check out before leaving the Innovation Lab."
            }

            val notification = NotificationCompat.Builder(applicationContext, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_popup_reminder)
                .setContentTitle("InnoLab Check-Out Reminder")
                .setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent)
                .build()

            runCatching {
                NotificationManagerCompat.from(applicationContext).notify(NOTIFICATION_ID, notification)
            }

            return Result.success()
        }

        companion object {
            const val KEY_STUDENT_ID = "student_id"
            const val KEY_LOG_ID = "log_id"
            const val KEY_PURPOSE = "purpose"
            const val KEY_MINUTES = "minutes"
        }
    }
}
