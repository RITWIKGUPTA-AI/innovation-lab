package com.innolab.attendance.data

import android.content.Context
import com.google.firebase.auth.AuthCredential
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.SetOptions
import com.innolab.attendance.model.AttendanceLog
import com.innolab.attendance.model.GeoReading
import com.innolab.attendance.model.GoogleProfileDraft
import com.innolab.attendance.model.GoogleSheetsConfig
import com.innolab.attendance.model.LabNotice
import com.innolab.attendance.model.LabSection
import com.innolab.attendance.model.LabSettings
import com.innolab.attendance.model.StaffProfile
import com.innolab.attendance.model.StudentRecord
import com.innolab.attendance.model.UserRole
import com.innolab.attendance.util.IstTime
import kotlinx.coroutines.tasks.await
import java.security.SecureRandom
import java.util.Locale

sealed class RepoResult<out T> {
    data class Success<T>(val data: T) : RepoResult<T>()
    data class Failure(val error: String) : RepoResult<Nothing>()
}

sealed class GoogleStudentSignInOutcome {
    data class SignedInStudent(val student: StudentRecord, val logs: List<AttendanceLog>) : GoogleStudentSignInOutcome()
    data class NeedsPhoneCompletion(val draft: GoogleProfileDraft) : GoogleStudentSignInOutcome()
}

data class SessionIdentity(
    val user: FirebaseUser,
    val role: UserRole,
    val staffProfile: StaffProfile? = null,
    val studentProfile: StudentRecord? = null,
)

class LabRepository(private val context: Context) {
    private val appContext = context.applicationContext
    private val auth get() = FirebaseClient.auth(appContext)
    private val db get() = FirebaseClient.db(appContext)

    private val emailRegex = Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")
    private val hm24Regex = Regex("^([01]\\d|2[0-3]):[0-5]\\d$")

    fun currentUser(): FirebaseUser? = auth.currentUser

    fun signOut() {
        auth.signOut()
    }

    suspend fun runStartupProbe(): Boolean {
        return FirebaseClient.testConnection(appContext)
    }

    fun normalizePhoneKey(phone: String): String {
        val digits = phone.filter { it.isDigit() }
        return if (digits.length == 12 && digits.startsWith("91")) {
            digits.substring(2)
        } else {
            digits
        }
    }

    /* ===================================================================== */
    /* Session Resolution & Authentication                                   */
    /* ===================================================================== */

    suspend fun resolveCurrentSessionIdentity(): RepoResult<SessionIdentity?> {
        val user = auth.currentUser ?: return RepoResult.Success(null)
        return try {
            val staff = fetchOrBootstrapStaffProfile(user)
            if (staff != null) {
                val role = if (staff.isAdmin) UserRole.ADMIN else UserRole.INCHARGE
                RepoResult.Success(SessionIdentity(user = user, role = role, staffProfile = staff))
            } else {
                val stuSnap = db.collection("users").document(user.uid).get().await()
                if (!stuSnap.exists()) {
                    // Signed-in Google user may be halfway through phone completion, or unregistered
                    RepoResult.Success(null)
                } else {
                    val data = stuSnap.data ?: emptyMap()
                    val status = (data["status"] as? String).orEmpty().ifBlank { "active" }
                    if (status == "blocked") {
                        auth.signOut()
                        RepoResult.Failure("This student account is disabled. Contact lab staff.")
                    } else {
                        val student = mapStudentDoc(stuSnap.id, data)
                        RepoResult.Success(
                            SessionIdentity(
                                user = user,
                                role = UserRole.STUDENT,
                                studentProfile = student
                            )
                        )
                    }
                }
            }
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Failed to verify account session."))
        }
    }

    private suspend fun ensureBootstrappedSuperAdmin(user: FirebaseUser): StaffProfile {
        val rawName = (user.displayName ?: "").trim()
        val name = if (rawName.length >= 2) rawName.take(120) else "Super Admin"
        val profile = StaffProfile(
            uid = user.uid,
            role = "admin",
            name = name,
            email = FirebaseClient.BOOTSTRAPPED_ADMIN_EMAIL,
        )
        runCatching {
            db.collection("staff").document(user.uid).set(
                mapOf(
                    "role" to "admin",
                    "name" to profile.name,
                    "email" to profile.email,
                )
            ).await()
        }
        return profile
    }

    suspend fun fetchOrBootstrapStaffProfile(user: FirebaseUser): StaffProfile? {
        val isSuperAdmin = FirebaseClient.isSuperAdminEmail(user.email)
        return try {
            val snap = db.collection("staff").document(user.uid).get().await()
            if (isSuperAdmin) {
                if (snap.exists()) {
                    val role = snap.getString("role")
                    val email = snap.getString("email")?.trim()?.lowercase(Locale.US)
                    val name = snap.getString("name")?.trim().orEmpty()
                    if (role == "admin" && email == FirebaseClient.BOOTSTRAPPED_ADMIN_EMAIL && name.length >= 2) {
                        return StaffProfile(
                            uid = snap.id,
                            role = "admin",
                            name = name,
                            email = email,
                        )
                    }
                }
                return ensureBootstrappedSuperAdmin(user)
            }
            if (!snap.exists()) return null
            val role = if (snap.getString("role") == "incharge") "incharge" else "admin"
            val name = snap.getString("name")?.trim()?.takeIf { it.isNotBlank() } ?: "Lab Staff"
            val email = snap.getString("email")?.trim()?.lowercase(Locale.US).orEmpty()
            StaffProfile(uid = snap.id, role = role, name = name, email = email)
        } catch (err: Exception) {
            if (isSuperAdmin) {
                ensureBootstrappedSuperAdmin(user)
            } else {
                null
            }
        }
    }

