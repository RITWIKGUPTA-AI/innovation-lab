package com.innolab.attendance.ui.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.google.firebase.auth.AuthCredential
import com.innolab.attendance.data.FirebaseClient
import com.innolab.attendance.data.GoogleStudentSignInOutcome
import com.innolab.attendance.data.LabRepository
import com.innolab.attendance.data.RepoResult
import com.innolab.attendance.model.AttendanceLog
import com.innolab.attendance.model.DailyTrendPoint
import com.innolab.attendance.model.GoogleProfileDraft
import com.innolab.attendance.model.GoogleSheetsConfig
import com.innolab.attendance.model.LabNotice
import com.innolab.attendance.model.LabSection
import com.innolab.attendance.model.LabSettings
import com.innolab.attendance.model.PortalMode
import com.innolab.attendance.model.StaffProfile
import com.innolab.attendance.model.StudentRecord
import com.innolab.attendance.model.UserRole
import com.innolab.attendance.util.GeofenceHelper
import com.innolab.attendance.util.IstTime
import com.innolab.attendance.util.NetworkMonitor
import com.innolab.attendance.util.ReminderScheduler
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class MainUiState(
    val initializing: Boolean = true,
    val isOnline: Boolean = true,
    val busy: Boolean = false,
    val busyLabel: String? = null,

    // Auth / Role state
    val isSignedIn: Boolean = false,
    val role: UserRole? = null,
    val portalMode: PortalMode = PortalMode.STUDENT,
    val staffProfile: StaffProfile? = null,
    val currentStudent: StudentRecord? = null,
    val pendingGoogleDraft: GoogleProfileDraft? = null,

    // Feedback banners
    val authError: String? = null,
    val authSuccess: String? = null,
    val bannerMessage: String? = null,
    val bannerIsError: Boolean = false,

    // Lab shared data
    val labSettings: LabSettings = LabSettings(),
    val sections: List<LabSection> = emptyList(),
    val notices: List<LabNotice> = emptyList(),

    // Student data
    val myOpenVisit: AttendanceLog? = null,
    val myLogs: List<AttendanceLog> = emptyList(),
    val lastGeofenceNote: String? = null,
    val lastGeofenceError: String? = null,
    val lastGeofenceAccuracyWarning: String? = null,

    // Staff / Admin data
    val allStudents: List<StudentRecord> = emptyList(),
    val allLogs: List<AttendanceLog> = emptyList(),
    val staffList: List<StaffProfile> = emptyList(),
    val googleSheetsConfig: GoogleSheetsConfig? = null,
    val capturedLocationNotice: String? = null,
) {
    val openLogs: List<AttendanceLog> get() = allLogs.filter { it.isOpen }

    fun occupiedSeatsForSection(section: LabSection): Int {
        return openLogs.count { it.sectionId == section.id || it.sectionName == section.name }
    }

    fun buildTrend(days: Int = 7): List<DailyTrendPoint> {
        val grouped = allLogs.groupBy { it.logDate }
        return (-(days - 1)..0).map { offset ->
            val iso = IstTime.relativeIsoDate(offset.toLong())
            val rows = grouped[iso].orEmpty()
            DailyTrendPoint(
                isoDate = iso,
                weekdayShort = IstTime.formatWeekdayShort(iso),
                dateShort = IstTime.formatShortDate(iso),
                openCount = rows.count { it.isOpen },
                completedCount = rows.count { !it.isOpen },
            )
        }
    }
}

class MainViewModel(application: Application) : AndroidViewModel(application) {
    private val appContext = application.applicationContext
    private val repo = LabRepository(appContext)
    private val networkMonitor = NetworkMonitor(appContext)

