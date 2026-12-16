package com.innolab.attendance.ui.navigation

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AdminPanelSettings
import androidx.compose.material.icons.outlined.AssignmentTurnedIn
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Dashboard
import androidx.compose.material.icons.outlined.Domain
import androidx.compose.material.icons.outlined.GpsFixed
import androidx.compose.material.icons.outlined.History
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.VerifiedUser
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.innolab.attendance.model.UserRole
import com.innolab.attendance.ui.screens.admin.AdminControlCenterScreen
import com.innolab.attendance.ui.screens.admin.AdminOverviewScreen
import com.innolab.attendance.ui.screens.auth.AuthFlowScreen
import com.innolab.attendance.ui.screens.incharge.InChargeDeskScreen
import com.innolab.attendance.ui.screens.incharge.InChargeStudentsBaysScreen
import com.innolab.attendance.ui.screens.incharge.InChargeVerifyCheckInScreen
import com.innolab.attendance.ui.screens.student.StudentCheckInScreen
import com.innolab.attendance.ui.screens.student.StudentDashboardScreen
import com.innolab.attendance.ui.screens.student.StudentHistoryScreen
import com.innolab.attendance.ui.screens.student.StudentProfileScreen
import com.innolab.attendance.ui.theme.CardBg
import com.innolab.attendance.ui.theme.EmeraldBg
import com.innolab.attendance.ui.theme.EmeraldBorder
import com.innolab.attendance.ui.theme.EmeraldText
import com.innolab.attendance.ui.theme.NavyPrimary
import com.innolab.attendance.ui.theme.RedBg
import com.innolab.attendance.ui.theme.RedBorder
import com.innolab.attendance.ui.theme.RedText
import com.innolab.attendance.ui.viewmodel.MainUiState
import com.innolab.attendance.ui.viewmodel.MainViewModel
import kotlinx.coroutines.delay

private enum class StudentTab(val label: String, val icon: ImageVector) {
    HOME("Home", Icons.Outlined.Home),
    CHECKIN("Check-In", Icons.Outlined.GpsFixed),
    HISTORY("History", Icons.Outlined.History),
    PROFILE("Profile", Icons.Outlined.Person),
}

private enum class InChargeTab(val label: String, val icon: ImageVector) {
    DESK("Desk", Icons.Outlined.AssignmentTurnedIn),
    VERIFY("Verify & In", Icons.Outlined.VerifiedUser),
    STUDENTS("Students", Icons.Outlined.Domain),
}

private enum class AdminTab(val label: String, val icon: ImageVector) {
    OVERVIEW("Overview", Icons.Outlined.Dashboard),
    DESK("Desk", Icons.Outlined.AssignmentTurnedIn),
    VERIFY("Verify", Icons.Outlined.VerifiedUser),
    STUDENTS("Students", Icons.Outlined.Domain),
    ADMIN("Admin", Icons.Outlined.AdminPanelSettings),
}