    suspend fun loginStudentWithEmail(
        email: String,
        password: String,
    ): RepoResult<SessionIdentity> {
        val cleanEmail = email.trim().lowercase(Locale.US)
        val cleanPassword = password.trim()
        if (cleanEmail.isBlank() || !emailRegex.matches(cleanEmail)) {
            return RepoResult.Failure("Please enter a valid registered email address.")
        }
        if (cleanPassword.isBlank()) {
            return RepoResult.Failure("Please enter your password.")
        }

        return try {
            val res = auth.signInWithEmailAndPassword(cleanEmail, cleanPassword).await()
            val user = res.user ?: return RepoResult.Failure("Sign-in did not return a user.")

            val userRef = db.collection("users").document(user.uid)
            val snap = userRef.get().await()
            if (!snap.exists()) {
                val staff = fetchOrBootstrapStaffProfile(user)
                auth.signOut()
                return if (staff != null) {
                    RepoResult.Failure("This email belongs to a staff or admin account. Please sign in on the Staff & Admin Login tab.")
                } else {
                    RepoResult.Failure("Your student profile was not found. Please register once to create your profile.")
                }
            }

            val data = snap.data ?: emptyMap()
            if ((data["status"] as? String) == "blocked") {
                auth.signOut()
                return RepoResult.Failure("This student account is disabled. Contact lab staff.")
            }

            runCatching {
                userRef.update(
                    mapOf(
                        "lastLoginAt" to FieldValue.serverTimestamp(),
                        "updatedAt" to FieldValue.serverTimestamp(),
                    )
                ).await()
            }

            RepoResult.Success(
                SessionIdentity(
                    user = user,
                    role = UserRole.STUDENT,
                    studentProfile = mapStudentDoc(snap.id, data),
                )
            )
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Invalid email or password."))
        }
    }

    suspend fun registerStudentAccount(
        name: String,
        email: String,
        phone: String,
        password: String,
    ): RepoResult<SessionIdentity> {
        val cleanName = name.trim()
        val cleanEmail = email.trim().lowercase(Locale.US)
        val cleanPhone = phone.trim()
        val cleanPassword = password.trim()

        if (cleanName.length < 2 || cleanName.length > 120) {
            return RepoResult.Failure("Student name must be 2 to 120 characters long.")
        }
        if (!emailRegex.matches(cleanEmail)) {
            return RepoResult.Failure("Please enter a valid email address.")
        }
        if (FirebaseClient.isSuperAdminEmail(cleanEmail)) {
            return RepoResult.Failure("This email is reserved for the lab super admin. Please use Staff & Admin Login.")
        }
        val phoneKey = normalizePhoneKey(cleanPhone)
        if (phoneKey.length !in 7..15 || cleanPhone.length !in 7..30) {
            return RepoResult.Failure("Please enter a valid phone number (7–15 digits).")
        }
        if (cleanPassword.length < 6) {
            return RepoResult.Failure("Password must be at least 6 characters long.")
        }

        return try {
            val cred = auth.createUserWithEmailAndPassword(cleanEmail, cleanPassword).await()
            val user = cred.user ?: return RepoResult.Failure("Account creation failed.")

            val batchResult = createUserProfileBatch(
                firestore = db,
                uid = user.uid,
                name = cleanName,
                email = cleanEmail,
                phone = cleanPhone,
            )
            if (batchResult is RepoResult.Failure) {
                runCatching { user.delete().await() }
                auth.signOut()
                return batchResult
            }
            val student = (batchResult as RepoResult.Success).data
            RepoResult.Success(
                SessionIdentity(
                    user = user,
                    role = UserRole.STUDENT,
                    studentProfile = student,
                )
            )
        } catch (err: Exception) {
            val msg = FirebaseClient.formatError(err, "Could not register student.")
            if (msg.contains("email_already_in_use", ignoreCase = true)) {
                // Attempt self-healing profile completion if password matches
                return try {
                    val cred = auth.signInWithEmailAndPassword(cleanEmail, cleanPassword).await()
                    val user = cred.user!!
                    val existingSnap = db.collection("users").document(user.uid).get().await()
                    if (existingSnap.exists()) {
                        val data = existingSnap.data ?: emptyMap()
                        if ((data["status"] as? String) == "blocked") {
                            auth.signOut()
                            RepoResult.Failure("This student account is disabled. Contact lab staff.")
                        } else {
                            RepoResult.Success(
                                SessionIdentity(
                                    user = user,
                                    role = UserRole.STUDENT,
                                    studentProfile = mapStudentDoc(existingSnap.id, data),
                                )
                            )
                        }
                    } else {
                        val heal = createUserProfileBatch(db, user.uid, cleanName, cleanEmail, cleanPhone)
                        when (heal) {
                            is RepoResult.Success -> RepoResult.Success(
                                SessionIdentity(user = user, role = UserRole.STUDENT, studentProfile = heal.data)
                            )
                            is RepoResult.Failure -> {
                                auth.signOut()
                                heal
                            }
                        }
                    }
                } catch (_: Exception) {
                    RepoResult.Failure("An account with this email is already registered. Please sign in or reset your password.")
                }
            }
            RepoResult.Failure(msg)
        }
    }

    suspend fun signInStudentWithGoogleCredential(credential: AuthCredential): RepoResult<GoogleStudentSignInOutcome> {
        return try {
            val res = auth.signInWithCredential(credential).await()
            val user = res.user ?: return RepoResult.Failure("Google sign-in did not return a user.")

            if (FirebaseClient.isSuperAdminEmail(user.email)) {
                ensureBootstrappedSuperAdmin(user)
                auth.signOut()
                return RepoResult.Failure("This email belongs to the lab super admin. Please sign in on the Staff & Admin Login tab.")
            }

            val staff = fetchOrBootstrapStaffProfile(user)
            if (staff != null) {
                auth.signOut()
                return RepoResult.Failure("This email belongs to a staff/admin account. Please sign in on the Staff & Admin Login tab.")
            }

            val userRef = db.collection("users").document(user.uid)
            val snap = userRef.get().await()
            if (snap.exists()) {
                val data = snap.data ?: emptyMap()
                if ((data["status"] as? String) == "blocked") {
                    auth.signOut()
                    return RepoResult.Failure("This student account is disabled. Contact lab staff.")
                }
                runCatching {
                    userRef.update(
                        mapOf(
                            "lastLoginAt" to FieldValue.serverTimestamp(),
                            "updatedAt" to FieldValue.serverTimestamp(),
                        )
                    ).await()
                }
                val logs = when (val logsRes = fetchAttendanceLogsForStudent(user.uid)) {
                    is RepoResult.Success -> logsRes.data
                    is RepoResult.Failure -> emptyList()
                }
                RepoResult.Success(
                    GoogleStudentSignInOutcome.SignedInStudent(
                        student = mapStudentDoc(snap.id, data),
                        logs = logs,
                    )
                )
            } else {
                val cleanEmail = (user.email ?: "").trim().lowercase(Locale.US)
                val fallbackName = (user.displayName ?: "").trim()
                    .ifBlank { cleanEmail.substringBefore("@").ifBlank { "Student" } }
                RepoResult.Success(
                    GoogleStudentSignInOutcome.NeedsPhoneCompletion(
                        GoogleProfileDraft(
                            uid = user.uid,
                            name = fallbackName,
                            email = cleanEmail,
                        )
                    )
                )
            }
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Google sign-in failed."))
        }
    }

