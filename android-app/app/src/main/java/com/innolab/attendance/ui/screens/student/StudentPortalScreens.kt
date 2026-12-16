package com.innolab.attendance.ui.screens.student

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.GpsFixed
import androidx.compose.material.icons.outlined.Logout
import androidx.compose.material.icons.outlined.NotificationsActive
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.innolab.attendance.model.AttendanceLog
import com.innolab.attendance.model.LabSection
import com.innolab.attendance.ui.components.AlertBanner
import com.innolab.attendance.ui.components.BannerTone
import com.innolab.attendance.ui.components.BayOccupancyRow
import com.innolab.attendance.ui.components.InnoCard
import com.innolab.attendance.ui.components.MetricTile
import com.innolab.attendance.ui.components.OfflineBanner
import com.innolab.attendance.ui.components.StatusTag
import com.innolab.attendance.ui.theme.CanvasBg
import com.innolab.attendance.ui.theme.NavyPrimary
import com.innolab.attendance.ui.theme.SlateBorder
import com.innolab.attendance.ui.theme.SlateMuted
import com.innolab.attendance.ui.theme.TealAccent
import com.innolab.attendance.ui.viewmodel.MainUiState
import com.innolab.attendance.util.ReminderScheduler

@Composable
fun StudentDashboardScreen(
    uiState: MainUiState,
    onRefresh: () -> Unit,
    onGoToCheckIn: () -> Unit,
    onCheckOut: () -> Unit,
    onEditPurpose: (String, String) -> Unit,
) {
    val student = uiState.currentStudent
    val openVisit = uiState.myOpenVisit
    val completedCount = uiState.myLogs.count { !it.isOpen }

    var editingVisit by rememberSaveable { mutableStateOf<String?>(null) }
    var editingPurposeText by rememberSaveable { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CanvasBg)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        OfflineBanner(isOnline = uiState.isOnline)

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Welcome, ${student?.name ?: "Student"}",
                    style = MaterialTheme.typography.headlineSmall,
                )
                Text(
                    text = uiState.labSettings.institutionName,
                    style = MaterialTheme.typography.bodySmall,
                )
            }
            OutlinedButton(
                onClick = onRefresh,
                enabled = !uiState.busy,
                border = BorderStroke(1.dp, SlateBorder),
            ) {
                Icon(Icons.Outlined.Refresh, contentDescription = "Refresh", modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(4.dp))
                Text("Refresh")
            }
        }

        // Open Visit or Quick Check-In Card
        InnoCard {
            if (openVisit != null) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("Currently Checked In", style = MaterialTheme.typography.titleMedium)
                    StatusTag(label = "Checked-in", tone = BannerTone.SUCCESS)
                }
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "Ref ${openVisit.refCode} · In at ${openVisit.checkInIst} IST (${openVisit.durationLabel})",
                    style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                )
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "${openVisit.sectionName} · ${openVisit.purpose}",
                    style = MaterialTheme.typography.bodyMedium,
                )
                if (openVisit.geoDistanceMeters != null) {
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "GPS verified ${openVisit.geoDistanceMeters}m from Innovation Lab",
                        style = MaterialTheme.typography.bodySmall.copy(color = TealAccent),
                    )
                }
                Spacer(modifier = Modifier.height(12.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    OutlinedButton(
                        onClick = {
                            editingVisit = openVisit.id
                            editingPurposeText = openVisit.purpose
                        },
                        enabled = uiState.isOnline && !uiState.busy,
                        modifier = Modifier.weight(1f),
                        border = BorderStroke(1.dp, SlateBorder),
                    ) {
                        Icon(Icons.Outlined.Edit, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Edit Purpose")
                    }
                    Button(
                        onClick = onCheckOut,
                        enabled = uiState.isOnline && !uiState.busy,
                        modifier = Modifier.weight(1f),
                        colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
                    ) {
                        Text("Check Out")
                    }
                }
            } else {
                Text("Ready for Lab Check-In", style = MaterialTheme.typography.titleMedium)
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "Verify your GPS location within ${uiState.labSettings.geofenceRadiusMeters}m of ${uiState.labSettings.labName} to check in.",
                    style = MaterialTheme.typography.bodySmall,
                )
                Spacer(modifier = Modifier.height(12.dp))
                Button(
                    onClick = onGoToCheckIn,
                    enabled = uiState.isOnline && !uiState.busy,
                    modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
                ) {
                    Icon(Icons.Outlined.GpsFixed, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("GPS Check-In")
                }
            }
        }

        // Stats Row
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            MetricTile(
                label = "Total Visits",
                value = "${uiState.myLogs.size}",
                caption = "All recorded sessions",
                modifier = Modifier.weight(1f),
            )
            MetricTile(
                label = "Completed",
                value = "$completedCount",
                caption = "Checked out logs",
                modifier = Modifier.weight(1f),
            )
        }

        // Active Lab Notices
        if (uiState.notices.isNotEmpty()) {
            InnoCard {
                Text("Lab Notices", style = MaterialTheme.typography.titleMedium)
                Spacer(modifier = Modifier.height(10.dp))
                uiState.notices.forEachIndexed { idx, notice ->
                    if (idx > 0) {
                        HorizontalDivider(modifier = Modifier.padding(vertical = 10.dp), color = SlateBorder)
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = notice.title,
                            style = MaterialTheme.typography.titleMedium,
                            modifier = Modifier.weight(1f),
                        )
                        StatusTag(
                            label = notice.type.replaceFirstChar { it.uppercase() },
                            tone = when (notice.type) {
                                "maintenance" -> BannerTone.WARNING
                                "policy" -> BannerTone.INFO
                                else -> BannerTone.SUCCESS
                            },
                        )
                    }
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(text = notice.message, style = MaterialTheme.typography.bodySmall)
                }
            }
        }

        // Lab Bays Occupancy
        if (uiState.sections.isNotEmpty()) {
            InnoCard {
                Text("Lab Bays Availability", style = MaterialTheme.typography.titleMedium)
                Spacer(modifier = Modifier.height(12.dp))
                uiState.sections.forEachIndexed { idx, sec ->
                    if (idx > 0) {
                        Spacer(modifier = Modifier.height(12.dp))
                    }
                    BayOccupancyRow(
                        name = sec.name,
                        status = sec.status,
                        occupiedSeats = 0, // Student view reads sections safely without full attendance list PII
                        totalSeats = sec.totalSeats,
                    )
                }
            }
        }
    }

    if (editingVisit != null) {
        EditPurposeDialog(
            initialPurpose = editingPurposeText,
            onConfirm = { updated ->
                val id = editingVisit!!
                editingVisit = null
                onEditPurpose(id, updated)
            },
            onDismiss = { editingVisit = null },
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun StudentCheckInScreen(
    uiState: MainUiState,
    onRequestLocationAndNotifications: (onReady: () -> Unit) -> Unit,
    onVerifyAndCheckIn: (String, LabSection?) -> Unit,
    onCheckOut: () -> Unit,
) {
    val openVisit = uiState.myOpenVisit
    val settings = uiState.labSettings
    var purpose by rememberSaveable { mutableStateOf("") }
    var selectedSectionId by rememberSaveable { mutableStateOf<String?>(null) }

    val selectedSection = uiState.sections.firstOrNull { it.id == selectedSectionId }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CanvasBg)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        OfflineBanner(isOnline = uiState.isOnline)

        Text("GPS Check-In", style = MaterialTheme.typography.headlineSmall)
        Text(
            text = "Must be within ${settings.geofenceRadiusMeters}m of ${settings.labName}. Mock GPS locations are blocked.",
            style = MaterialTheme.typography.bodySmall,
        )

        if (!settings.locationConfigured) {
            AlertBanner(
                message = "Lab coordinates are using placeholder defaults (${settings.latitude}, ${settings.longitude}). Ask an admin to save the exact lab location.",
                tone = BannerTone.WARNING,
            )
        }

        if (!uiState.lastGeofenceError.isNullOrBlank()) {
            AlertBanner(message = uiState.lastGeofenceError, tone = BannerTone.ERROR)
        }
        if (!uiState.lastGeofenceNote.isNullOrBlank()) {
            AlertBanner(message = uiState.lastGeofenceNote, tone = BannerTone.SUCCESS)
        }
        if (!uiState.lastGeofenceAccuracyWarning.isNullOrBlank()) {
            AlertBanner(message = uiState.lastGeofenceAccuracyWarning, tone = BannerTone.WARNING)
        }

        if (openVisit != null) {
            InnoCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("You Are Checked In", style = MaterialTheme.typography.titleLarge)
                    StatusTag(label = "Checked-in", tone = BannerTone.SUCCESS)
                }
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "Check-in: ${openVisit.checkInIst} IST · ${openVisit.displayDate}",
                    style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(text = "Bay: ${openVisit.sectionName}", style = MaterialTheme.typography.bodyMedium)
                Text(text = "Purpose: ${openVisit.purpose}", style = MaterialTheme.typography.bodyMedium)
                Spacer(modifier = Modifier.height(14.dp))
                Button(
                    onClick = onCheckOut,
                    enabled = uiState.isOnline && !uiState.busy,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
                ) {
                    Text(if (uiState.busy) (uiState.busyLabel ?: "Checking out…") else "Check Out of Lab")
                }
            }
            return@Column
        }

        InnoCard {
            Text("Check-In Details", style = MaterialTheme.typography.titleMedium)
            Spacer(modifier = Modifier.height(10.dp))

            if (uiState.sections.isNotEmpty()) {
                Text(
                    text = "Lab Bay (Optional)",
                    style = MaterialTheme.typography.labelMedium,
                )
                Spacer(modifier = Modifier.height(6.dp))
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    uiState.sections.forEach { sec ->
                        val selectable = sec.status == "Open"
                        FilterChip(
                            selected = selectedSectionId == sec.id,
                            onClick = {
                                if (selectable) {
                                    selectedSectionId = if (selectedSectionId == sec.id) null else sec.id
                                }
                            },
                            enabled = selectable && !uiState.busy,
                            label = {
                                Text(
                                    if (selectable) sec.shortName else "${sec.shortName} (${sec.status})"
                                )
                            },
                        )
                    }
                }
                Spacer(modifier = Modifier.height(12.dp))
            }

            OutlinedTextField(
                value = purpose,
                onValueChange = { purpose = it },
                label = { Text("Purpose of Visit (3–300 chars)") },
                placeholder = { Text("e.g., Autonomous rover PID tuning & soldering") },
                minLines = 3,
                maxLines = 4,
                enabled = !uiState.busy,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(modifier = Modifier.height(12.dp))

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Icon(
                    imageVector = Icons.Outlined.Shield,
                    contentDescription = null,
                    tint = TealAccent,
                    modifier = Modifier.size(16.dp),
                )
                Text(
                    text = "High-accuracy GPS + anti-mock check · Reminder in ${settings.checkOutReminderMinutes} min",
                    style = MaterialTheme.typography.bodySmall,
                )
            }
            Spacer(modifier = Modifier.height(14.dp))

            Button(
                onClick = {
                    onRequestLocationAndNotifications {
                        onVerifyAndCheckIn(purpose, selectedSection)
                    }
                },
                enabled = uiState.isOnline && !uiState.busy && purpose.trim().length >= 3,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp),
                shape = RoundedCornerShape(10.dp),
                colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
            ) {
                if (uiState.busy) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(18.dp),
                        color = Color.White,
                        strokeWidth = 2.dp,
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(uiState.busyLabel ?: "Verifying GPS…")
                } else {
                    Icon(Icons.Outlined.GpsFixed, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Verify GPS & Check In")
                }
            }
        }
    }
}