    private val _uiState = MutableStateFlow(MainUiState(isOnline = networkMonitor.checkCurrentlyOnline()))
    val uiState: StateFlow<MainUiState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            networkMonitor.isOnline.collect { online ->
                _uiState.update { it.copy(isOnline = online) }
            }
        }
        bootstrapSession()
    }

    override fun onCleared() {
        super.onCleared()
        networkMonitor.unregister()
    }

    fun clearBanner() {
        _uiState.update { it.copy(bannerMessage = null, bannerIsError = false) }
    }

    fun clearAuthMessages() {
        _uiState.update { it.copy(authError = null, authSuccess = null) }
    }

    fun setAuthError(message: String) {
        _uiState.update { it.copy(authError = message, authSuccess = null) }
    }

    fun setBannerError(message: String) {
        _uiState.update { it.copy(bannerMessage = message, bannerIsError = true) }
    }

    fun switchPortalMode(mode: PortalMode) {
        _uiState.update {
            it.copy(
                portalMode = mode,
                authError = null,
                authSuccess = null,
            )
        }
    }

    private fun requireOnlineOrShowError(): Boolean {
        if (!_uiState.value.isOnline) {
            _uiState.update {
                it.copy(
                    bannerMessage = "Internet connection required. Saved data is read-only while offline.",
                    bannerIsError = true,
                )
            }
            return false
        }
        return true
    }

    private fun bootstrapSession() {
        viewModelScope.launch {
            _uiState.update { it.copy(initializing = true, authError = null) }
            FirebaseClient.ensureInitialized(appContext)
            if (_uiState.value.isOnline) {
                repo.runStartupProbe()
            }

            when (val identityRes = repo.resolveCurrentSessionIdentity()) {
                is RepoResult.Success -> {
                    val id = identityRes.data
                    if (id == null) {
                        _uiState.update {
                            it.copy(
                                initializing = false,
                                isSignedIn = false,
                                role = null,
                                currentStudent = null,
                                staffProfile = null,
                            )
                        }
                    } else {
                        _uiState.update {
                            it.copy(
                                initializing = false,
                                isSignedIn = true,
                                role = id.role,
                                staffProfile = id.staffProfile,
                                currentStudent = id.studentProfile,
                                pendingGoogleDraft = null,
                            )
                        }
                        refreshAllData()
                    }
                }
                is RepoResult.Failure -> {
                    _uiState.update {
                        it.copy(
                            initializing = false,
                            isSignedIn = false,
                            authError = identityRes.error,
                        )
                    }
                }
            }
        }
    }

    /* ===================================================================== */
    /* Auth Actions                                                          */
    /* ===================================================================== */

    fun loginStudent(email: String, password: String) {
        if (!requireOnlineForAuth()) return
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Signing in…", authError = null, authSuccess = null) }
            when (val res = repo.loginStudentWithEmail(email, password)) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            isSignedIn = true,
                            role = UserRole.STUDENT,
                            currentStudent = res.data.studentProfile,
                            staffProfile = null,
                            pendingGoogleDraft = null,
                        )
                    }
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update {
                        it.copy(busy = false, busyLabel = null, authError = res.error)
                    }
                }
            }
        }
    }

    fun registerStudent(name: String, email: String, phone: String, password: String) {
        if (!requireOnlineForAuth()) return
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Creating account…", authError = null, authSuccess = null) }
            when (val res = repo.registerStudentAccount(name, email, phone, password)) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            isSignedIn = true,
                            role = UserRole.STUDENT,
                            currentStudent = res.data.studentProfile,
                            staffProfile = null,
                            pendingGoogleDraft = null,
                        )
                    }
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update { it.copy(busy = false, busyLabel = null, authError = res.error) }
                }
            }
        }
    }

    fun signInWithGoogleCredential(credential: AuthCredential) {
        if (!requireOnlineForAuth()) return
        val mode = _uiState.value.portalMode
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Signing in with Google…", authError = null, authSuccess = null) }
            if (mode == PortalMode.STUDENT) {
                when (val res = repo.signInStudentWithGoogleCredential(credential)) {
                    is RepoResult.Success -> {
                        when (val outcome = res.data) {
                            is GoogleStudentSignInOutcome.SignedInStudent -> {
                                _uiState.update {
                                    it.copy(
                                        busy = false,
                                        busyLabel = null,
                                        isSignedIn = true,
                                        role = UserRole.STUDENT,
                                        currentStudent = outcome.student,
                                        myLogs = outcome.logs,
                                        pendingGoogleDraft = null,
                                    )
                                }
                                refreshAllData()
                            }
                            is GoogleStudentSignInOutcome.NeedsPhoneCompletion -> {
                                _uiState.update {
                                    it.copy(
                                        busy = false,
                                        busyLabel = null,
                                        pendingGoogleDraft = outcome.draft,
                                    )
                                }
                            }
                        }
                    }
                    is RepoResult.Failure -> {
                        _uiState.update { it.copy(busy = false, busyLabel = null, authError = res.error) }
                    }
                }
            } else {
                when (val res = repo.loginStaffWithGoogleCredential(credential)) {
                    is RepoResult.Success -> {
                        _uiState.update {
                            it.copy(
                                busy = false,
                                busyLabel = null,
                                isSignedIn = true,
                                role = res.data.role,
                                staffProfile = res.data.staffProfile,
                                currentStudent = null,
                            )
                        }
                        refreshAllData()
                    }
                    is RepoResult.Failure -> {
                        _uiState.update { it.copy(busy = false, busyLabel = null, authError = res.error) }
                    }
                }
            }
        }
    }

    fun completeGooglePhone(name: String, phone: String) {
        if (!requireOnlineForAuth()) return
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Saving student profile…", authError = null) }
            when (val res = repo.completeGoogleStudentProfile(name, phone)) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            isSignedIn = true,
                            role = UserRole.STUDENT,
                            currentStudent = res.data.studentProfile,
                            pendingGoogleDraft = null,
                        )
                    }
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update { it.copy(busy = false, busyLabel = null, authError = res.error) }
                }
            }
        }
    }

    fun cancelGooglePhoneCompletion() {
        repo.signOut()
        _uiState.update { it.copy(pendingGoogleDraft = null, authError = null) }
    }

    fun loginStaff(email: String, password: String) {
        if (!requireOnlineForAuth()) return
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Verifying staff access…", authError = null, authSuccess = null) }
            when (val res = repo.loginStaffWithEmail(email, password)) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            isSignedIn = true,
                            role = res.data.role,
                            staffProfile = res.data.staffProfile,
                            currentStudent = null,
                        )
                    }
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update { it.copy(busy = false, busyLabel = null, authError = res.error) }
                }
            }
        }
    }

    fun sendPasswordReset(email: String) {
        if (!requireOnlineForAuth()) return
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Sending reset link…", authError = null, authSuccess = null) }
            when (val res = repo.sendPasswordReset(email)) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            authSuccess = "If an account exists for $email, a password reset link has been sent.",
                        )
                    }
                }
                is RepoResult.Failure -> {
                    _uiState.update { it.copy(busy = false, busyLabel = null, authError = res.error) }
                }
            }
        }
    }

    fun signOut() {
        val uid = _uiState.value.currentStudent?.id
        if (!uid.isNullOrBlank()) {
            ReminderScheduler.cancelCheckOutReminder(appContext, uid)
        }
        repo.signOut()
        _uiState.value = MainUiState(
            initializing = false,
            isOnline = _uiState.value.isOnline,
            isSignedIn = false,
        )
    }

    private fun requireOnlineForAuth(): Boolean {
        if (!_uiState.value.isOnline) {
            _uiState.update {
                it.copy(authError = "Internet connection is required to sign in or register.")
            }
            return false
        }
        return true
    }

    /* ===================================================================== */
    /* Data Refresh (Works online & falls back cleanly to Firestore cache)   */
    /* ===================================================================== */

    fun refreshAllData() {
        val state = _uiState.value
        val role = state.role ?: return
        val isStaff = role == UserRole.INCHARGE || role == UserRole.ADMIN

        viewModelScope.launch {
            val settingsRes = repo.fetchLabSettings()
            val sectionsRes = repo.fetchSections(isStaff)
            val noticesRes = repo.fetchNotices(isStaff)

            val settings = (settingsRes as? RepoResult.Success)?.data ?: _uiState.value.labSettings
            val sections = (sectionsRes as? RepoResult.Success)?.data ?: _uiState.value.sections
            val notices = (noticesRes as? RepoResult.Success)?.data ?: _uiState.value.notices

            if (role == UserRole.STUDENT) {
                val uid = state.currentStudent?.id ?: repo.currentUser()?.uid ?: return@launch
                val logsRes = repo.fetchAttendanceLogsForStudent(uid)
                val openRes = repo.fetchOpenVisitForStudent(uid)
                val logs = (logsRes as? RepoResult.Success)?.data ?: _uiState.value.myLogs
                val openVisit = when (openRes) {
                    is RepoResult.Success -> openRes.data
                    is RepoResult.Failure -> logs.firstOrNull { it.isOpen }
                }

                if (openVisit == null) {
                    ReminderScheduler.cancelCheckOutReminder(appContext, uid)
                }

                // Re-check blocked status on refresh
                val identityCheck = repo.resolveCurrentSessionIdentity()
                if (identityCheck is RepoResult.Failure) {
                    signOut()
                    _uiState.update { it.copy(authError = identityCheck.error) }
                    return@launch
                }
                val latestStudent = (identityCheck as? RepoResult.Success)?.data?.studentProfile
                    ?: _uiState.value.currentStudent

                _uiState.update {
                    it.copy(
                        labSettings = settings,
                        sections = sections,
                        notices = notices,
                        currentStudent = latestStudent,
                        myLogs = logs,
                        myOpenVisit = openVisit,
                    )
                }
            } else {
                val studentsRes = repo.fetchAllStudents()
                val logsRes = repo.fetchAllAttendanceLogs()
                val rawStudents = (studentsRes as? RepoResult.Success)?.data ?: _uiState.value.allStudents
                val allLogs = (logsRes as? RepoResult.Success)?.data ?: _uiState.value.allLogs

                // Enrich students with visit counts and phone numbers on logs
                val phoneByUid = rawStudents.associate { it.id to it.phone }
                val enrichedLogs = allLogs.map { log ->
                    log.copy(studentPhone = phoneByUid[log.studentId].orEmpty())
                }
                val logsByStudent = enrichedLogs.groupBy { it.studentId }
                val enrichedStudents = rawStudents.map { stu ->
                    val stuLogs = logsByStudent[stu.id].orEmpty()
                    val open = stuLogs.firstOrNull { it.isOpen }
                    stu.copy(
                        totalVisits = stuLogs.size,
                        completedVisits = stuLogs.count { !it.isOpen },
                        hasOpenVisit = open != null,
                        openLogId = open?.id,
                    )
                }

                var staffList = _uiState.value.staffList
                var sheetsCfg = _uiState.value.googleSheetsConfig
                if (role == UserRole.ADMIN) {
                    (repo.fetchAllStaffMembers() as? RepoResult.Success)?.let { staffList = it.data }
                    (repo.fetchGoogleSheetsConfig() as? RepoResult.Success)?.let { sheetsCfg = it.data }
                }

                _uiState.update {
                    it.copy(
                        labSettings = settings,
                        sections = sections,
                        notices = notices,
                        allStudents = enrichedStudents,
                        allLogs = enrichedLogs,
                        staffList = staffList,
                        googleSheetsConfig = sheetsCfg,
                    )
                }
            }
        }
    }

    /* ===================================================================== */
    /* Student Actions (GPS Geofence, Mock Detection, Check-Out, Reminder)   */
    /* ===================================================================== */

    fun verifyGeofenceAndCheckIn(purpose: String, section: LabSection?) {
        if (!requireOnlineOrShowError()) return
        val student = _uiState.value.currentStudent ?: return
        if (student.isBlocked) {
            _uiState.update {
                it.copy(bannerMessage = "Your student account is blocked. Contact lab staff.", bannerIsError = true)
            }
            return
        }
        val cleanPurpose = purpose.trim()
        if (cleanPurpose.length !in 3..300) {
            _uiState.update {
                it.copy(lastGeofenceError = "Please enter your visit purpose (3 to 300 characters).")
            }
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    busy = true,
                    busyLabel = "Verifying GPS & geofence…",
                    lastGeofenceNote = null,
                    lastGeofenceError = null,
                    lastGeofenceAccuracyWarning = null,
                )
            }

            // Always read fresh settings before checking geofence
            val latestSettings = (repo.fetchLabSettings() as? RepoResult.Success)?.data
                ?: _uiState.value.labSettings

            val geoCheck = GeofenceHelper.verifyStudentGeofence(
                context = appContext,
                targetLatitude = latestSettings.latitude,
                targetLongitude = latestSettings.longitude,
                geofenceRadiusMeters = latestSettings.geofenceRadiusMeters,
            )

            if (!geoCheck.allowed || geoCheck.geo == null) {
                _uiState.update {
                    it.copy(
                        busy = false,
                        busyLabel = null,
                        labSettings = latestSettings,
                        lastGeofenceError = geoCheck.message,
                        lastGeofenceAccuracyWarning = geoCheck.poorAccuracyWarning,
                    )
                }
                return@launch
            }

            _uiState.update { it.copy(busyLabel = "Recording check-in…") }
            when (
                val checkInRes = repo.checkInStudent(
                    studentId = student.id,
                    purpose = cleanPurpose,
                    section = section,
                    checkInMethod = "GPS",
                    geo = geoCheck.geo,
                )
            ) {
                is RepoResult.Success -> {
                    val createdLog = checkInRes.data
                    ReminderScheduler.scheduleCheckOutReminder(
                        context = appContext,
                        studentId = student.id,
                        logId = createdLog.id,
                        purpose = createdLog.purpose,
                        delayMinutes = latestSettings.checkOutReminderMinutes,
                    )
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            labSettings = latestSettings,
                            myOpenVisit = createdLog,
                            lastGeofenceNote = "${geoCheck.message} Reminder set for ${latestSettings.checkOutReminderMinutes} min.",
                            lastGeofenceAccuracyWarning = geoCheck.poorAccuracyWarning,
                            bannerMessage = "Checked in successfully!",
                            bannerIsError = false,
                        )
                    }
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            lastGeofenceError = checkInRes.error,
                        )
                    }
                }
            }
        }
    }

    fun checkOutCurrentStudent() {
        if (!requireOnlineOrShowError()) return
        val openLog = _uiState.value.myOpenVisit ?: return
        val studentId = _uiState.value.currentStudent?.id ?: return

        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Checking out…") }
            when (val res = repo.checkOutLogById(openLog.id)) {
                is RepoResult.Success -> {
                    ReminderScheduler.cancelCheckOutReminder(appContext, studentId)
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            myOpenVisit = null,
                            lastGeofenceNote = null,
                            lastGeofenceError = null,
                            bannerMessage = "Checked out at ${res.data.checkOutIst ?: "now"} IST.",
                            bannerIsError = false,
                        )
                    }
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            bannerMessage = res.error,
                            bannerIsError = true,
                        )
                    }
                }
            }
        }
    }

    fun updateMyVisitPurpose(logId: String, purpose: String) {
        if (!requireOnlineOrShowError()) return
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Updating purpose…") }
            when (val res = repo.updateAttendancePurpose(logId, purpose)) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            bannerMessage = "Visit purpose updated.",
                            bannerIsError = false,
                        )
                    }
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update {
                        it.copy(busy = false, busyLabel = null, bannerMessage = res.error, bannerIsError = true)
                    }
                }
            }
        }
    }

    fun updateStudentProfile(name: String, phone: String) {
        if (!requireOnlineOrShowError()) return
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Saving profile…") }
            when (val res = repo.updateCurrentStudentProfile(name, phone)) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            currentStudent = res.data,
                            bannerMessage = "Profile updated successfully.",
                            bannerIsError = false,
                        )
                    }
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update {
                        it.copy(busy = false, busyLabel = null, bannerMessage = res.error, bannerIsError = true)
                    }
                }
            }
        }
    }

    /* ===================================================================== */
    /* In-Charge & Admin Actions                                             */
    /* ===================================================================== */

    fun staffCheckOutLog(logId: String) {
        if (!requireOnlineOrShowError()) return
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Recording staff check-out…") }
            when (val res = repo.checkOutLogById(logId)) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            bannerMessage = "${res.data.studentName} checked out (Staff).",
                            bannerIsError = false,
                        )
                    }
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update {
                        it.copy(busy = false, busyLabel = null, bannerMessage = res.error, bannerIsError = true)
                    }
                }
            }
        }
    }

    fun manualCheckInStudent(student: StudentRecord, purpose: String, section: LabSection?) {
        if (!requireOnlineOrShowError()) return
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Recording manual check-in…") }
            when (
                val res = repo.checkInStudent(
                    studentId = student.id,
                    purpose = purpose,
                    section = section,
                    checkInMethod = "Manual",
                    geo = null,
                )
            ) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            bannerMessage = "Checked in ${student.name} manually (${res.data.refCode}).",
                            bannerIsError = false,
                        )
                    }
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update {
                        it.copy(busy = false, busyLabel = null, bannerMessage = res.error, bannerIsError = true)
                    }
                }
            }
        }
    }

    fun registerStudentFromDesk(name: String, email: String, phone: String, onDone: () -> Unit) {
        if (!requireOnlineOrShowError()) return
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Registering student…") }
            when (val res = repo.registerStudentFromDesk(name, email, phone)) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            bannerMessage = "${res.data.name} registered and password-setup email sent.",
                            bannerIsError = false,
                        )
                    }
                    onDone()
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update {
                        it.copy(busy = false, busyLabel = null, bannerMessage = res.error, bannerIsError = true)
                    }
                }
            }
        }
    }

    fun toggleBlockStudent(student: StudentRecord) {
        if (!requireOnlineOrShowError()) return
        val nextBlocked = !student.isBlocked
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = if (nextBlocked) "Blocking student…" else "Unblocking student…") }
            when (val res = repo.setStudentBlocked(student.id, nextBlocked)) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            bannerMessage = if (nextBlocked) "${student.name} has been blocked." else "${student.name} has been unblocked.",
                            bannerIsError = false,
                        )
                    }
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update {
                        it.copy(busy = false, busyLabel = null, bannerMessage = res.error, bannerIsError = true)
                    }
                }
            }
        }
    }

    fun updateSectionStatus(section: LabSection, status: String) {
        if (!requireOnlineOrShowError()) return
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Updating bay status…") }
            when (val res = repo.saveSectionStatus(section, status)) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            bannerMessage = "${section.name} marked as $status.",
                            bannerIsError = false,
                        )
                    }
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update {
                        it.copy(busy = false, busyLabel = null, bannerMessage = res.error, bannerIsError = true)
                    }
                }
            }
        }
    }

    fun publishNotice(title: String, message: String, type: String, onDone: () -> Unit) {
        if (!requireOnlineOrShowError()) return
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Publishing notice…") }
            when (val res = repo.addNotice(title, message, type)) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(busy = false, busyLabel = null, bannerMessage = "Notice published.", bannerIsError = false)
                    }
                    onDone()
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update {
                        it.copy(busy = false, busyLabel = null, bannerMessage = res.error, bannerIsError = true)
                    }
                }
            }
        }
    }

    fun toggleNotice(notice: LabNotice) {
        if (!requireOnlineOrShowError()) return
        viewModelScope.launch {
            when (val res = repo.toggleNotice(notice.id, !notice.active)) {
                is RepoResult.Success -> refreshAllData()
                is RepoResult.Failure -> _uiState.update {
                    it.copy(bannerMessage = res.error, bannerIsError = true)
                }
            }
        }
    }

    fun deleteNotice(notice: LabNotice) {
        if (!requireOnlineOrShowError()) return
        viewModelScope.launch {
            when (val res = repo.deleteNotice(notice.id)) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(bannerMessage = "Notice deleted.", bannerIsError = false)
                    }
                    refreshAllData()
                }
                is RepoResult.Failure -> _uiState.update {
                    it.copy(bannerMessage = res.error, bannerIsError = true)
                }
            }
        }
    }

    /* ===================================================================== */
    /* Admin-Only Actions                                                    */
    /* ===================================================================== */

    fun captureCurrentLocationAsLab(radiusMeters: Int) {
        if (!requireOnlineOrShowError()) return
        viewModelScope.launch {
            _uiState.update {
                it.copy(busy = true, busyLabel = "Capturing high-accuracy GPS…", capturedLocationNotice = null)
            }
            val cap = GeofenceHelper.captureLabCoordinates(appContext)
            if (!cap.ok || cap.latitude == null || cap.longitude == null) {
                _uiState.update {
                    it.copy(
                        busy = false,
                        busyLabel = null,
                        bannerMessage = cap.error ?: "Could not capture GPS location.",
                        bannerIsError = true,
                    )
                }
                return@launch
            }
            val cleanRadius = radiusMeters.coerceIn(1, 5000)
            when (val saveRes = repo.saveLabLocationConfig(cap.latitude, cap.longitude, cleanRadius)) {
                is RepoResult.Success -> {
                    val note = buildString {
                        append("Saved lab coordinates (${cap.latitude}, ${cap.longitude}) with ±${cap.accuracyMeters ?: 0}m accuracy.")
                        if (!cap.poorAccuracyWarning.isNullOrBlank()) {
                            append(" ${cap.poorAccuracyWarning}")
                        }
                    }
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            capturedLocationNotice = note,
                            bannerMessage = "Innovation Lab location updated.",
                            bannerIsError = false,
                        )
                    }
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update {
                        it.copy(busy = false, busyLabel = null, bannerMessage = saveRes.error, bannerIsError = true)
                    }
                }
            }
        }
    }

    fun saveLabLocationManual(latStr: String, lngStr: String, radiusStr: String) {
        if (!requireOnlineOrShowError()) return
        val lat = latStr.trim().toDoubleOrNull()
        val lng = lngStr.trim().toDoubleOrNull()
        val radius = radiusStr.trim().toIntOrNull()
        if (lat == null || lng == null || radius == null) {
            _uiState.update {
                it.copy(bannerMessage = "Enter valid numbers for latitude, longitude, and radius.", bannerIsError = true)
            }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Saving lab coordinates…") }
            when (val res = repo.saveLabLocationConfig(lat, lng, radius)) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            bannerMessage = "Lab geofence coordinates saved (${radius}m radius).",
                            bannerIsError = false,
                        )
                    }
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update {
                        it.copy(busy = false, busyLabel = null, bannerMessage = res.error, bannerIsError = true)
                    }
                }
            }
        }
    }

    fun saveAutoCheckOutConfig(enabled: Boolean, timeIst: String, reminderMinutesStr: String) {
        if (!requireOnlineOrShowError()) return
        val mins = reminderMinutesStr.trim().toIntOrNull()
        if (mins == null || mins !in 5..720) {
            _uiState.update {
                it.copy(bannerMessage = "Reminder delay must be between 5 and 720 minutes.", bannerIsError = true)
            }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Saving schedule settings…") }
            when (val res = repo.saveAutoCheckOutAndReminderConfig(enabled, timeIst, mins)) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            bannerMessage = "Auto check-out and reminder settings saved.",
                            bannerIsError = false,
                        )
                    }
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update {
                        it.copy(busy = false, busyLabel = null, bannerMessage = res.error, bannerIsError = true)
                    }
                }
            }
        }
    }

    fun addStaffMember(name: String, email: String, role: String, onDone: () -> Unit) {
        if (!requireOnlineOrShowError()) return
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Adding staff member…") }
            when (val res = repo.addStaffMember(name, email, role)) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            bannerMessage = "${res.data.name} added as ${res.data.role}.",
                            bannerIsError = false,
                        )
                    }
                    onDone()
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update {
                        it.copy(busy = false, busyLabel = null, bannerMessage = res.error, bannerIsError = true)
                    }
                }
            }
        }
    }

    fun removeStaffMember(staff: StaffProfile) {
        if (!requireOnlineOrShowError()) return
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, busyLabel = "Removing staff access…") }
            when (val res = repo.removeStaffMember(staff)) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(
                            busy = false,
                            busyLabel = null,
                            bannerMessage = "Removed ${staff.name} from staff.",
                            bannerIsError = false,
                        )
                    }
                    refreshAllData()
                }
                is RepoResult.Failure -> {
                    _uiState.update {
                        it.copy(busy = false, busyLabel = null, bannerMessage = res.error, bannerIsError = true)
                    }
                }
            }
        }
    }
}
