package com.innolab.attendance.ui.screens.auth

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AdminPanelSettings
import androidx.compose.material.icons.outlined.Science
import androidx.compose.material.icons.outlined.School
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.innolab.attendance.model.PortalMode
import com.innolab.attendance.ui.components.AlertBanner
import com.innolab.attendance.ui.components.BannerTone
import com.innolab.attendance.ui.components.InnoCard
import com.innolab.attendance.ui.components.OfflineBanner
import com.innolab.attendance.ui.theme.CanvasBg
import com.innolab.attendance.ui.theme.NavyPrimary
import com.innolab.attendance.ui.theme.SlateBorder
import com.innolab.attendance.ui.theme.SlateMuted
import com.innolab.attendance.ui.theme.TealAccent
import com.innolab.attendance.ui.viewmodel.MainUiState

@Composable
fun AuthFlowScreen(
    uiState: MainUiState,
    onSwitchMode: (PortalMode) -> Unit,
    onLoginStudent: (String, String) -> Unit,
    onRegisterStudent: (String, String, String, String) -> Unit,
    onLoginStaff: (String, String) -> Unit,
    onGoogleSignInClick: () -> Unit,
    onCompleteGoogleProfile: (String, String) -> Unit,
    onCancelGoogleCompletion: () -> Unit,
    onForgotPassword: (String) -> Unit,
    onClearMessages: () -> Unit,
) {
    val draft = uiState.pendingGoogleDraft

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CanvasBg)
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Spacer(modifier = Modifier.height(12.dp))

        // Brand Header
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Surface(
                color = NavyPrimary,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.size(46.dp),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = Icons.Outlined.Science,
                        contentDescription = null,
                        tint = TealAccent,
                        modifier = Modifier.size(26.dp),
                    )
                }
            }
            Column {
                Text(
                    text = "InnoLab",
                    style = MaterialTheme.typography.headlineSmall,
                )
                Text(
                    text = "Engineering Innovation Center · Attendance",
                    style = MaterialTheme.typography.bodySmall,
                )
            }
        }

        OfflineBanner(isOnline = uiState.isOnline)

        if (!uiState.authError.isNullOrBlank()) {
            AlertBanner(message = uiState.authError, tone = BannerTone.ERROR)
        }
        if (!uiState.authSuccess.isNullOrBlank()) {
            AlertBanner(message = uiState.authSuccess, tone = BannerTone.SUCCESS)
        }

        if (draft != null) {
            GoogleProfileCompletionCard(
                initialName = draft.name,
                email = draft.email,
                busy = uiState.busy,
                busyLabel = uiState.busyLabel,
                isOnline = uiState.isOnline,
                onSubmit = onCompleteGoogleProfile,
                onCancel = onCancelGoogleCompletion,
            )
            return@Column
        }

        // Role Portal Switcher
        SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
            SegmentedButton(
                selected = uiState.portalMode == PortalMode.STUDENT,
                onClick = { onSwitchMode(PortalMode.STUDENT) },
                shape = SegmentedButtonDefaults.itemShape(index = 0, count = 2),
                icon = {
                    Icon(
                        imageVector = Icons.Outlined.School,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp),
                    )
                },
            ) {
                Text("Student Portal")
            }
            SegmentedButton(
                selected = uiState.portalMode == PortalMode.STAFF_ADMIN,
                onClick = { onSwitchMode(PortalMode.STAFF_ADMIN) },
                shape = SegmentedButtonDefaults.itemShape(index = 1, count = 2),
                icon = {
                    Icon(
                        imageVector = Icons.Outlined.AdminPanelSettings,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp),
                    )
                },
            ) {
                Text("Staff & Admin")
            }
        }

        if (uiState.portalMode == PortalMode.STUDENT) {
            StudentAuthCard(
                busy = uiState.busy,
                busyLabel = uiState.busyLabel,
                isOnline = uiState.isOnline,
                onLogin = onLoginStudent,
                onRegister = onRegisterStudent,
                onGoogleSignIn = onGoogleSignInClick,
                onForgotPassword = onForgotPassword,
                onClearMessages = onClearMessages,
            )
        } else {
            StaffAuthCard(
                busy = uiState.busy,
                busyLabel = uiState.busyLabel,
                isOnline = uiState.isOnline,
                onLogin = onLoginStaff,
                onGoogleSignIn = onGoogleSignInClick,
                onForgotPassword = onForgotPassword,
            )
        }

        Spacer(modifier = Modifier.height(16.dp))
    }
}

