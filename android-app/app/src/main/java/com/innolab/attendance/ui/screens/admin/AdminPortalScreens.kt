package com.innolab.attendance.ui.screens.admin

import android.content.Intent
import android.net.Uri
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
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.Logout
import androidx.compose.material.icons.outlined.MyLocation
import androidx.compose.material.icons.outlined.OpenInNew
import androidx.compose.material.icons.outlined.PersonAdd
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.innolab.attendance.data.FirebaseClient
import com.innolab.attendance.model.StaffProfile
import com.innolab.attendance.ui.components.AlertBanner
import com.innolab.attendance.ui.components.BannerTone
import com.innolab.attendance.ui.components.BayOccupancyRow
import com.innolab.attendance.ui.components.ConfirmActionDialog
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
import com.innolab.attendance.util.IstTime

@Composable
fun AdminOverviewScreen(
    uiState: MainUiState,
    onRefresh: () -> Unit,
    onSignOut: () -> Unit,
) {
    val trend = uiState.buildTrend(7)
    val maxDay = (trend.maxOfOrNull { it.total } ?: 1).coerceAtLeast(1)
    val blockedCount = uiState.allStudents.count { it.isBlocked }
    val autoCount = uiState.allLogs.count { it.checkOutMethod == "Auto" }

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
                Text("Admin Overview", style = MaterialTheme.typography.headlineSmall)
                Text(
                    text = "${uiState.staffProfile?.name ?: "Admin"} · Super Admin Console",
                    style = MaterialTheme.typography.bodySmall,
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                OutlinedButton(onClick = onRefresh, border = BorderStroke(1.dp, SlateBorder)) {
                    Icon(Icons.Outlined.Refresh, contentDescription = "Refresh", modifier = Modifier.size(16.dp))
                }
                OutlinedButton(onClick = onSignOut, border = BorderStroke(1.dp, SlateBorder)) {
                    Icon(Icons.Outlined.Logout, contentDescription = "Sign Out", modifier = Modifier.size(16.dp))
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            MetricTile(
                label = "Inside Lab",
                value = "${uiState.openLogs.size}",
                caption = "Active visits",
                modifier = Modifier.weight(1f),
            )
            MetricTile(
                label = "Total Logs",
                value = "${uiState.allLogs.size}",
                caption = "$autoCount auto-closed",
                modifier = Modifier.weight(1f),
            )
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            MetricTile(
                label = "Students",
                value = "${uiState.allStudents.size}",
                caption = "$blockedCount blocked",
                modifier = Modifier.weight(1f),
            )
            MetricTile(
                label = "Staff",
                value = "${uiState.staffList.size}",
                caption = "Admin & In-Charge",
                modifier = Modifier.weight(1f),
            )
        }

        // 7-Day Trend Bars
        InnoCard {
            Text("7-Day Lab Visits (IST)", style = MaterialTheme.typography.titleMedium)
            Spacer(modifier = Modifier.height(12.dp))
            trend.forEach { day ->
                val frac = day.total.toFloat() / maxDay.toFloat()
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Text(
                        text = "${day.weekdayShort} ${day.dateShort}",
                        style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                        modifier = Modifier.width(86.dp),
                    )
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(12.dp)
                            .clip(RoundedCornerShape(6.dp))
                            .background(Color(0xFFE2E8F0)),
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth(fraction = frac.coerceAtLeast(if (day.total > 0) 0.04f else 0f))
                                .height(12.dp)
                                .clip(RoundedCornerShape(6.dp))
                                .background(TealAccent),
                        )
                    }
                    Text(
                        text = "${day.total}",
                        style = MaterialTheme.typography.labelMedium.copy(fontFeatureSettings = "tnum"),
                        modifier = Modifier.width(28.dp),
                    )
                }
            }
        }

        if (uiState.sections.isNotEmpty()) {
            InnoCard {
                Text("Live Bay Utilization", style = MaterialTheme.typography.titleMedium)
                Spacer(modifier = Modifier.height(10.dp))
                uiState.sections.forEachIndexed { idx, sec ->
                    if (idx > 0) Spacer(modifier = Modifier.height(12.dp))
                    BayOccupancyRow(
                        name = sec.name,
                        status = sec.status,
                        occupiedSeats = uiState.occupiedSeatsForSection(sec),
                        totalSeats = sec.totalSeats,
                    )
                }
            }
        }
    }
}

