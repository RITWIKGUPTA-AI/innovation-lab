package com.innolab.attendance.model

enum class PortalMode {
    STUDENT,
    STAFF_ADMIN,
}

enum class UserRole {
    STUDENT,
    INCHARGE,
    ADMIN,
}

data class StaffProfile(
    val uid: String,
    val role: String, // "admin" | "incharge"
    val name: String,
    val email: String,
) {
    val isAdmin: Boolean get() = role == "admin"
}

data class StudentRecord(
    val id: String,
    val name: String,
    val email: String,
    val phone: String,
    val status: String, // "active" | "blocked"
    val createdAtIso: String,
    val registeredAtIst: String,
    val totalVisits: Int = 0,
    val completedVisits: Int = 0,
    val hasOpenVisit: Boolean = false,
    val openLogId: String? = null,
) {
    val isBlocked: Boolean get() = status == "blocked"
}

data class GeoReading(
    val lat: Double,
    val lng: Double,
    val accuracy: Int,
    val distanceMeters: Int,
    val withinGeofence: Boolean,
    val verifiedAt: String,
)

data class AttendanceLog(
    val id: String,
    val refCode: String,
    val studentId: String,
    val studentName: String,
    val studentEmail: String,
    val studentPhone: String,
    val logDate: String, // YYYY-MM-DD in IST
    val displayDate: String,
    val checkInIso: String,
    val checkOutIso: String?,
    val checkInIst: String,
    val checkOutIst: String?,
    val purpose: String,
    val sectionId: String?,
    val sectionName: String,
    val durationLabel: String,
    val checkInMethod: String?, // GPS | Direct | Manual
    val checkOutMethod: String?, // Student | Staff | Auto
    val geoDistanceMeters: Int?,
    val geoAccuracyMeters: Int?,
    val geoVerifiedAt: String?,
) {
    val isOpen: Boolean get() = checkOutIso == null
}

data class LabSettings(
    val labName: String = "InnoLab",
    val institutionName: String = "Engineering Innovation Center",
    val geofenceRadiusMeters: Int = 50,
    val latitude: Double = 28.4595,
    val longitude: Double = 77.0266,
    val locationConfigured: Boolean = false,
    val autoCheckOutEnabled: Boolean = false,
    val autoCheckOutTimeIst: String = "20:00",
    val checkOutReminderMinutes: Int = 120,
)

data class LabSection(
    val id: String,
    val shortName: String,
    val name: String,
    val description: String,
    val totalSeats: Int,
    val freeSeats: Int,
    val seatPrefix: String,
    val status: String, // "Open" | "Maintenance" | "Closed"
    val supervisor: String,
    val equipment: List<String> = emptyList(),
    val maintenanceNote: String? = null,
)

data class LabNotice(
    val id: String,
    val title: String,
    val message: String,
    val type: String, // "maintenance" | "policy" | "general"
    val active: Boolean,
    val createdAt: String,
)

data class GoogleSheetsConfig(
    val spreadsheetId: String,
    val spreadsheetTitle: String,
    val spreadsheetUrl: String,
    val permanentSheetName: String,
    val dailySheetName: String,
    val lastPermanentSyncAt: String? = null,
    val lastDailySyncAt: String? = null,
    val lastSyncedBy: String? = null,
)

data class GeofenceVerificationResult(
    val allowed: Boolean,
    val isMockLocation: Boolean = false,
    val distanceMeters: Int? = null,
    val accuracyMeters: Int? = null,
    val poorAccuracyWarning: String? = null,
    val message: String,
    val geo: GeoReading? = null,
)

data class CapturedCoordinatesResult(
    val ok: Boolean,
    val isMockLocation: Boolean = false,
    val latitude: Double? = null,
    val longitude: Double? = null,
    val accuracyMeters: Int? = null,
    val poorAccuracyWarning: String? = null,
    val error: String? = null,
)

data class GoogleProfileDraft(
    val uid: String,
    val name: String,
    val email: String,
)

data class DailyTrendPoint(
    val isoDate: String,
    val weekdayShort: String,
    val dateShort: String,
    val openCount: Int,
    val completedCount: Int,
) {
    val total: Int get() = openCount + completedCount
}