@Composable
fun InnoLabNavHost(
    uiState: MainUiState,
    viewModel: MainViewModel,
    onGoogleSignInClick: () -> Unit,
    onRequestLocationAndNotifications: (onReady: () -> Unit) -> Unit,
    onRequestLocationOnly: (onReady: () -> Unit) -> Unit,
    onRequestNotificationPermission: () -> Unit,
) {
    if (uiState.initializing) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                CircularProgressIndicator(color = NavyPrimary)
                Text("Loading InnoLab…", style = MaterialTheme.typography.bodyMedium)
            }
        }
        return
    }

    if (!uiState.isSignedIn || uiState.role == null) {
        AuthFlowScreen(
            uiState = uiState,
            onSwitchMode = viewModel::switchPortalMode,
            onLoginStudent = viewModel::loginStudent,
            onRegisterStudent = viewModel::registerStudent,
            onLoginStaff = viewModel::loginStaff,
            onGoogleSignInClick = onGoogleSignInClick,
            onCompleteGoogleProfile = viewModel::completeGooglePhone,
            onCancelGoogleCompletion = viewModel::cancelGooglePhoneCompletion,
            onForgotPassword = viewModel::sendPasswordReset,
            onClearMessages = viewModel::clearAuthMessages,
        )
        return
    }

    var studentTab by rememberSaveable { mutableStateOf(StudentTab.HOME) }
    var inChargeTab by rememberSaveable { mutableStateOf(InChargeTab.DESK) }
    var adminTab by rememberSaveable { mutableStateOf(AdminTab.OVERVIEW) }

    LaunchedEffect(uiState.bannerMessage, uiState.bannerIsError) {
        if (uiState.bannerMessage != null && !uiState.bannerIsError) {
            delay(4_500)
            viewModel.clearBanner()
        }
    }

    Scaffold(
        contentWindowInsets = WindowInsets.safeDrawing,
        bottomBar = {
            NavigationBar(containerColor = CardBg) {
                when (uiState.role) {
                    UserRole.STUDENT -> {
                        StudentTab.entries.forEach { tab ->
                            NavigationBarItem(
                                selected = studentTab == tab,
                                onClick = { studentTab = tab },
                                icon = { Icon(tab.icon, contentDescription = tab.label) },
                                label = { Text(tab.label, fontSize = 11.sp) },
                            )
                        }
                    }

                    UserRole.INCHARGE -> {
                        InChargeTab.entries.forEach { tab ->
                            NavigationBarItem(
                                selected = inChargeTab == tab,
                                onClick = { inChargeTab = tab },
                                icon = { Icon(tab.icon, contentDescription = tab.label) },
                                label = { Text(tab.label, fontSize = 11.sp) },
                            )
                        }
                    }

                    UserRole.ADMIN -> {
                        AdminTab.entries.forEach { tab ->
                            NavigationBarItem(
                                selected = adminTab == tab,
                                onClick = { adminTab = tab },
                                icon = { Icon(tab.icon, contentDescription = tab.label) },
                                label = { Text(tab.label, fontSize = 11.sp) },
                            )
                        }
                    }
                }
            }
        },
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
        ) {
            when (uiState.role) {
                UserRole.STUDENT -> {
                    when (studentTab) {
                        StudentTab.HOME -> StudentDashboardScreen(
                            uiState = uiState,
                            onRefresh = viewModel::refreshAllData,
                            onGoToCheckIn = { studentTab = StudentTab.CHECKIN },
                            onCheckOut = viewModel::checkOutCurrentStudent,
                            onEditPurpose = viewModel::updateMyVisitPurpose,
                        )

                        StudentTab.CHECKIN -> StudentCheckInScreen(
                            uiState = uiState,
                            onRequestLocationAndNotifications = onRequestLocationAndNotifications,
                            onVerifyAndCheckIn = viewModel::verifyGeofenceAndCheckIn,
                            onCheckOut = viewModel::checkOutCurrentStudent,
                        )

                        StudentTab.HISTORY -> StudentHistoryScreen(
                            uiState = uiState,
                            onEditPurpose = viewModel::updateMyVisitPurpose,
                        )

                        StudentTab.PROFILE -> StudentProfileScreen(
                            uiState = uiState,
                            onUpdateProfile = viewModel::updateStudentProfile,
                            onRequestNotificationPermission = onRequestNotificationPermission,
                            onSignOut = viewModel::signOut,
                        )
                    }
                }

                UserRole.INCHARGE -> {
                    when (inChargeTab) {
                        InChargeTab.DESK -> InChargeDeskScreen(
                            uiState = uiState,
                            showSignOut = true,
                            onRefresh = viewModel::refreshAllData,
                            onCheckOutLog = viewModel::staffCheckOutLog,
                            onSignOut = viewModel::signOut,
                        )

                        InChargeTab.VERIFY -> InChargeVerifyCheckInScreen(
                            uiState = uiState,
                            onManualCheckIn = viewModel::manualCheckInStudent,
                            onStaffCheckOut = viewModel::staffCheckOutLog,
                            onRegisterStudent = viewModel::registerStudentFromDesk,
                        )

                        InChargeTab.STUDENTS -> InChargeStudentsBaysScreen(
                            uiState = uiState,
                            onToggleBlockStudent = viewModel::toggleBlockStudent,
                            onUpdateSectionStatus = viewModel::updateSectionStatus,
                            onPublishNotice = viewModel::publishNotice,
                            onToggleNotice = viewModel::toggleNotice,
                            onDeleteNotice = viewModel::deleteNotice,
                        )
                    }
                }

                UserRole.ADMIN -> {
                    when (adminTab) {
                        AdminTab.OVERVIEW -> AdminOverviewScreen(
                            uiState = uiState,
                            onRefresh = viewModel::refreshAllData,
                            onSignOut = viewModel::signOut,
                        )

                        AdminTab.DESK -> InChargeDeskScreen(
                            uiState = uiState,
                            showSignOut = false,
                            onRefresh = viewModel::refreshAllData,
                            onCheckOutLog = viewModel::staffCheckOutLog,
                            onSignOut = viewModel::signOut,
                        )

                        AdminTab.VERIFY -> InChargeVerifyCheckInScreen(
                            uiState = uiState,
                            onManualCheckIn = viewModel::manualCheckInStudent,
                            onStaffCheckOut = viewModel::staffCheckOutLog,
                            onRegisterStudent = viewModel::registerStudentFromDesk,
                        )

                        AdminTab.STUDENTS -> InChargeStudentsBaysScreen(
                            uiState = uiState,
                            onToggleBlockStudent = viewModel::toggleBlockStudent,
                            onUpdateSectionStatus = viewModel::updateSectionStatus,
                            onPublishNotice = viewModel::publishNotice,
                            onToggleNotice = viewModel::toggleNotice,
                            onDeleteNotice = viewModel::deleteNotice,
                        )

                        AdminTab.ADMIN -> AdminControlCenterScreen(
                            uiState = uiState,
                            onRequestLocation = onRequestLocationOnly,
                            onCaptureCurrentLocationAsLab = viewModel::captureCurrentLocationAsLab,
                            onSaveLocationManual = viewModel::saveLabLocationManual,
                            onSaveAutoCheckOut = viewModel::saveAutoCheckOutConfig,
                            onAddStaff = viewModel::addStaffMember,
                            onRemoveStaff = viewModel::removeStaffMember,
                            onSignOut = viewModel::signOut,
                        )
                    }
                }
            }

            if (!uiState.bannerMessage.isNullOrBlank()) {
                DismissibleTopBanner(
                    message = uiState.bannerMessage,
                    isError = uiState.bannerIsError,
                    onDismiss = viewModel::clearBanner,
                    modifier = Modifier
                        .align(Alignment.TopCenter)
                        .padding(12.dp),
                )
            }
        }
    }
}

@Composable
private fun DismissibleTopBanner(
    message: String,
    isError: Boolean,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val bg: Color = if (isError) RedBg else EmeraldBg
    val border: Color = if (isError) RedBorder else EmeraldBorder
    val fg: Color = if (isError) RedText else EmeraldText

    Surface(
        modifier = modifier.fillMaxWidth(),
        color = bg,
        border = androidx.compose.foundation.BorderStroke(1.dp, border),
        shape = RoundedCornerShape(10.dp),
        shadowElevation = 4.dp,
    ) {
        Row(
            modifier = Modifier.padding(start = 14.dp, top = 8.dp, bottom = 8.dp, end = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Text(
                text = message,
                color = fg,
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium,
                modifier = Modifier.weight(1f),
            )
            IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                Icon(
                    imageVector = Icons.Outlined.Close,
                    contentDescription = "Dismiss",
                    tint = fg,
                    modifier = Modifier.size(16.dp),
                )
            }
        }
    }
}
