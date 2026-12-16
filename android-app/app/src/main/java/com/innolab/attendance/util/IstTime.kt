package com.innolab.attendance.util

import com.google.firebase.Timestamp
import java.time.Instant
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.max
import kotlin.math.roundToInt

object IstTime {
    val IST_ZONE: ZoneId = ZoneId.of("Asia/Kolkata")

    private val isoDateFmt = DateTimeFormatter.ofPattern("yyyy-MM-dd", Locale.US)
    private val displayDateFmt = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.US)
    private val time12hFmt = DateTimeFormatter.ofPattern("hh:mm a", Locale.US)
    private val dateTime12hFmt = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", Locale.US)
    private val shortDateFmt = DateTimeFormatter.ofPattern("dd MMM", Locale.US)
    private val weekdayFmt = DateTimeFormatter.ofPattern("EEE", Locale.US)

    fun nowZoned(): ZonedDateTime = ZonedDateTime.now(IST_ZONE)

    fun todayIsoDate(): String = nowZoned().format(isoDateFmt)

    fun todayDisplayDate(): String = nowZoned().format(displayDateFmt)

    fun relativeIsoDate(offsetDays: Long): String =
        nowZoned().plusDays(offsetDays).format(isoDateFmt)

    fun timestampToIso(value: Any?, fallback: String = ""): String {
        return when (value) {
            null -> fallback
            is String -> value
            is Timestamp -> value.toDate().toInstant().toString()
            is java.util.Date -> value.toInstant().toString()
            else -> fallback
        }
    }

    fun parseInstant(iso: String?): Instant? {
        if (iso.isNullOrBlank()) return null
        return runCatching { Instant.parse(iso.trim()) }.getOrNull()
    }

    fun formatTime12h(iso: String?): String {
        val inst = parseInstant(iso) ?: return ""
        return inst.atZone(IST_ZONE).format(time12hFmt).uppercase(Locale.US)
    }

    fun formatDateTime12h(iso: String?): String {
        val inst = parseInstant(iso) ?: return "—"
        return inst.atZone(IST_ZONE).format(dateTime12hFmt)
            .replace("am", "AM")
            .replace("pm", "PM")
    }

    fun formatDisplayDate(isoDate: String): String {
        return runCatching {
            val parts = isoDate.split("-")
            if (parts.size == 3) {
                val zdt = ZonedDateTime.of(
                    parts[0].toInt(),
                    parts[1].toInt(),
                    parts[2].toInt(),
                    12,
                    0,
                    0,
                    0,
                    IST_ZONE
                )
                zdt.format(displayDateFmt)
            } else {
                isoDate
            }
        }.getOrDefault(isoDate)
    }

    fun formatShortDate(isoDate: String): String {
        return runCatching {
            val parts = isoDate.split("-")
            val zdt = ZonedDateTime.of(
                parts[0].toInt(),
                parts[1].toInt(),
                parts[2].toInt(),
                12,
                0,
                0,
                0,
                IST_ZONE
            )
            zdt.format(shortDateFmt)
        }.getOrDefault(isoDate)
    }

    fun formatWeekdayShort(isoDate: String): String {
        return runCatching {
            val parts = isoDate.split("-")
            val zdt = ZonedDateTime.of(
                parts[0].toInt(),
                parts[1].toInt(),
                parts[2].toInt(),
                12,
                0,
                0,
                0,
                IST_ZONE
            )
            zdt.format(weekdayFmt)
        }.getOrDefault("")
    }

    fun formatDurationLabel(checkInIso: String?, checkOutIso: String?): String {
        val start = parseInstant(checkInIso) ?: return "—"
        val end = parseInstant(checkOutIso) ?: Instant.now()
        val mins = max(0, ((end.toEpochMilli() - start.toEpochMilli()) / 60000.0).roundToInt())
        if (mins < 60) return "${mins}m"
        val hrs = mins / 60
        val rem = mins % 60
        return if (rem == 0) "${hrs}h" else "${hrs}h ${rem}m"
    }

    fun makeRefCode(docId: String): String {
        val clean = docId.replace("-", "").uppercase(Locale.US)
        val suffix = if (clean.length >= 6) clean.takeLast(6) else clean.padStart(6, '0')
        return "LOG-$suffix"
    }
}