@Composable
fun StudentHistoryScreen(
    uiState: MainUiState,
    onEditPurpose: (String, String) -> Unit,
) {
    var filter by rememberSaveable { mutableStateOf("All") }
    var editingLogId by rememberSaveable { mutableStateOf<String?>(null) }
    var editingPurposeText by rememberSaveable { mutableStateOf("") }

    val filtered = uiState.myLogs.filter {
        when (filter) {
            "Open" -> it.isOpen
            "Checked-out" -> !it.isOpen
            else -> true
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CanvasBg)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        OfflineBanner(isOnline = uiState.isOnline)

        Text("My Visit History", style = MaterialTheme.typography.headlineSmall)

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("All", "Open", "Checked-out").forEach { item ->
                FilterChip(
                    selected = filter == item,
                    onClick = { filter = item },
                    label = { Text(item) },
                )
            }
        }

        if (filtered.isEmpty()) {
            InnoCard {
                Text("No visit records found.", style = MaterialTheme.typography.bodyMedium)
            }
        } else {
            filtered.forEach { log ->
                StudentLogCard(
                    log = log,
                    canEditPurpose = log.isOpen && uiState.isOnline && !uiState.busy,
                    onEditClick = {
                        editingLogId = log.id
                        editingPurposeText = log.purpose
                    },
                )
            }
        }
    }

    if (editingLogId != null) {
        EditPurposeDialog(
            initialPurpose = editingPurposeText,
            onConfirm = { next ->
                val id = editingLogId!!
                editingLogId = null
                onEditPurpose(id, next)
            },
            onDismiss = { editingLogId = null },
        )
    }
}