@Composable
fun AdminControlCenterScreen(
    uiState: MainUiState,
    onRequestLocation: (onReady: () -> Unit) -> Unit,
    onCaptureCurrentLocationAsLab: (Int) -> Unit,
    onSaveLocationManual: (String, String, String) -> Unit,
    onSaveAutoCheckOut: (Boolean, String, String) -> Unit,
    onAddStaff: (String, String, String, onDone: () -> Unit) -> Unit,
    onRemoveStaff: (StaffProfile) -> Unit,
    onSignOut: () -> Unit,
) {
    var subTab by rememberSaveable { mutableStateOf(0) } // 0=Geofence & Auto, 1=Staff, 2=Sheets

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
            Text("Admin Controls", style = MaterialTheme.typography.headlineSmall)
            OutlinedButton(onClick = onSignOut, border = BorderStroke(1.dp, SlateBorder)) {
                Icon(Icons.Outlined.Logout, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text("Sign Out", fontSize = 12.sp)
            }
        }

        SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
            listOf("Geofence & Auto", "Staff", "Sheets Sync").forEachIndexed { idx, title ->
                SegmentedButton(
                    selected = subTab == idx,
                    onClick = { subTab = idx },
                    shape = SegmentedButtonDefaults.itemShape(index = idx, count = 3),
                ) {
                    Text(title, fontSize = 12.sp)
                }
            }
        }

        when (subTab) {
            0 -> GeofenceAndAutoCheckOutSection(
                uiState = uiState,
                onRequestLocation = onRequestLocation,
                onCaptureCurrentLocationAsLab = onCaptureCurrentLocationAsLab,
                onSaveLocationManual = onSaveLocationManual,
                onSaveAutoCheckOut = onSaveAutoCheckOut,
            )
            1 -> StaffManagementSection(
                uiState = uiState,
                onAddStaff = onAddStaff,
                onRemoveStaff = onRemoveStaff,
            )
            2 -> GoogleSheetsStatusSection(uiState = uiState)
        }
    }
}

