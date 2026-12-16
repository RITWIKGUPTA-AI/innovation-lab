package com.innolab.attendance

import android.Manifest
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.auth.GoogleAuthProvider
import com.innolab.attendance.ui.navigation.InnoLabNavHost
import com.innolab.attendance.ui.theme.InnoLabTheme
import com.innolab.attendance.ui.viewmodel.MainViewModel
import com.innolab.attendance.util.GeofenceHelper
import com.innolab.attendance.util.ReminderScheduler
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        setContent {
            InnoLabTheme {
                val vm: MainViewModel = viewModel()
                val uiState by vm.uiState.collectAsStateWithLifecycle()
                val scope = rememberCoroutineScope()
                val credentialManager = remember { CredentialManager.create(this@MainActivity) }

                var pendingLocationCallback by remember { mutableStateOf<(() -> Unit)?>(null) }
                var pendingNotificationCallback by remember { mutableStateOf<(() -> Unit)?>(null) }
                var askedNotificationOnce by remember { mutableStateOf(false) }

                val notificationPermissionLauncher = rememberLauncherForActivityResult(
                    contract = ActivityResultContracts.RequestPermission(),
                ) { _ ->
                    val next = pendingNotificationCallback
                    pendingNotificationCallback = null
                    next?.invoke()
                }

                fun requestNotificationThenRun(after: (() -> Unit)?) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                        !ReminderScheduler.hasNotificationPermission(this@MainActivity) &&
                        (!askedNotificationOnce || after == null)
                    ) {
                        askedNotificationOnce = true
                        pendingNotificationCallback = after
                        notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                    } else {
                        after?.invoke()
                    }
                }

                val locationPermissionLauncher = rememberLauncherForActivityResult(
                    contract = ActivityResultContracts.RequestMultiplePermissions(),
                ) { grants ->
                    val granted = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
                        grants[Manifest.permission.ACCESS_COARSE_LOCATION] == true
                    val next = pendingLocationCallback
                    pendingLocationCallback = null
                    if (granted) {
                        next?.invoke()
                    } else {
                        vm.setBannerError(
                            "Location permission is required for GPS geofence verification. Please allow Precise Location."
                        )
                    }
                }

                fun launchGoogleSignIn() {
                    scope.launch {
                        try {
                            val googleIdOption = GetGoogleIdOption.Builder()
                                .setFilterByAuthorizedAccounts(false)
                                .setServerClientId(getString(R.string.firebase_web_client_id))
                                .setAutoSelectEnabled(false)
                                .build()

                            val request = GetCredentialRequest.Builder()
                                .addCredentialOption(googleIdOption)
                                .build()

                            val result = credentialManager.getCredential(
                                request = request,
                                context = this@MainActivity,
                            )

                            val credential = result.credential
                            if (credential is CustomCredential &&
                                credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
                            ) {
                                val googleIdCred = GoogleIdTokenCredential.createFrom(credential.data)
                                val firebaseCred = GoogleAuthProvider.getCredential(googleIdCred.idToken, null)
                                vm.signInWithGoogleCredential(firebaseCred)
                            } else {
                                vm.setAuthError("Unexpected credential returned from Google Sign-In.")
                            }
                        } catch (_: GetCredentialCancellationException) {
                            // User cancelled account chooser; no error banner needed.
                        } catch (_: NoCredentialException) {
                            vm.setAuthError(
                                "No eligible Google account found, or Google Sign-In SHA-1 is not registered in Firebase Console yet."
                            )
                        } catch (e: GetCredentialException) {
                            vm.setAuthError("Google Sign-In failed: ${e.localizedMessage ?: e.type}")
                        } catch (e: Exception) {
                            vm.setAuthError("Google Sign-In error: ${e.localizedMessage ?: "try again"}")
                        }
                    }
                }

                InnoLabNavHost(
                    uiState = uiState,
                    viewModel = vm,
                    onGoogleSignInClick = { launchGoogleSignIn() },
                    onRequestLocationAndNotifications = { onReady ->
                        if (GeofenceHelper.hasLocationPermission(this@MainActivity)) {
                            requestNotificationThenRun(onReady)
                        } else {
                            pendingLocationCallback = { requestNotificationThenRun(onReady) }
                            locationPermissionLauncher.launch(
                                arrayOf(
                                    Manifest.permission.ACCESS_FINE_LOCATION,
                                    Manifest.permission.ACCESS_COARSE_LOCATION,
                                )
                            )
                        }
                    },
                    onRequestLocationOnly = { onReady ->
                        if (GeofenceHelper.hasLocationPermission(this@MainActivity)) {
                            onReady()
                        } else {
                            pendingLocationCallback = onReady
                            locationPermissionLauncher.launch(
                                arrayOf(
                                    Manifest.permission.ACCESS_FINE_LOCATION,
                                    Manifest.permission.ACCESS_COARSE_LOCATION,
                                )
                            )
                        }
                    },
                    onRequestNotificationPermission = {
                        requestNotificationThenRun(null)
                    },
                )
            }
        }
    }
}