@Composable
private fun StudentLogCard(
    log: AttendanceLog,
    canEditPurpose: Boolean,
    onEditClick: () -> Unit,
) {
    InnoCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = "${log.displayDate} · ${log.refCode}",
                style = MaterialTheme.typography.labelMedium.copy(fontFeatureSettings = "tnum"),
            )
            val statusLabel = when {
                log.isOpen -> "Checked-in"
                log.checkOutMethod == "Auto" -> "Auto"
                else -> "Checked-out"
            }
            val tone = when {
                log.isOpen -> BannerTone.SUCCESS
                log.checkOutMethod == "Auto" -> BannerTone.WARNING
                else -> BannerTone.INFO
            }
            StatusTag(label = statusLabel, tone = tone)
        }
        Spacer(modifier = Modifier.height(6.dp))
        Text(text = log.purpose, style = MaterialTheme.typography.bodyMedium)
        Spacer(modifier = Modifier.height(6.dp))
        Text(
            text = "In: ${log.checkInIst} IST  |  Out: ${log.checkOutIst?.let { "$it IST" } ?: "Open"}  |  ${log.durationLabel}",
            style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
        )
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 4.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            val extra = buildString {
                append(log.sectionName)
                if (log.geoDistanceMeters != null) append(" · ${log.geoDistanceMeters}m GPS")
                if (!log.checkOutMethod.isNullOrBlank()) append(" · By ${log.checkOutMethod}")
            }
            Text(text = extra, style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
            if (canEditPurpose) {
                TextButton(onClick = onEditClick) {
                    Text("Edit Purpose", fontSize = 12.sp)
                }
            }
        }
    }
}