    suspend fun completeGoogleStudentProfile(
        name: String,
        phone: String,
    ): RepoResult<SessionIdentity> {
        val user = auth.currentUser ?: return RepoResult.Failure("Google session expired. Please sign in again.")
        val cleanName = name.trim()
        val cleanEmail = (user.email ?: "").trim().lowercase(Locale.US)
        val cleanPhone = phone.trim()

        if (cleanName.length < 2 || cleanName.length > 120) {
            return RepoResult.Failure("Full name must be 2 to 120 characters.")
        }
        val phoneKey = normalizePhoneKey(cleanPhone)
        if (phoneKey.length !in 7..15 || cleanPhone.length !in 7..30) {
            return RepoResult.Failure("Please enter a valid phone number (7–15 digits).")
        }

        return when (val res = createUserProfileBatch(db, user.uid, cleanName, cleanEmail, cleanPhone)) {
            is RepoResult.Success -> RepoResult.Success(
                SessionIdentity(user = user, role = UserRole.STUDENT, studentProfile = res.data)
            )
            is RepoResult.Failure -> res
        }
    }

    suspend fun loginStaffWithEmail(email: String, password: String): RepoResult<SessionIdentity> {
        val cleanEmail = email.trim().lowercase(Locale.US)
        val cleanPassword = password.trim()
        if (cleanEmail.isBlank() || !emailRegex.matches(cleanEmail)) {
            return RepoResult.Failure("Please enter a valid staff email address.")
        }
        if (cleanPassword.isBlank()) {
            return RepoResult.Failure("Please enter your password.")
        }

        return try {
            val res = auth.signInWithEmailAndPassword(cleanEmail, cleanPassword).await()
            val user = res.user ?: return RepoResult.Failure("Sign-in failed.")
            val staff = fetchOrBootstrapStaffProfile(user)
            if (staff == null) {
                auth.signOut()
                return RepoResult.Failure("This account does not have staff or admin access. Students should use the Student Login tab.")
            }
            val role = if (staff.isAdmin) UserRole.ADMIN else UserRole.INCHARGE
            RepoResult.Success(SessionIdentity(user = user, role = role, staffProfile = staff))
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Unable to sign in right now."))
        }
    }

    suspend fun loginStaffWithGoogleCredential(credential: AuthCredential): RepoResult<SessionIdentity> {
        return try {
            val res = auth.signInWithCredential(credential).await()
            val user = res.user ?: return RepoResult.Failure("Google sign-in did not return a user.")
            val staff = fetchOrBootstrapStaffProfile(user)
            if (staff == null) {
                auth.signOut()
                return RepoResult.Failure("This Google account does not have staff or admin access. Students should use the Student Login tab.")
            }
            val role = if (staff.isAdmin) UserRole.ADMIN else UserRole.INCHARGE
            RepoResult.Success(SessionIdentity(user = user, role = role, staffProfile = staff))
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Google sign-in failed."))
        }
    }

    suspend fun sendPasswordReset(email: String): RepoResult<Unit> {
        val cleanEmail = email.trim().lowercase(Locale.US)
        if (!emailRegex.matches(cleanEmail)) {
            return RepoResult.Failure("Please enter a valid email address.")
        }
        return try {
            auth.sendPasswordResetEmail(cleanEmail).await()
            RepoResult.Success(Unit)
        } catch (err: Exception) {
            val msg = FirebaseClient.formatError(err, "Could not send password reset email.")
            if (msg.contains("user_not_found", ignoreCase = true)) {
                RepoResult.Success(Unit) // Prevent enumeration
            } else {
                RepoResult.Failure(msg)
            }
        }
    }

    /* ===================================================================== */
    /* Student Profile & Phone Index                                         */
    /* ===================================================================== */