@Composable
private fun StudentAuthCard(
    busy: Boolean,
    busyLabel: String?,
    isOnline: Boolean,
    onLogin: (String, String) -> Unit,
    onRegister: (String, String, String, String) -> Unit,
    onGoogleSignIn: () -> Unit,
    onForgotPassword: (String) -> Unit,
    onClearMessages: () -> Unit,
) {
    var isRegisterTab by rememberSaveable { mutableStateOf(false) }
    var name by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var phone by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var showPassword by rememberSaveable { mutableStateOf(false) }
    var showResetDialog by rememberSaveable { mutableStateOf(false) }

    InnoCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            val loginSelected = !isRegisterTab
            OutlinedButton(
                onClick = {
                    isRegisterTab = false
                    onClearMessages()
                },
                modifier = Modifier.weight(1f),
                colors = ButtonDefaults.outlinedButtonColors(
                    containerColor = if (loginSelected) NavyPrimary else Color.Transparent,
                    contentColor = if (loginSelected) Color.White else NavyPrimary,
                ),
                border = BorderStroke(1.dp, if (loginSelected) NavyPrimary else SlateBorder),
            ) {
                Text("Sign In", fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            }
            OutlinedButton(
                onClick = {
                    isRegisterTab = true
                    onClearMessages()
                },
                modifier = Modifier.weight(1f),
                colors = ButtonDefaults.outlinedButtonColors(
                    containerColor = if (isRegisterTab) NavyPrimary else Color.Transparent,
                    contentColor = if (isRegisterTab) Color.White else NavyPrimary,
                ),
                border = BorderStroke(1.dp, if (isRegisterTab) NavyPrimary else SlateBorder),
            ) {
                Text("Register", fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        if (isRegisterTab) {
            OutlinedTextField(
                value = name,
                onValueChange = { name = it },
                label = { Text("Full Name") },
                singleLine = true,
                enabled = !busy,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(modifier = Modifier.height(10.dp))
        }

        OutlinedTextField(
            value = email,
            onValueChange = { email = it },
            label = { Text("Email Address") },
            singleLine = true,
            enabled = !busy,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
            modifier = Modifier.fillMaxWidth(),
        )

        if (isRegisterTab) {
            Spacer(modifier = Modifier.height(10.dp))
            OutlinedTextField(
                value = phone,
                onValueChange = { phone = it },
                label = { Text("Phone Number (7–15 digits)") },
                singleLine = true,
                enabled = !busy,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                modifier = Modifier.fillMaxWidth(),
            )
        }

        Spacer(modifier = Modifier.height(10.dp))
        OutlinedTextField(
            value = password,
            onValueChange = { password = it },
            label = { Text(if (isRegisterTab) "Create Password (min 6 chars)" else "Password") },
            singleLine = true,
            enabled = !busy,
            visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
            trailingIcon = {
                IconButton(onClick = { showPassword = !showPassword }) {
                    Icon(
                        imageVector = if (showPassword) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                        contentDescription = "Toggle password",
                    )
                }
            },
            modifier = Modifier.fillMaxWidth(),
        )

        if (!isRegisterTab) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.End,
            ) {
                TextButton(
                    onClick = { showResetDialog = true },
                    enabled = !busy && isOnline,
                ) {
                    Text("Forgot password?", fontSize = 12.sp)
                }
            }
        } else {
            Spacer(modifier = Modifier.height(16.dp))
        }

        Button(
            onClick = {
                if (isRegisterTab) {
                    onRegister(name, email, phone, password)
                } else {
                    onLogin(email, password)
                }
            },
            enabled = !busy && isOnline,
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp),
            shape = RoundedCornerShape(10.dp),
            colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
        ) {
            if (busy) {
                CircularProgressIndicator(
                    modifier = Modifier.size(18.dp),
                    color = Color.White,
                    strokeWidth = 2.dp,
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(busyLabel ?: "Please wait…")
            } else {
                Text(if (isRegisterTab) "Create Student Account" else "Sign In as Student")
            }
        }

        Spacer(modifier = Modifier.height(14.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            HorizontalDivider(modifier = Modifier.weight(1f), color = SlateBorder)
            Text(
                text = "  OR  ",
                style = MaterialTheme.typography.bodySmall,
            )
            HorizontalDivider(modifier = Modifier.weight(1f), color = SlateBorder)
        }
        Spacer(modifier = Modifier.height(14.dp))

        OutlinedButton(
            onClick = onGoogleSignIn,
            enabled = !busy && isOnline,
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp),
            shape = RoundedCornerShape(10.dp),
            border = BorderStroke(1.dp, SlateBorder),
        ) {
            Text(
                text = "Continue with Google",
                color = NavyPrimary,
                fontWeight = FontWeight.SemiBold,
            )
        }
    }

    if (showResetDialog) {
        PasswordResetDialog(
            initialEmail = email,
            onConfirm = { target ->
                showResetDialog = false
                onForgotPassword(target)
            },
            onDismiss = { showResetDialog = false },
        )
    }
}

@Composable
private fun StaffAuthCard(
    busy: Boolean,
    busyLabel: String?,
    isOnline: Boolean,
    onLogin: (String, String) -> Unit,
    onGoogleSignIn: () -> Unit,
    onForgotPassword: (String) -> Unit,
) {
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var showPassword by rememberSaveable { mutableStateOf(false) }
    var showResetDialog by rememberSaveable { mutableStateOf(false) }

    InnoCard {
        Text(
            text = "Staff & Admin Console Sign-In",
            style = MaterialTheme.typography.titleMedium,
        )
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = "Restricted to authorized Lab In-Charges and Admins.",
            style = MaterialTheme.typography.bodySmall,
        )
        Spacer(modifier = Modifier.height(14.dp))

        OutlinedTextField(
            value = email,
            onValueChange = { email = it },
            label = { Text("Staff / Admin Email") },
            singleLine = true,
            enabled = !busy,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(modifier = Modifier.height(10.dp))
        OutlinedTextField(
            value = password,
            onValueChange = { password = it },
            label = { Text("Password") },
            singleLine = true,
            enabled = !busy,
            visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
            trailingIcon = {
                IconButton(onClick = { showPassword = !showPassword }) {
                    Icon(
                        imageVector = if (showPassword) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                        contentDescription = "Toggle password",
                    )
                }
            },
            modifier = Modifier.fillMaxWidth(),
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.End,
        ) {
            TextButton(
                onClick = { showResetDialog = true },
                enabled = !busy && isOnline,
            ) {
                Text("Forgot password?", fontSize = 12.sp)
            }
        }

        Button(
            onClick = { onLogin(email, password) },
            enabled = !busy && isOnline,
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp),
            shape = RoundedCornerShape(10.dp),
            colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
        ) {
            if (busy) {
                CircularProgressIndicator(
                    modifier = Modifier.size(18.dp),
                    color = Color.White,
                    strokeWidth = 2.dp,
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(busyLabel ?: "Verifying…")
            } else {
                Text("Sign In to Staff / Admin")
            }
        }

        Spacer(modifier = Modifier.height(14.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            HorizontalDivider(modifier = Modifier.weight(1f), color = SlateBorder)
            Text("  OR  ", style = MaterialTheme.typography.bodySmall)
            HorizontalDivider(modifier = Modifier.weight(1f), color = SlateBorder)
        }
        Spacer(modifier = Modifier.height(14.dp))

        OutlinedButton(
            onClick = onGoogleSignIn,
            enabled = !busy && isOnline,
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp),
            shape = RoundedCornerShape(10.dp),
            border = BorderStroke(1.dp, SlateBorder),
        ) {
            Text(
                text = "Sign In with Google",
                color = NavyPrimary,
                fontWeight = FontWeight.SemiBold,
            )
        }
    }

    if (showResetDialog) {
        PasswordResetDialog(
            initialEmail = email,
            onConfirm = { target ->
                showResetDialog = false
                onForgotPassword(target)
            },
            onDismiss = { showResetDialog = false },
        )
    }
}

@Composable
private fun GoogleProfileCompletionCard(
    initialName: String,
    email: String,
    busy: Boolean,
    busyLabel: String?,
    isOnline: Boolean,
    onSubmit: (String, String) -> Unit,
    onCancel: () -> Unit,
) {
    var name by rememberSaveable { mutableStateOf(initialName) }
    var phone by rememberSaveable { mutableStateOf("") }

    InnoCard {
        Text(
            text = "Complete Your Student Profile",
            style = MaterialTheme.typography.titleLarge,
        )
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = "Signed in as $email. Enter your phone number once to finish registration.",
            style = MaterialTheme.typography.bodySmall,
        )
        Spacer(modifier = Modifier.height(14.dp))

        OutlinedTextField(
            value = name,
            onValueChange = { name = it },
            label = { Text("Full Name") },
            singleLine = true,
            enabled = !busy,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(modifier = Modifier.height(10.dp))
        OutlinedTextField(
            value = phone,
            onValueChange = { phone = it },
            label = { Text("Phone Number (7–15 digits)") },
            singleLine = true,
            enabled = !busy,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(modifier = Modifier.height(16.dp))

        Button(
            onClick = { onSubmit(name, phone) },
            enabled = !busy && isOnline,
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp),
            shape = RoundedCornerShape(10.dp),
            colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
        ) {
            if (busy) {
                CircularProgressIndicator(
                    modifier = Modifier.size(18.dp),
                    color = Color.White,
                    strokeWidth = 2.dp,
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(busyLabel ?: "Saving…")
            } else {
                Text("Save & Enter Student Portal")
            }
        }
        Spacer(modifier = Modifier.height(8.dp))
        TextButton(
            onClick = onCancel,
            enabled = !busy,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text("Cancel & Use Different Account", color = SlateMuted)
        }
    }
}

@Composable
private fun PasswordResetDialog(
    initialEmail: String,
    onConfirm: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    var targetEmail by rememberSaveable { mutableStateOf(initialEmail) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Reset Password", style = MaterialTheme.typography.titleLarge) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Enter your registered email address to receive a password reset link.",
                    style = MaterialTheme.typography.bodySmall,
                )
                OutlinedTextField(
                    value = targetEmail,
                    onValueChange = { targetEmail = it },
                    label = { Text("Email Address") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        },
        confirmButton = {
            Button(
                onClick = { onConfirm(targetEmail) },
                colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
            ) {
                Text("Send Reset Link")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel")
            }
        },
    )
}