@Composable
private fun GeofenceAndAutoCheckOutSection(
    uiState: MainUiState,
    onRequestLocation: (onReady: () -> Unit) -> Unit,
    onCaptureCurrentLocationAsLab: (Int) -> Unit,
    onSaveLocationManual: (String, String, String) -> Unit,
    onSaveAutoCheckOut: (Boolean, String, String) -> Unit,
) {
    val cfg = uiState.labSettings
    var latText by rememberSaveable(cfg.latitude) { mutableStateOf(cfg.latitude.toString()) }
    var lngText by rememberSaveable(cfg.longitude) { mutableStateOf(cfg.longitude.toString()) }
    var radiusText by rememberSaveable(cfg.geofenceRadiusMeters) { mutableStateOf(cfg.geofenceRadiusMeters.toString()) }

    var autoEnabled by rememberSaveable(cfg.autoCheckOutEnabled) { mutableStateOf(cfg.autoCheckOutEnabled) }
    var autoTimeIst by rememberSaveable(cfg.autoCheckOutTimeIst) { mutableStateOf(cfg.autoCheckOutTimeIst) }
    var reminderMinutesText by rememberSaveable(cfg.checkOutReminderMinutes) {
        mutableStateOf(cfg.checkOutReminderMinutes.toString())
    }

    InnoCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text("GPS Geofence & Location", style = MaterialTheme.typography.titleMedium)
            StatusTag(
                label = if (cfg.locationConfigured) "Saved" else "Placeholder",
                tone = if (cfg.locationConfigured) BannerTone.SUCCESS else BannerTone.WARNING,
            )
        }
        Spacer(modifier = Modifier.height(6.dp))
        Text(
            text = "Students must be within the configured radius (default 50m) with genuine GPS.",
            style = MaterialTheme.typography.bodySmall,
        )

        if (!uiState.capturedLocationNotice.isNullOrBlank()) {
            Spacer(modifier = Modifier.height(10.dp))
            AlertBanner(message = uiState.capturedLocationNotice, tone = BannerTone.SUCCESS)
        }

        Spacer(modifier = Modifier.height(12.dp))
        OutlinedButton(
            onClick = {
                val r = radiusText.trim().toIntOrNull() ?: 50
                onRequestLocation { onCaptureCurrentLocationAsLab(r) }
            },
            enabled = uiState.isOnline && !uiState.busy,
            modifier = Modifier.fillMaxWidth(),
            border = BorderStroke(1.dp, TealAccent),
        ) {
            Icon(Icons.Outlined.MyLocation, contentDescription = null, tint = TealAccent, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(8.dp))
            Text("Use My Current Location as Lab Location", color = NavyPrimary, fontWeight = FontWeight.SemiBold)
        }

        Spacer(modifier = Modifier.height(12.dp))
        OutlinedTextField(
            value = latText,
            onValueChange = { latText = it },
            label = { Text("Lab Latitude") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(modifier = Modifier.height(8.dp))
        OutlinedTextField(
            value = lngText,
            onValueChange = { lngText = it },
            label = { Text("Lab Longitude") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(modifier = Modifier.height(8.dp))
        OutlinedTextField(
            value = radiusText,
            onValueChange = { radiusText = it },
            label = { Text("Allowed Radius (meters, default 50)") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(modifier = Modifier.height(12.dp))
        Button(
            onClick = { onSaveLocationManual(latText, lngText, radiusText) },
            enabled = uiState.isOnline && !uiState.busy,
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
        ) {
            Text("Save Geofence Coordinates")
        }
    }

    Spacer(modifier = Modifier.height(12.dp))

    InnoCard {
        Text("Auto Check-Out & Reminder Alerts", style = MaterialTheme.typography.titleMedium)
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = "Apps Script checks out open visits at the configured IST time and labels them \"Auto\".",
            style = MaterialTheme.typography.bodySmall,
        )
        Spacer(modifier = Modifier.height(10.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text("Enable Daily Auto Check-Out", style = MaterialTheme.typography.labelMedium)
                Text("Closes forgotten open visits automatically", style = MaterialTheme.typography.bodySmall)
            }
            Switch(
                checked = autoEnabled,
                onCheckedChange = { autoEnabled = it },
                enabled = uiState.isOnline && !uiState.busy,
            )
        }

        Spacer(modifier = Modifier.height(10.dp))
        OutlinedTextField(
            value = autoTimeIst,
            onValueChange = { autoTimeIst = it },
            label = { Text("Auto Check-Out Time (24h HH:mm IST, e.g. 20:00)") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(modifier = Modifier.height(8.dp))
        OutlinedTextField(
            value = reminderMinutesText,
            onValueChange = { reminderMinutesText = it },
            label = { Text("Student Reminder Delay (minutes, 5–720)") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(modifier = Modifier.height(12.dp))
        Button(
            onClick = { onSaveAutoCheckOut(autoEnabled, autoTimeIst, reminderMinutesText) },
            enabled = uiState.isOnline && !uiState.busy,
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
        ) {
            Text("Save Auto Check-Out & Reminder Settings")
        }
    }
}

@Composable
private fun StaffManagementSection(
    uiState: MainUiState,
    onAddStaff: (String, String, String, onDone: () -> Unit) -> Unit,
    onRemoveStaff: (StaffProfile) -> Unit,
) {
    var name by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var role by rememberSaveable { mutableStateOf("incharge") }
    var removeTarget by rememberSaveable { mutableStateOf<String?>(null) }

    InnoCard {
        Text("Add Lab In-Charge or Admin", style = MaterialTheme.typography.titleMedium)
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = "Promotes an existing user or creates a new staff account and emails a password setup link.",
            style = MaterialTheme.typography.bodySmall,
        )
        Spacer(modifier = Modifier.height(10.dp))

        OutlinedTextField(
            value = name,
            onValueChange = { name = it },
            label = { Text("Staff Full Name") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(modifier = Modifier.height(8.dp))
        OutlinedTextField(
            value = email,
            onValueChange = { email = it },
            label = { Text("Staff Email Address") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(modifier = Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(
                selected = role == "incharge",
                onClick = { role = "incharge" },
                label = { Text("In-Charge") },
            )
            FilterChip(
                selected = role == "admin",
                onClick = { role = "admin" },
                label = { Text("Admin") },
            )
        }
        Spacer(modifier = Modifier.height(10.dp))
        Button(
            onClick = {
                onAddStaff(name, email, role) {
                    name = ""
                    email = ""
                }
            },
            enabled = uiState.isOnline && !uiState.busy && name.trim().length >= 2 && email.contains("@"),
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
        ) {
            Icon(Icons.Outlined.PersonAdd, contentDescription = null, modifier = Modifier.size(16.dp))
            Spacer(modifier = Modifier.width(6.dp))
            Text("Add ${if (role == "admin") "Admin" else "In-Charge"}")
        }
    }

    Spacer(modifier = Modifier.height(12.dp))

    InnoCard {
        Text("Authorized Staff (${uiState.staffList.size})", style = MaterialTheme.typography.titleMedium)
        Spacer(modifier = Modifier.height(8.dp))
        if (uiState.staffList.isEmpty()) {
            Text("No staff documents found.", style = MaterialTheme.typography.bodySmall)
        } else {
            uiState.staffList.forEachIndexed { idx, member ->
                if (idx > 0) HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp), color = SlateBorder)
                val isProtected = member.uid == uiState.staffProfile?.uid ||
                    FirebaseClient.isSuperAdminEmail(member.email)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(member.name, style = MaterialTheme.typography.titleMedium)
                        Text(member.email, style = MaterialTheme.typography.bodySmall)
                    }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        StatusTag(
                            label = if (member.isAdmin) "Admin" else "In-Charge",
                            tone = if (member.isAdmin) BannerTone.INFO else BannerTone.SUCCESS,
                        )
                        if (!isProtected) {
                            IconButton(
                                onClick = { removeTarget = member.uid },
                                enabled = uiState.isOnline && !uiState.busy,
                            ) {
                                Icon(Icons.Outlined.DeleteOutline, contentDescription = "Remove staff", tint = SlateMuted)
                            }
                        }
                    }
                }
            }
        }
    }

    if (removeTarget != null) {
        val target = uiState.staffList.firstOrNull { it.uid == removeTarget }
        if (target != null) {
            ConfirmActionDialog(
                title = "Remove Staff Access?",
                message = "Revoke ${target.role} privileges for ${target.name} (${target.email})?",
                confirmLabel = "Remove",
                isDestructive = true,
                onConfirm = {
                    removeTarget = null
                    onRemoveStaff(target)
                },
                onDismiss = { removeTarget = null },
            )
        }
    }
}

@Composable
private fun GoogleSheetsStatusSection(uiState: MainUiState) {
    val context = LocalContext.current
    val sheets = uiState.googleSheetsConfig

    InnoCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text("Google Sheets Two-Way Sync", style = MaterialTheme.typography.titleMedium)
            StatusTag(label = "Automatic", tone = BannerTone.SUCCESS)
        }
        Spacer(modifier = Modifier.height(8.dp))
        Text(
            text = "Two-way sync runs automatically through Standalone Google Apps Script for check-ins from both Web and Android.",
            style = MaterialTheme.typography.bodySmall,
        )

        Spacer(modifier = Modifier.height(12.dp))
        if (sheets == null) {
            AlertBanner(
                message = "No spreadsheet linked in settings/googleSheets yet. Link one from the Web Admin Console.",
                tone = BannerTone.WARNING,
            )
        } else {
            Text(sheets.spreadsheetTitle, style = MaterialTheme.typography.titleMedium)
            Text("ID: ${sheets.spreadsheetId}", style = MaterialTheme.typography.bodySmall)
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Tabs: \"${sheets.permanentSheetName}\" & \"${sheets.dailySheetName}\"",
                style = MaterialTheme.typography.bodySmall,
            )
            if (!sheets.lastDailySyncAt.isNullOrBlank()) {
                Text(
                    text = "Last sync: ${IstTime.formatDateTime12h(sheets.lastDailySyncAt)} IST (${sheets.lastSyncedBy ?: "Apps Script"})",
                    style = MaterialTheme.typography.bodySmall,
                )
            }
            Spacer(modifier = Modifier.height(12.dp))
            Button(
                onClick = {
                    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(sheets.spreadsheetUrl))
                    context.startActivity(intent)
                },
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
            ) {
                Icon(Icons.Outlined.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(8.dp))
                Text("Open in Google Sheets")
            }
        }
    }
}
