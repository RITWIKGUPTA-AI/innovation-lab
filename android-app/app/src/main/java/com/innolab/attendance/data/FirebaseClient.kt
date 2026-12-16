package com.innolab.attendance.data

import android.content.Context
import android.util.Log
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseException
import com.google.firebase.FirebaseNetworkException
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseAuthException
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.Source
import com.google.firebase.firestore.firestoreSettings
import com.google.firebase.firestore.persistentCacheSettings
import kotlinx.coroutines.tasks.await
import java.util.Locale

object FirebaseClient {
    const val FIRESTORE_DATABASE_ID = "ai-studio-innovationlab-6a4c080c-da68-475d-a2ec-955ddd7b5265"
    const val BOOTSTRAPPED_ADMIN_EMAIL = "ritwikgupta.302007@gmail.com"
    private const val TAG = "InnoLabFirebase"

    @Volatile
    private var primaryApp: FirebaseApp? = null

    @Volatile
    private var primaryDb: FirebaseFirestore? = null

    @Volatile
    private var primaryAuth: FirebaseAuth? = null

    @Synchronized
    fun ensureInitialized(context: Context) {
        if (primaryApp == null) {
            val app = FirebaseApp.getApps(context.applicationContext).firstOrNull {
                it.name == FirebaseApp.DEFAULT_APP_NAME
            } ?: FirebaseApp.initializeApp(context.applicationContext)
                ?: throw IllegalStateException(
                    "FirebaseApp failed to initialize. Ensure app/google-services.json is present from your Firebase Console."
                )
            primaryApp = app
        }
        if (primaryAuth == null) {
            primaryAuth = FirebaseAuth.getInstance(primaryApp!!)
        }
        if (primaryDb == null) {
            val db = FirebaseFirestore.getInstance(primaryApp!!, FIRESTORE_DATABASE_ID)
            db.firestoreSettings = firestoreSettings {
                setLocalCacheSettings(persistentCacheSettings { })
            }
            primaryDb = db
        }
    }

    fun auth(context: Context): FirebaseAuth {
        ensureInitialized(context)
        return primaryAuth!!
    }

    fun db(context: Context): FirebaseFirestore {
        ensureInitialized(context)
        return primaryDb!!
    }

    suspend fun testConnection(context: Context): Boolean {
        return try {
            db(context).collection("test").document("connection").get(Source.SERVER).await()
            true
        } catch (err: Exception) {
            Log.w(TAG, "test/connection check: ${err.message}")
            false
        }
    }

    /**
     * Creates an isolated secondary FirebaseApp + Auth + Firestore instance so admins/staff
     * can register new in-charge or student accounts without disturbing their active session.
     */
    fun createSecondarySession(context: Context): SecondarySession {
        ensureInitialized(context)
        val baseApp = primaryApp!!
        val uniqueName = "secondary-${System.currentTimeMillis()}-${(100..999).random()}"
        val secApp = FirebaseApp.initializeApp(context.applicationContext, baseApp.options, uniqueName)
        val secAuth = FirebaseAuth.getInstance(secApp)
        val secDb = FirebaseFirestore.getInstance(secApp, FIRESTORE_DATABASE_ID)
        return SecondarySession(secApp, secAuth, secDb)
    }

    class SecondarySession(
        private val app: FirebaseApp,
        val auth: FirebaseAuth,
        val db: FirebaseFirestore,
    ) {
        fun cleanup() {
            runCatching { auth.signOut() }
            runCatching { app.delete() }
        }
    }

    fun isSuperAdminEmail(email: String?): Boolean {
        return email?.trim()?.lowercase(Locale.US) == BOOTSTRAPPED_ADMIN_EMAIL
    }

    fun isPermissionDenied(err: Throwable?): Boolean {
        if (err is FirebaseFirestoreException) {
            return err.code == FirebaseFirestoreException.Code.PERMISSION_DENIED
        }
        val msg = err?.message?.lowercase(Locale.US) ?: ""
        return msg.contains("permission_denied") || msg.contains("missing or insufficient permissions")
    }

    fun formatError(err: Throwable?, fallback: String = "Database request failed."): String {
        if (err == null) return fallback
        if (err is FirebaseAuthException) {
            val code = err.errorCode.lowercase(Locale.US)
            val msg = err.localizedMessage ?: err.message ?: ""
            return when {
                code.contains("invalid_credential") ||
                    code.contains("wrong_password") ||
                    code.contains("user_not_found") ||
                    code.contains("invalid_login_credentials") ->
                    "Invalid email or password. Please check your credentials and try again. [$code]"
                code.contains("email_already_in_use") ->
                    "An account with this email address is already registered. [$code]"
                code.contains("weak_password") ->
                    "Password is too weak. Choose at least 6 characters. [$code]"
                code.contains("invalid_email") ->
                    "Please enter a valid email address. [$code]"
                code.contains("operation_not_allowed") ->
                    "This sign-in provider is disabled in Firebase Console. [$code]"
                code.contains("too_many_requests") ->
                    "Too many attempts. Please wait a moment and try again. [$code]"
                code.contains("user_disabled") ->
                    "This account has been disabled. Contact lab staff. [$code]"
                else -> if (msg.isNotBlank()) "$msg [$code]" else fallback
            }
        }
        if (err is FirebaseNetworkException) {
            return "Unable to reach Firebase. Check your internet connection and try again."
        }
        if (err is FirebaseFirestoreException) {
            return when (err.code) {
                FirebaseFirestoreException.Code.PERMISSION_DENIED ->
                    "Permission denied by Firestore security rules. Check your account permissions or contact lab staff."
                FirebaseFirestoreException.Code.UNAVAILABLE ->
                    "Unable to reach Firestore right now. Check your internet connection."
                FirebaseFirestoreException.Code.FAILED_PRECONDITION ->
                    "A required Firestore index is missing or still building."
                FirebaseFirestoreException.Code.UNAUTHENTICATED ->
                    "Your session has expired. Please sign in again."
                FirebaseFirestoreException.Code.NOT_FOUND ->
                    "The requested record could not be found."
                else -> err.localizedMessage ?: fallback
            }
        }
        if (err is FirebaseException) {
            return err.localizedMessage ?: fallback
        }
        return err.localizedMessage?.takeIf { it.isNotBlank() } ?: fallback
    }
}