    private suspend fun createUserProfileBatch(
        firestore: com.google.firebase.firestore.FirebaseFirestore,
        uid: String,
        name: String,
        email: String,
        phone: String,
    ): RepoResult<StudentRecord> {
        val phoneKey = normalizePhoneKey(phone)
        return try {
            val existingPhone = firestore.collection("phoneIndex").document(phoneKey).get().await()
            if (existingPhone.exists() && existingPhone.getString("uid") != uid) {
                return RepoResult.Failure("A student with this phone number is already registered.")
            }

            val batch = firestore.batch()
            batch.set(
                firestore.collection("users").document(uid),
                mapOf(
                    "name" to name,
                    "email" to email,
                    "phone" to phone,
                    "status" to "active",
                    "createdAt" to FieldValue.serverTimestamp(),
                    "lastLoginAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            )
            batch.set(firestore.collection("phoneIndex").document(phoneKey), mapOf("uid" to uid))
            batch.commit().await()

            val snap = runCatching { firestore.collection("users").document(uid).get().await() }.getOrNull()
            if (snap != null && snap.exists()) {
                RepoResult.Success(mapStudentDoc(snap.id, snap.data ?: emptyMap()))
            } else {
                val nowIso = java.time.Instant.now().toString()
                RepoResult.Success(
                    StudentRecord(
                        id = uid,
                        name = name,
                        email = email,
                        phone = phone,
                        status = "active",
                        createdAtIso = nowIso,
                        registeredAtIst = IstTime.formatDateTime12h(nowIso),
                    )
                )
            }
        } catch (err: Exception) {
            if (FirebaseClient.isPermissionDenied(err)) {
                val phoneSnap = runCatching {
                    firestore.collection("phoneIndex").document(phoneKey).get().await()
                }.getOrNull()
                if (phoneSnap != null && phoneSnap.exists() && phoneSnap.getString("uid") != uid) {
                    return RepoResult.Failure("A student with this phone number is already registered.")
                }
            }
            RepoResult.Failure(FirebaseClient.formatError(err, "Could not save student profile."))
        }
    }

    suspend fun updateCurrentStudentProfile(
        name: String,
        phone: String,
    ): RepoResult<StudentRecord> {
        val user = auth.currentUser ?: return RepoResult.Failure("Please sign in to update your profile.")
        val cleanName = name.trim()
        val cleanPhone = phone.trim()

        if (cleanName.length < 2 || cleanName.length > 120) {
            return RepoResult.Failure("Name must be between 2 and 120 characters.")
        }
        val newPhoneKey = normalizePhoneKey(cleanPhone)
        if (newPhoneKey.length !in 7..15 || cleanPhone.length !in 7..30) {
            return RepoResult.Failure("Please enter a valid phone number (7–15 digits).")
        }

        return try {
            val userRef = db.collection("users").document(user.uid)
            val snap = userRef.get().await()
            if (!snap.exists()) return RepoResult.Failure("Student profile not found.")
            val oldPhone = snap.getString("phone").orEmpty()
            val oldPhoneKey = normalizePhoneKey(oldPhone)

            val batch = db.batch()
            if (newPhoneKey != oldPhoneKey) {
                val existingPhone = db.collection("phoneIndex").document(newPhoneKey).get().await()
                if (existingPhone.exists() && existingPhone.getString("uid") != user.uid) {
                    return RepoResult.Failure("A student with this phone number is already registered.")
                }
                if (oldPhoneKey.isNotBlank()) {
                    batch.delete(db.collection("phoneIndex").document(oldPhoneKey))
                }
                batch.set(db.collection("phoneIndex").document(newPhoneKey), mapOf("uid" to user.uid))
            }

            batch.update(
                userRef,
                mapOf(
                    "name" to cleanName,
                    "phone" to cleanPhone,
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            )
            batch.commit().await()

            val updated = userRef.get().await()
            RepoResult.Success(mapStudentDoc(updated.id, updated.data ?: emptyMap()))
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Failed to update profile."))
        }
    }

    /* ===================================================================== */
    /* Attendance Check-In / Check-Out / Purpose                             */
    /* ===================================================================== */

    suspend fun checkInStudent(
        studentId: String,
        purpose: String,
        section: LabSection?,
        checkInMethod: String, // "GPS" | "Direct" | "Manual"
        geo: GeoReading? = null,
    ): RepoResult<AttendanceLog> {
        val caller = auth.currentUser ?: return RepoResult.Failure("Please sign in to check in.")
        val cleanStudentId = studentId.trim()
        val cleanPurpose = purpose.trim()

        if (cleanStudentId.isBlank()) {
            return RepoResult.Failure("Please select a registered student first.")
        }
        if (cleanPurpose.length !in 3..300) {
            return RepoResult.Failure("Purpose of visit must be between 3 and 300 characters.")
        }

        return try {
            val openSnap = db.collection("openVisits").document(cleanStudentId).get().await()
            if (openSnap.exists()) {
                val ts = IstTime.timestampToIso(openSnap.get("checkIn"))
                val label = IstTime.formatTime12h(ts).ifBlank { "earlier" }
                return RepoResult.Failure("Student already has an open visit (checked in at $label IST). Please check out first.")
            }

            val userSnap = db.collection("users").document(cleanStudentId).get().await()
            if (!userSnap.exists()) {
                return RepoResult.Failure("Selected student profile was not found.")
            }
            if (userSnap.getString("status") == "blocked") {
                return RepoResult.Failure("This student account is disabled. Contact lab staff.")
            }

            val attendanceRef = db.collection("attendance").document()
            val openVisitRef = db.collection("openVisits").document(cleanStudentId)
            val logDate = IstTime.todayIsoDate()

            val attendancePayload = mutableMapOf<String, Any?>(
                "studentId" to cleanStudentId,
                "studentName" to (userSnap.getString("name") ?: "Student"),
                "studentEmail" to (userSnap.getString("email") ?: ""),
                "logDate" to logDate,
                "checkIn" to FieldValue.serverTimestamp(),
                "checkOut" to null,
                "purpose" to cleanPurpose,
                "checkInMethod" to checkInMethod,
                "recordedBy" to if (checkInMethod == "Manual") caller.uid else null,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp(),
            )
            if (section != null) {
                attendancePayload["sectionId"] = section.id
                attendancePayload["sectionName"] = section.name
            }
            if (geo != null) {
                attendancePayload["geo"] = mapOf(
                    "lat" to geo.lat,
                    "lng" to geo.lng,
                    "accuracy" to geo.accuracy,
                    "distanceMeters" to geo.distanceMeters,
                    "withinGeofence" to geo.withinGeofence,
                    "verifiedAt" to geo.verifiedAt,
                )
            }

            val batch = db.batch()
            batch.set(attendanceRef, attendancePayload)
            batch.set(
                openVisitRef,
                mapOf(
                    "logId" to attendanceRef.id,
                    "checkIn" to FieldValue.serverTimestamp(),
                )
            )
            batch.commit().await()

            val savedSnap = runCatching { attendanceRef.get().await() }.getOrNull()
            if (savedSnap != null && savedSnap.exists()) {
                RepoResult.Success(mapAttendanceDoc(savedSnap.id, savedSnap.data ?: emptyMap()))
            } else {
                val nowIso = java.time.Instant.now().toString()
                RepoResult.Success(
                    AttendanceLog(
                        id = attendanceRef.id,
                        refCode = IstTime.makeRefCode(attendanceRef.id),
                        studentId = cleanStudentId,
                        studentName = userSnap.getString("name") ?: "Student",
                        studentEmail = userSnap.getString("email") ?: "",
                        studentPhone = userSnap.getString("phone") ?: "",
                        logDate = logDate,
                        displayDate = IstTime.formatDisplayDate(logDate),
                        checkInIso = nowIso,
                        checkOutIso = null,
                        checkInIst = IstTime.formatTime12h(nowIso),
                        checkOutIst = null,
                        purpose = cleanPurpose,
                        sectionId = section?.id,
                        sectionName = section?.name ?: "General Lab",
                        durationLabel = "0m",
                        checkInMethod = checkInMethod,
                        checkOutMethod = null,
                        geoDistanceMeters = geo?.distanceMeters,
                        geoAccuracyMeters = geo?.accuracy,
                        geoVerifiedAt = geo?.verifiedAt,
                    )
                )
            }
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Failed to check in."))
        }
    }

    suspend fun checkOutLogById(logId: String): RepoResult<AttendanceLog> {
        val caller = auth.currentUser ?: return RepoResult.Failure("Please sign in to check out.")
        val cleanLogId = logId.trim()
        if (cleanLogId.isBlank()) return RepoResult.Failure("Invalid log ID.")

        return try {
            val attRef = db.collection("attendance").document(cleanLogId)
            val snap = attRef.get().await()
            if (!snap.exists()) return RepoResult.Failure("Attendance visit not found.")
            if (snap.get("checkOut") != null) {
                val existingOut = IstTime.formatTime12h(IstTime.timestampToIso(snap.get("checkOut")))
                return RepoResult.Failure("This visit was already checked out at $existingOut IST.")
            }

            val staff = fetchOrBootstrapStaffProfile(caller)
            val checkOutMethod = if (staff != null) "Staff" else "Student"
            val studentId = snap.getString("studentId").orEmpty()

            val batch = db.batch()
            batch.update(
                attRef,
                mapOf(
                    "checkOut" to FieldValue.serverTimestamp(),
                    "checkOutMethod" to checkOutMethod,
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            )
            if (studentId.isNotBlank()) {
                batch.delete(db.collection("openVisits").document(studentId))
            }
            batch.commit().await()

            val updated = attRef.get().await()
            RepoResult.Success(mapAttendanceDoc(updated.id, updated.data ?: emptyMap()))
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Failed to save check-out."))
        }
    }

    suspend fun updateAttendancePurpose(logId: String, purpose: String): RepoResult<AttendanceLog> {
        val cleanPurpose = purpose.trim()
        if (cleanPurpose.length !in 3..300) {
            return RepoResult.Failure("Purpose must be between 3 and 300 characters.")
        }
        return try {
            val ref = db.collection("attendance").document(logId.trim())
            ref.update(
                mapOf(
                    "purpose" to cleanPurpose,
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
            val updated = ref.get().await()
            RepoResult.Success(mapAttendanceDoc(updated.id, updated.data ?: emptyMap()))
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Failed to update purpose."))
        }
    }

    /* ===================================================================== */
    /* Queries (Student & Staff)                                             */
    /* ===================================================================== */

    suspend fun fetchAttendanceLogsForStudent(studentId: String): RepoResult<List<AttendanceLog>> {
        return try {
            val snap = try {
                db.collection("attendance")
                    .whereEqualTo("studentId", studentId)
                    .orderBy("checkIn", Query.Direction.DESCENDING)
                    .limit(200)
                    .get()
                    .await()
            } catch (_: Exception) {
                db.collection("attendance")
                    .whereEqualTo("studentId", studentId)
                    .limit(200)
                    .get()
                    .await()
            }
            val list = snap.documents
                .map { mapAttendanceDoc(it.id, it.data ?: emptyMap()) }
                .sortedByDescending { it.checkInIso }
            RepoResult.Success(list)
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Could not load your visit history."))
        }
    }

    suspend fun fetchOpenVisitForStudent(studentId: String): RepoResult<AttendanceLog?> {
        return try {
            val openSnap = db.collection("openVisits").document(studentId).get().await()
            if (!openSnap.exists()) return RepoResult.Success(null)
            val logId = openSnap.getString("logId").orEmpty()
            if (logId.isBlank()) return RepoResult.Success(null)
            val logSnap = db.collection("attendance").document(logId).get().await()
            if (logSnap.exists()) {
                val log = mapAttendanceDoc(logSnap.id, logSnap.data ?: emptyMap())
                if (log.isOpen) RepoResult.Success(log) else RepoResult.Success(null)
            } else {
                RepoResult.Success(null)
            }
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Could not verify active visit."))
        }
    }

    suspend fun fetchAllStudents(): RepoResult<List<StudentRecord>> {
        return try {
            val snap = db.collection("users")
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .limit(500)
                .get()
                .await()
            val list = snap.documents.map { mapStudentDoc(it.id, it.data ?: emptyMap()) }
            RepoResult.Success(list)
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Could not load students."))
        }
    }

    suspend fun fetchAllAttendanceLogs(): RepoResult<List<AttendanceLog>> {
        return try {
            val snap = db.collection("attendance")
                .orderBy("checkIn", Query.Direction.DESCENDING)
                .limit(500)
                .get()
                .await()
            val list = snap.documents.map { mapAttendanceDoc(it.id, it.data ?: emptyMap()) }
            RepoResult.Success(list)
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Could not load attendance logs."))
        }
    }

    suspend fun fetchLabSettings(): RepoResult<LabSettings> {
        return try {
            val labSnap = runCatching { db.collection("settings").document("lab").get().await() }.getOrNull()
            val cfgSnap = runCatching { db.collection("settings").document("labConfig").get().await() }.getOrNull()

            val labData = labSnap?.data ?: emptyMap()
            val cfgData = cfgSnap?.data ?: emptyMap()

            val lat = (cfgData["latitude"] as? Number)?.toDouble()
                ?: (labData["latitude"] as? Number)?.toDouble()
                ?: 28.4595
            val lng = (cfgData["longitude"] as? Number)?.toDouble()
                ?: (labData["longitude"] as? Number)?.toDouble()
                ?: 77.0266
            val radius = (cfgData["geofenceRadiusMeters"] as? Number)?.toInt()
                ?: (labData["geofenceRadiusMeters"] as? Number)?.toInt()
                ?: 50
            val configured = (cfgData["locationConfigured"] as? Boolean)
                ?: (cfgData["latitude"] is Number && cfgData["longitude"] is Number)

            val autoEnabled = (cfgData["autoCheckOutEnabled"] as? Boolean)
                ?: (labData["autoCheckOutEnabled"] as? Boolean)
                ?: false
            val autoTime = (cfgData["autoCheckOutTimeIst"] as? String)
                ?.takeIf { hm24Regex.matches(it) }
                ?: (labData["autoCheckOutTimeIst"] as? String)?.takeIf { hm24Regex.matches(it) }
                ?: "20:00"
            val reminderMins = ((cfgData["checkOutReminderMinutes"] as? Number)?.toInt()
                ?: (labData["checkOutReminderMinutes"] as? Number)?.toInt()
                ?: 120).coerceIn(5, 720)

            RepoResult.Success(
                LabSettings(
                    labName = (labData["labName"] as? String)?.takeIf { it.isNotBlank() } ?: "InnoLab",
                    institutionName = (labData["institutionName"] as? String)?.takeIf { it.isNotBlank() }
                        ?: "Engineering Innovation Center",
                    geofenceRadiusMeters = radius.coerceIn(1, 5000),
                    latitude = lat,
                    longitude = lng,
                    locationConfigured = configured,
                    autoCheckOutEnabled = autoEnabled,
                    autoCheckOutTimeIst = autoTime,
                    checkOutReminderMinutes = reminderMins,
                )
            )
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Could not load lab configuration."))
        }
    }

    suspend fun fetchSections(isStaff: Boolean): RepoResult<List<LabSection>> {
        return try {
            val snap = if (isStaff) {
                db.collection("sections").limit(50).get().await()
            } else {
                db.collection("sections")
                    .whereIn("status", listOf("Open", "Maintenance", "Closed"))
                    .limit(50)
                    .get()
                    .await()
            }
            val list = snap.documents.map { d ->
                val data = d.data ?: emptyMap()
                val total = (data["totalSeats"] as? Number)?.toInt() ?: 0
                val rawEq = (data["equipment"] as? List<*>)?.mapNotNull { it as? String } ?: emptyList()
                LabSection(
                    id = d.id,
                    shortName = (data["shortName"] as? String) ?: d.id,
                    name = (data["name"] as? String) ?: d.id,
                    description = (data["description"] as? String).orEmpty(),
                    totalSeats = total,
                    freeSeats = total,
                    seatPrefix = (data["seatPrefix"] as? String) ?: "S",
                    status = (data["status"] as? String) ?: "Open",
                    supervisor = (data["supervisor"] as? String).orEmpty(),
                    equipment = rawEq,
                    maintenanceNote = data["maintenanceNote"] as? String,
                )
            }.sortedWith(compareBy({ defaultSectionRank(it.id) }, { it.name }))
            RepoResult.Success(list)
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Could not load lab bays."))
        }
    }

    suspend fun fetchNotices(isStaff: Boolean): RepoResult<List<LabNotice>> {
        return try {
            val snap = if (isStaff) {
                db.collection("notices").limit(100).get().await()
            } else {
                db.collection("notices").whereEqualTo("active", true).limit(50).get().await()
            }
            val list = snap.documents
                .map { d ->
                    val data = d.data ?: emptyMap()
                    val sortIso = IstTime.timestampToIso(data["createdAtServer"], "")
                    sortIso to LabNotice(
                        id = d.id,
                        title = (data["title"] as? String).orEmpty(),
                        message = (data["message"] as? String).orEmpty(),
                        type = (data["type"] as? String)?.takeIf {
                            it in listOf("maintenance", "policy", "general")
                        } ?: "general",
                        active = (data["active"] as? Boolean) ?: true,
                        createdAt = (data["createdAt"] as? String) ?: IstTime.todayDisplayDate(),
                    )
                }
                .sortedByDescending { it.first }
                .map { it.second }
            RepoResult.Success(list)
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Could not load lab notices."))
        }
    }

    /* ===================================================================== */
    /* Staff & Admin Operations                                              */
    /* ===================================================================== */

    suspend fun registerStudentFromDesk(
        name: String,
        email: String,
        phone: String,
    ): RepoResult<StudentRecord> {
        val cleanName = name.trim()
        val cleanEmail = email.trim().lowercase(Locale.US)
        val cleanPhone = phone.trim()

        if (cleanName.length !in 2..120) {
            return RepoResult.Failure("Student name must be 2 to 120 characters.")
        }
        if (!emailRegex.matches(cleanEmail)) {
            return RepoResult.Failure("Please enter a valid email address.")
        }
        val phoneKey = normalizePhoneKey(cleanPhone)
        if (phoneKey.length !in 7..15 || cleanPhone.length !in 7..30) {
            return RepoResult.Failure("Please enter a valid phone number (7–15 digits).")
        }

        val sec = FirebaseClient.createSecondarySession(appContext)
        return try {
            val cred = sec.auth.createUserWithEmailAndPassword(cleanEmail, generateStrongTempPassword()).await()
            val newUser = cred.user ?: return RepoResult.Failure("Failed to create Auth user.")

            val batchRes = createUserProfileBatch(
                firestore = sec.db,
                uid = newUser.uid,
                name = cleanName,
                email = cleanEmail,
                phone = cleanPhone,
            )
            if (batchRes is RepoResult.Failure) {
                runCatching { newUser.delete().await() }
                return batchRes
            }
            runCatching { auth.sendPasswordResetEmail(cleanEmail).await() }
            batchRes
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Failed to register student."))
        } finally {
            sec.cleanup()
        }
    }

    suspend fun setStudentBlocked(studentId: String, blocked: Boolean): RepoResult<Unit> {
        val cleanId = studentId.trim()
        if (cleanId.isBlank()) return RepoResult.Failure("Invalid student ID.")
        return try {
            db.collection("users").document(cleanId).update(
                mapOf(
                    "status" to if (blocked) "blocked" else "active",
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
            RepoResult.Success(Unit)
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Failed to update student status."))
        }
    }

    suspend fun saveSectionStatus(section: LabSection, newStatus: String): RepoResult<Unit> {
        if (newStatus !in listOf("Open", "Maintenance", "Closed")) {
            return RepoResult.Failure("Invalid bay status.")
        }
        return try {
            val payload = mutableMapOf<String, Any>(
                "id" to section.id,
                "shortName" to section.shortName,
                "name" to section.name,
                "description" to section.description,
                "totalSeats" to section.totalSeats,
                "seatPrefix" to section.seatPrefix,
                "status" to newStatus,
                "supervisor" to section.supervisor,
                "equipment" to section.equipment,
            )
            section.maintenanceNote?.let { payload["maintenanceNote"] = it }
            db.collection("sections").document(section.id)
                .set(payload, SetOptions.merge())
                .await()
            RepoResult.Success(Unit)
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Failed to update lab bay."))
        }
    }

    suspend fun addNotice(title: String, message: String, type: String): RepoResult<Unit> {
        val cleanTitle = title.trim()
        val cleanMsg = message.trim()
        if (cleanTitle.length !in 2..160) {
            return RepoResult.Failure("Notice title must be 2 to 160 characters.")
        }
        if (cleanMsg.length !in 2..1000) {
            return RepoResult.Failure("Notice message must be 2 to 1000 characters.")
        }
        val validType = if (type in listOf("maintenance", "policy", "general")) type else "general"
        return try {
            db.collection("notices").add(
                mapOf(
                    "title" to cleanTitle,
                    "message" to cleanMsg,
                    "type" to validType,
                    "active" to true,
                    "createdAt" to IstTime.todayDisplayDate(),
                    "createdAtServer" to FieldValue.serverTimestamp(),
                )
            ).await()
            RepoResult.Success(Unit)
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Failed to publish notice."))
        }
    }

    suspend fun toggleNotice(noticeId: String, active: Boolean): RepoResult<Unit> {
        return try {
            db.collection("notices").document(noticeId).update("active", active).await()
            RepoResult.Success(Unit)
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Failed to update notice."))
        }
    }

    suspend fun deleteNotice(noticeId: String): RepoResult<Unit> {
        return try {
            db.collection("notices").document(noticeId).delete().await()
            RepoResult.Success(Unit)
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Failed to delete notice."))
        }
    }

    /* ===================================================================== */
    /* Admin-Only Operations (Geofence, Auto Check-Out, Staff, Sheets)       */
    /* ===================================================================== */

    suspend fun saveLabLocationConfig(
        latitude: Double,
        longitude: Double,
        radiusMeters: Int,
    ): RepoResult<Unit> {
        if (latitude !in -90.0..90.0) return RepoResult.Failure("Latitude must be between -90 and 90.")
        if (longitude !in -180.0..180.0) return RepoResult.Failure("Longitude must be between -180 and 180.")
        if (radiusMeters !in 1..5000) return RepoResult.Failure("Allowed radius must be 1 to 5000 meters.")

        val caller = auth.currentUser
        val updatedBy = caller?.email ?: caller?.uid ?: "admin"

        return try {
            val payload = mapOf(
                "latitude" to latitude,
                "longitude" to longitude,
                "geofenceRadiusMeters" to radiusMeters,
                "locationConfigured" to true,
                "updatedBy" to updatedBy,
                "updatedAt" to FieldValue.serverTimestamp(),
            )
            db.collection("settings").document("labConfig").set(payload, SetOptions.merge()).await()
            db.collection("settings").document("lab").set(payload, SetOptions.merge()).await()
            RepoResult.Success(Unit)
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Only admins can save geofence coordinates."))
        }
    }

    suspend fun saveAutoCheckOutAndReminderConfig(
        enabled: Boolean,
        timeIst: String,
        reminderMinutes: Int,
    ): RepoResult<Unit> {
        val cleanTime = timeIst.trim()
        if (!hm24Regex.matches(cleanTime)) {
            return RepoResult.Failure("Auto check-out time must be in 24-hour HH:mm format (e.g., 20:00).")
        }
        if (reminderMinutes !in 5..720) {
            return RepoResult.Failure("Check-out reminder delay must be between 5 and 720 minutes.")
        }

        val caller = auth.currentUser
        val updatedBy = caller?.email ?: caller?.uid ?: "admin"

        return try {
            val payload = mapOf(
                "autoCheckOutEnabled" to enabled,
                "autoCheckOutTimeIst" to cleanTime,
                "checkOutReminderMinutes" to reminderMinutes,
                "updatedBy" to updatedBy,
                "updatedAt" to FieldValue.serverTimestamp(),
            )
            db.collection("settings").document("labConfig").set(payload, SetOptions.merge()).await()
            RepoResult.Success(Unit)
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Only admins can update auto check-out settings."))
        }
    }

    suspend fun fetchAllStaffMembers(): RepoResult<List<StaffProfile>> {
        return try {
            val snap = db.collection("staff").limit(200).get().await()
            val list = snap.documents.map { d ->
                StaffProfile(
                    uid = d.id,
                    role = if (d.getString("role") == "incharge") "incharge" else "admin",
                    name = (d.getString("name") ?: "Staff").trim(),
                    email = (d.getString("email") ?: "").trim().lowercase(Locale.US),
                )
            }.sortedWith(compareBy({ if (it.isAdmin) 0 else 1 }, { it.name.lowercase(Locale.US) }))
            RepoResult.Success(list)
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Could not load staff members."))
        }
    }

    /**
     * Adds an In-Charge or Admin by email.
     * - If a matching user exists in /users, assigns /staff/{uid} directly.
     * - Otherwise creates a new Firebase Auth account on an isolated secondary FirebaseApp
     *   (keeping Admin signed in), writes /staff/{newUid}, and sends a password reset link.
     */
    suspend fun addStaffMember(
        name: String,
        email: String,
        role: String, // "incharge" | "admin"
    ): RepoResult<StaffProfile> {
        val cleanName = name.trim()
        val cleanEmail = email.trim().lowercase(Locale.US)
        val cleanRole = if (role == "admin") "admin" else "incharge"

        if (cleanName.length !in 2..120) {
            return RepoResult.Failure("Staff name must be 2 to 120 characters.")
        }
        if (!emailRegex.matches(cleanEmail)) {
            return RepoResult.Failure("Please enter a valid email address.")
        }
        if (FirebaseClient.isSuperAdminEmail(cleanEmail) && cleanRole != "admin") {
            return RepoResult.Failure("The super admin account cannot be downgraded.")
        }

        return try {
            // Check if already in staff
            val existingStaff = db.collection("staff").whereEqualTo("email", cleanEmail).limit(1).get().await()
            if (!existingStaff.isEmpty) {
                val doc = existingStaff.documents.first()
                db.collection("staff").document(doc.id).set(
                    mapOf("role" to cleanRole, "name" to cleanName, "email" to cleanEmail)
                ).await()
                return RepoResult.Success(StaffProfile(doc.id, cleanRole, cleanName, cleanEmail))
            }

            // Check if user exists in /users
            val existingUser = db.collection("users").whereEqualTo("email", cleanEmail).limit(1).get().await()
            if (!existingUser.isEmpty) {
                val userDoc = existingUser.documents.first()
                db.collection("staff").document(userDoc.id).set(
                    mapOf("role" to cleanRole, "name" to cleanName, "email" to cleanEmail)
                ).await()
                return RepoResult.Success(StaffProfile(userDoc.id, cleanRole, cleanName, cleanEmail))
            }

            // Create new Auth account via secondary FirebaseApp
            val sec = FirebaseClient.createSecondarySession(appContext)
            try {
                val cred = sec.auth.createUserWithEmailAndPassword(cleanEmail, generateStrongTempPassword()).await()
                val uid = cred.user?.uid ?: return RepoResult.Failure("Failed to create staff Auth account.")
                db.collection("staff").document(uid).set(
                    mapOf("role" to cleanRole, "name" to cleanName, "email" to cleanEmail)
                ).await()
                runCatching { auth.sendPasswordResetEmail(cleanEmail).await() }
                RepoResult.Success(StaffProfile(uid, cleanRole, cleanName, cleanEmail))
            } finally {
                sec.cleanup()
            }
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Failed to add staff member."))
        }
    }

    suspend fun removeStaffMember(target: StaffProfile): RepoResult<Unit> {
        val currentUid = auth.currentUser?.uid
        if (target.uid == currentUid) {
            return RepoResult.Failure("You cannot remove your own active staff access.")
        }
        if (FirebaseClient.isSuperAdminEmail(target.email)) {
            return RepoResult.Failure("The super admin account cannot be removed.")
        }
        return try {
            db.collection("staff").document(target.uid).delete().await()
            RepoResult.Success(Unit)
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Failed to remove staff member."))
        }
    }

    suspend fun fetchGoogleSheetsConfig(): RepoResult<GoogleSheetsConfig?> {
        return try {
            val snap = db.collection("settings").document("googleSheets").get().await()
            if (!snap.exists()) return RepoResult.Success(null)
            val id = snap.getString("spreadsheetId")?.trim().orEmpty()
            if (id.isBlank()) return RepoResult.Success(null)
            RepoResult.Success(
                GoogleSheetsConfig(
                    spreadsheetId = id,
                    spreadsheetTitle = snap.getString("spreadsheetTitle")?.takeIf { it.isNotBlank() }
                        ?: "InnoLab Google Spreadsheet",
                    spreadsheetUrl = snap.getString("spreadsheetUrl")?.takeIf { it.isNotBlank() }
                        ?: "https://docs.google.com/spreadsheets/d/$id/edit",
                    permanentSheetName = snap.getString("permanentSheetName")?.takeIf { it.isNotBlank() }
                        ?: "Permanent Students",
                    dailySheetName = snap.getString("dailySheetName")?.takeIf { it.isNotBlank() }
                        ?: "Daily Attendance",
                    lastPermanentSyncAt = snap.getString("lastPermanentSyncAt"),
                    lastDailySyncAt = snap.getString("lastDailySyncAt"),
                    lastSyncedBy = snap.getString("lastSyncedBy"),
                )
            )
        } catch (err: Exception) {
            RepoResult.Failure(FirebaseClient.formatError(err, "Could not load Google Sheets config."))
        }
    }

    /* ===================================================================== */
    /* Document Mappers & Helpers                                            */
    /* ===================================================================== */

    private fun mapStudentDoc(id: String, data: Map<String, Any>): StudentRecord {
        val createdIso = IstTime.timestampToIso(data["createdAt"], java.time.Instant.now().toString())
        return StudentRecord(
            id = id,
            name = (data["name"] as? String).orEmpty(),
            email = (data["email"] as? String).orEmpty(),
            phone = (data["phone"] as? String).orEmpty(),
            status = (data["status"] as? String)?.takeIf { it in listOf("active", "blocked") } ?: "active",
            createdAtIso = createdIso,
            registeredAtIst = IstTime.formatDateTime12h(createdIso),
        )
    }

    private fun mapAttendanceDoc(id: String, data: Map<String, Any>): AttendanceLog {
        val checkInIso = IstTime.timestampToIso(data["checkIn"], java.time.Instant.now().toString())
        val checkOutIso = data["checkOut"]?.let { IstTime.timestampToIso(it, "") }?.takeIf { it.isNotBlank() }
        val logDate = (data["logDate"] as? String)?.takeIf { it.length == 10 } ?: IstTime.todayIsoDate()
        @Suppress("UNCHECKED_CAST")
        val geo = data["geo"] as? Map<String, Any>
        val purpose = (data["purpose"] as? String).orEmpty()

        return AttendanceLog(
            id = id,
            refCode = IstTime.makeRefCode(id),
            studentId = (data["studentId"] as? String).orEmpty(),
            studentName = (data["studentName"] as? String)?.takeIf { it.isNotBlank() } ?: "Student",
            studentEmail = (data["studentEmail"] as? String).orEmpty(),
            studentPhone = "",
            logDate = logDate,
            displayDate = IstTime.formatDisplayDate(logDate),
            checkInIso = checkInIso,
            checkOutIso = checkOutIso,
            checkInIst = IstTime.formatTime12h(checkInIso),
            checkOutIst = IstTime.formatTime12h(checkOutIso).takeIf { it.isNotBlank() },
            purpose = purpose,
            sectionId = data["sectionId"] as? String,
            sectionName = (data["sectionName"] as? String)?.takeIf { it.isNotBlank() } ?: inferBayName(purpose),
            durationLabel = IstTime.formatDurationLabel(checkInIso, checkOutIso),
            checkInMethod = data["checkInMethod"] as? String,
            checkOutMethod = data["checkOutMethod"] as? String,
            geoDistanceMeters = (geo?.get("distanceMeters") as? Number)?.toInt(),
            geoAccuracyMeters = (geo?.get("accuracy") as? Number)?.toInt(),
            geoVerifiedAt = geo?.get("verifiedAt") as? String,
        )
    }

    private fun inferBayName(purpose: String): String {
        val lower = purpose.lowercase(Locale.US)
        return when {
            lower.contains("drone") || lower.contains("uav") -> "Drone Flight Cage"
            lower.contains("ai") || lower.contains("gpu") || lower.contains("vision") -> "AI Compute Lab"
            lower.contains("robot") || lower.contains("solder") || lower.contains("pcb") -> "Robotics Bay"
            else -> "General Lab"
        }
    }

    private fun defaultSectionRank(id: String): Int = when (id) {
        "robotics" -> 0
        "drone" -> 1
        "ai" -> 2
        else -> 99
    }

    private fun generateStrongTempPassword(): String {
        val chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$"
        val rng = SecureRandom()
        return buildString {
            repeat(18) { append(chars[rng.nextInt(chars.length)]) }
            append("Aa1!")
        }
    }
}