@Composable
fun StudentProfileScreen(
    uiState: MainUiState,
    onUpdateProfile: (String, String) -> Unit,
    onRequestNotificationPermission: () -> Unit,
    onSignOut: () -> Unit,
) {
    val context = LocalContext.current
    val student = uiState.currentStudent
    var name by rememberSaveable(student?.id, student?.name) { mutableStateOf(student?.name.orEmpty()) }
    var phone by rememberSaveable(student?.id, student?.phone) { mutableStateOf(student?.phone.orEmpty()) }
    val hasNotifPerm = ReminderScheduler.hasNotificationPermission(context)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CanvasBg)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        OfflineBanner(isOnline = uiState.isOnline)

        Text("My Profile", style = MaterialTheme.typography.headlineSmall)

        InnoCard {
            Text(student?.name ?: "Student", style = MaterialTheme.typography.titleLarge)
            Spacer(modifier = Modifier.height(2.dp))
            Text(student?.email.orEmpty(), style = MaterialTheme.typography.bodySmall)
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Registered: ${student?.registeredAtIst ?: "—"} IST",
                style = MaterialTheme.typography.bodySmall,
            )
            Spacer(modifier = Modifier.height(14.dp))

            OutlinedTextField(
                value = name,
                onValueChange = { name = it },
                label = { Text("Full Name") },
                singleLine = true,
                enabled = uiState.isOnline && !uiState.busy,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(modifier = Modifier.height(10.dp))
            OutlinedTextField(
                value = phone,
                onValueChange = { phone = it },
                label = { Text("Phone Number (7–15 digits)") },
                singleLine = true,
                enabled = uiState.isOnline && !uiState.busy,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(modifier = Modifier.height(14.dp))

            Button(
                onClick = { onUpdateProfile(name, phone) },
                enabled = uiState.isOnline && !uiState.busy,
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
            ) {
                Text("Save Profile Changes")
            }
        }

        InnoCard {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Icon(
                    imageVector = Icons.Outlined.NotificationsActive,
                    contentDescription = null,
                    tint = TealAccent,
                )
                Text("Check-Out Reminder Alerts", style = MaterialTheme.typography.titleMedium)
            }
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "When you check in, InnoLab reminds you to check out after ${uiState.labSettings.checkOutReminderMinutes} minutes.",
                style = MaterialTheme.typography.bodySmall,
            )
            if (!hasNotifPerm) {
                Spacer(modifier = Modifier.height(10.dp))
                OutlinedButton(onClick = onRequestNotificationPermission) {
                    Text("Enable Notification Permission")
                }
            }
        }

        OutlinedButton(
            onClick = onSignOut,
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp),
            border = BorderStroke(1.dp, SlateBorder),
        ) {
            Icon(Icons.Outlined.Logout, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(8.dp))
            Text("Sign Out", fontWeight = FontWeight.SemiBold, color = NavyPrimary)
        }
    }
}

@Composable
private fun EditPurposeDialog(
    initialPurpose: String,
    onConfirm: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    var text by rememberSaveable { mutableStateOf(initialPurpose) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Edit Visit Purpose", style = MaterialTheme.typography.titleLarge) },
        text = {
            OutlinedTextField(
                value = text,
                onValueChange = { text = it },
                label = { Text("Purpose (3–300 characters)") },
                minLines = 3,
                modifier = Modifier.fillMaxWidth(),
            )
        },
        confirmButton = {
            Button(
                onClick = { onConfirm(text) },
                enabled = text.trim().length in 3..300,
                colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
            ) {
                Text("Save")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel")
            }
        },
    )
}
