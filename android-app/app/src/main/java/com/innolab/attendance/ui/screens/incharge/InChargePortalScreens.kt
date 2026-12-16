package com.innolab.attendance.ui.screens.incharge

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
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.Block
import androidx.compose.material.icons.outlined.CheckCircleOutline
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.Logout
import androidx.compose.material.icons.outlined.PersonAdd
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.AlertDialog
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.innolab.attendance.model.AttendanceLog
import com.innolab.attendance.model.LabNotice
import com.innolab.attendance.model.LabSection
import com.innolab.attendance.model.StudentRecord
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
import com.innolab.attendance.ui.viewmodel.MainUiState
import com.innolab.attendance.util.IstTime

@Composable
fun InChargeDeskScreen(
    uiState: MainUiState,
    showSignOut: Boolean,
    onRefresh: () -> Unit,
    onCheckOutLog: (String) -> Unit,
    onSignOut: () -> Unit,
) {
    var logSearch by rememberSaveable { mutableStateOf("") }
    var statusFilter by rememberSaveable { mutableStateOf("All") }
    var confirmCheckOutLog by rememberSaveable { mutableStateOf<String?>(null) }

    val todayIso = IstTime.todayIsoDate()
    val todayLogsCount = uiState.allLogs.count { it.logDate == todayIso }
    val openLogs = uiState.openLogs

    val q = logSearch.trim().lowercase()
    val filteredLogs = uiState.allLogs.filter { log ->
        val matchQuery = q.isBlank() ||
            log.studentName.lowercase().contains(q) ||
            log.studentEmail.lowercase().contains(q) ||
            log.studentPhone.lowercase().contains(q) ||
            log.refCode.lowercase().contains(q) ||
            log.purpose.lowercase().contains(q)
        val matchStatus = when (statusFilter) {
            "Inside" -> log.isOpen
            "Checked-out" -> !log.isOpen
            "Auto" -> log.checkOutMethod == "Auto"
            else -> true
        }
        matchQuery && matchStatus
    }.take(80)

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
                Text("In-Charge Desk", style = MaterialTheme.typography.headlineSmall)
                Text(
                    text = "${uiState.staffProfile?.name ?: "Staff"} · ${IstTime.todayDisplayDate()}",
                    style = MaterialTheme.typography.bodySmall,
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                OutlinedButton(onClick = onRefresh, border = BorderStroke(1.dp, SlateBorder)) {
                    Icon(Icons.Outlined.Refresh, contentDescription = "Refresh", modifier = Modifier.size(16.dp))
                }
                if (showSignOut) {
                    OutlinedButton(onClick = onSignOut, border = BorderStroke(1.dp, SlateBorder)) {
                        Icon(Icons.Outlined.Logout, contentDescription = "Sign Out", modifier = Modifier.size(16.dp))
                    }
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            MetricTile(
                label = "Inside Now",
                value = "${openLogs.size}",
                caption = "Active visits",
                modifier = Modifier.weight(1f),
            )
            MetricTile(
                label = "Today",
                value = "$todayLogsCount",
                caption = "IST visits",
                modifier = Modifier.weight(1f),
            )
            MetricTile(
                label = "Students",
                value = "${uiState.allStudents.size}",
                caption = "Registered",
                modifier = Modifier.weight(1f),
            )
        }

        // Active Visits Inside Lab
        InnoCard {
            Text("Currently Inside Lab (${openLogs.size})", style = MaterialTheme.typography.titleMedium)
            Spacer(modifier = Modifier.height(8.dp))
            if (openLogs.isEmpty()) {
                Text("No students are currently checked in.", style = MaterialTheme.typography.bodySmall)
            } else {
                openLogs.forEachIndexed { idx, log ->
                    if (idx > 0) HorizontalDivider(modifier = Modifier.padding(vertical = 10.dp), color = SlateBorder)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(log.studentName, style = MaterialTheme.typography.titleMedium)
                            Text(
                                text = "${log.refCode} · In ${log.checkInIst} IST (${log.durationLabel}) · ${log.sectionName}",
                                style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                            )
                            Text(text = log.purpose, style = MaterialTheme.typography.bodySmall)
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        Button(
                            onClick = { confirmCheckOutLog = log.id },
                            enabled = uiState.isOnline && !uiState.busy,
                            colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
                            shape = RoundedCornerShape(8.dp),
                        ) {
                            Text("Check Out", fontSize = 12.sp)
                        }
                    }
                }
            }
        }

        // Daily Attendance Logs
        InnoCard {
            Text("Attendance Logs", style = MaterialTheme.typography.titleMedium)
            Spacer(modifier = Modifier.height(8.dp))
            OutlinedTextField(
                value = logSearch,
                onValueChange = { logSearch = it },
                label = { Text("Search name, ref code, purpose…") },
                leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(modifier = Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("All", "Inside", "Checked-out", "Auto").forEach { item ->
                    FilterChip(
                        selected = statusFilter == item,
                        onClick = { statusFilter = item },
                        label = { Text(item, fontSize = 12.sp) },
                    )
                }
            }
            Spacer(modifier = Modifier.height(8.dp))
            if (filteredLogs.isEmpty()) {
                Text("No matching attendance logs.", style = MaterialTheme.typography.bodySmall)
            } else {
                filteredLogs.forEachIndexed { idx, log ->
                    if (idx > 0) HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp), color = SlateBorder)
                    DeskAttendanceRow(
                        log = log,
                        canCheckOut = log.isOpen && uiState.isOnline && !uiState.busy,
                        onCheckOut = { confirmCheckOutLog = log.id },
                    )
                }
            }
        }
    }

    if (confirmCheckOutLog != null) {
        val target = uiState.allLogs.firstOrNull { it.id == confirmCheckOutLog }
        ConfirmActionDialog(
            title = "Confirm Staff Check-Out",
            message = "Record check-out now for ${target?.studentName ?: "this student"}? This will mark the visit as Staff check-out.",
            confirmLabel = "Check Out",
            onConfirm = {
                val id = confirmCheckOutLog!!
                confirmCheckOutLog = null
                onCheckOutLog(id)
            },
            onDismiss = { confirmCheckOutLog = null },
        )
    }
}

@Composable
private fun DeskAttendanceRow(
    log: AttendanceLog,
    canCheckOut: Boolean,
    onCheckOut: () -> Unit,
) {
    Column(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(log.studentName, style = MaterialTheme.typography.titleMedium)
                Text(
                    text = "${log.displayDate} · ${log.refCode} · ${log.sectionName}",
                    style = MaterialTheme.typography.bodySmall,
                )
            }
            val badgeText = when {
                log.isOpen -> "Checked-in"
                log.checkOutMethod == "Auto" -> "Auto"
                else -> "Checked-out"
            }
            val tone = when {
                log.isOpen -> BannerTone.SUCCESS
                log.checkOutMethod == "Auto" -> BannerTone.WARNING
                else -> BannerTone.INFO
            }
            StatusTag(label = badgeText, tone = tone)
        }
        Spacer(modifier = Modifier.height(4.dp))
        Text(text = log.purpose, style = MaterialTheme.typography.bodySmall)
        Spacer(modifier = Modifier.height(4.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = "In: ${log.checkInIst} · Out: ${log.checkOutIst ?: "Open"} (${log.durationLabel})",
                style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                modifier = Modifier.weight(1f),
            )
            if (canCheckOut) {
                TextButton(onClick = onCheckOut) {
                    Text("Check Out", fontSize = 12.sp)
                }
            }
        }
    }
}

/**
 * Manual Verify & Check-In screen (NO QR features per user decision).
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun InChargeVerifyCheckInScreen(
    uiState: MainUiState,
    onManualCheckIn: (StudentRecord, String, LabSection?) -> Unit,
    onStaffCheckOut: (String) -> Unit,
    onRegisterStudent: (String, String, String, onDone: () -> Unit) -> Unit,
) {
    var verifyQuery by rememberSaveable { mutableStateOf("") }
    var studentQuery by rememberSaveable { mutableStateOf("") }
    var selectedStudentId by rememberSaveable { mutableStateOf<String?>(null) }
    var selectedSectionId by rememberSaveable { mutableStateOf<String?>(null) }
    var purpose by rememberSaveable { mutableStateOf("") }
    var showRegisterDialog by rememberSaveable { mutableStateOf(false) }

    val cleanVerify = verifyQuery.trim().lowercase()
    val matchingLogs = if (cleanVerify.isBlank()) {
        uiState.openLogs.take(10)
    } else {
        uiState.allLogs.filter {
            it.refCode.lowercase().contains(cleanVerify) ||
                it.id.lowercase().contains(cleanVerify) ||
                it.studentName.lowercase().contains(cleanVerify) ||
                it.studentEmail.lowercase().contains(cleanVerify) ||
                it.studentPhone.lowercase().contains(cleanVerify)
        }.take(15)
    }

    val cleanStudentQ = studentQuery.trim().lowercase()
    val matchingStudents = uiState.allStudents.filter {
        cleanStudentQ.isBlank() ||
            it.name.lowercase().contains(cleanStudentQ) ||
            it.email.lowercase().contains(cleanStudentQ) ||
            it.phone.lowercase().contains(cleanStudentQ)
    }.take(12)

    val selectedStudent = uiState.allStudents.firstOrNull { it.id == selectedStudentId }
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

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text("Verify & Manual Check-In", style = MaterialTheme.typography.headlineSmall)
                Text(
                    text = "Manual lookup & desk entry (no QR required)",
                    style = MaterialTheme.typography.bodySmall,
                )
            }
            OutlinedButton(
                onClick = { showRegisterDialog = true },
                enabled = uiState.isOnline && !uiState.busy,
                border = BorderStroke(1.dp, SlateBorder),
            ) {
                Icon(Icons.Outlined.PersonAdd, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text("New Student", fontSize = 12.sp)
            }
        }

        // Manual Search & Verify
        InnoCard {
            Text("Manual Search & Verify", style = MaterialTheme.typography.titleMedium)
            Spacer(modifier = Modifier.height(6.dp))
            OutlinedTextField(
                value = verifyQuery,
                onValueChange = { verifyQuery = it },
                label = { Text("Search Ref Code (LOG-...), Name, Email, or Phone") },
                leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(modifier = Modifier.height(10.dp))

            if (matchingLogs.isEmpty()) {
                Text("No matching attendance records found.", style = MaterialTheme.typography.bodySmall)
            } else {
                matchingLogs.forEachIndexed { idx, log ->
                    if (idx > 0) HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp), color = SlateBorder)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("${log.studentName} · ${log.refCode}", style = MaterialTheme.typography.titleMedium)
                            Text(
                                text = "${log.displayDate} · ${log.checkInIst} IST (${log.sectionName})",
                                style = MaterialTheme.typography.bodySmall,
                            )
                            Text(text = log.purpose, style = MaterialTheme.typography.bodySmall)
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        if (log.isOpen) {
                            Button(
                                onClick = { onStaffCheckOut(log.id) },
                                enabled = uiState.isOnline && !uiState.busy,
                                colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
                            ) {
                                Text("Check Out", fontSize = 12.sp)
                            }
                        } else {
                            StatusTag(
                                label = if (log.checkOutMethod == "Auto") "Auto" else "Verified Out",
                                tone = if (log.checkOutMethod == "Auto") BannerTone.WARNING else BannerTone.INFO,
                            )
                        }
                    }
                }
            }
        }

        // Manual Check-In Card
        InnoCard {
            Text("Manual Desk Check-In", style = MaterialTheme.typography.titleMedium)
            Spacer(modifier = Modifier.height(8.dp))

            OutlinedTextField(
                value = studentQuery,
                onValueChange = { studentQuery = it },
                label = { Text("Find Registered Student (Name / Email / Phone)") },
                leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(modifier = Modifier.height(8.dp))

            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                matchingStudents.forEach { stu ->
                    val selectable = !stu.isBlocked && !stu.hasOpenVisit
                    val label = buildString {
                        append(stu.name)
                        if (stu.isBlocked) append(" (Blocked)")
                        else if (stu.hasOpenVisit) append(" (Inside)")
                    }
                    FilterChip(
                        selected = selectedStudentId == stu.id,
                        onClick = { if (selectable) selectedStudentId = stu.id },
                        enabled = selectable,
                        label = { Text(label, fontSize = 12.sp) },
                    )
                }
            }

            if (selectedStudent != null) {
                Spacer(modifier = Modifier.height(10.dp))
                Text(
                    text = "Selected: ${selectedStudent.name} (${selectedStudent.phone})",
                    style = MaterialTheme.typography.labelMedium,
                )
            }

            if (uiState.sections.isNotEmpty()) {
                Spacer(modifier = Modifier.height(10.dp))
                Text("Lab Bay (Optional)", style = MaterialTheme.typography.labelMedium)
                Spacer(modifier = Modifier.height(6.dp))
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    uiState.sections.forEach { sec ->
                        FilterChip(
                            selected = selectedSectionId == sec.id,
                            onClick = {
                                selectedSectionId = if (selectedSectionId == sec.id) null else sec.id
                            },
                            enabled = sec.status == "Open",
                            label = { Text(sec.shortName) },
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))
            OutlinedTextField(
                value = purpose,
                onValueChange = { purpose = it },
                label = { Text("Visit Purpose (3–300 chars)") },
                minLines = 2,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(modifier = Modifier.height(12.dp))

            Button(
                onClick = {
                    if (selectedStudent != null) {
                        onManualCheckIn(selectedStudent, purpose, selectedSection)
                        purpose = ""
                        selectedStudentId = null
                    }
                },
                enabled = uiState.isOnline && !uiState.busy && selectedStudent != null && purpose.trim().length >= 3,
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
            ) {
                Text("Record Manual Check-In")
            }
        }
    }

    if (showRegisterDialog) {
        DeskRegisterStudentDialog(
            onSubmit = { name, email, phone ->
                onRegisterStudent(name, email, phone) {
                    showRegisterDialog = false
                }
            },
            onDismiss = { showRegisterDialog = false },
        )
    }
}

@Composable
fun InChargeStudentsBaysScreen(
    uiState: MainUiState,
    onToggleBlockStudent: (StudentRecord) -> Unit,
    onUpdateSectionStatus: (LabSection, String) -> Unit,
    onPublishNotice: (String, String, String, onDone: () -> Unit) -> Unit,
    onToggleNotice: (LabNotice) -> Unit,
    onDeleteNotice: (LabNotice) -> Unit,
) {
    var subTab by rememberSaveable { mutableStateOf(0) } // 0=Students, 1=Bays, 2=Notices
    var studentSearch by rememberSaveable { mutableStateOf("") }
    var blockTarget by rememberSaveable { mutableStateOf<String?>(null) }
    var deleteNoticeTarget by rememberSaveable { mutableStateOf<String?>(null) }

    var noticeTitle by rememberSaveable { mutableStateOf("") }
    var noticeMessage by rememberSaveable { mutableStateOf("") }
    var noticeType by rememberSaveable { mutableStateOf("general") }

    val q = studentSearch.trim().lowercase()
    val filteredStudents = uiState.allStudents.filter {
        q.isBlank() ||
            it.name.lowercase().contains(q) ||
            it.email.lowercase().contains(q) ||
            it.phone.lowercase().contains(q)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CanvasBg)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        OfflineBanner(isOnline = uiState.isOnline)

        Text("Students, Bays & Notices", style = MaterialTheme.typography.headlineSmall)

        SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
            listOf("Students", "Lab Bays", "Notices").forEachIndexed { idx, label ->
                SegmentedButton(
                    selected = subTab == idx,
                    onClick = { subTab = idx },
                    shape = SegmentedButtonDefaults.itemShape(index = idx, count = 3),
                ) {
                    Text(label, fontSize = 12.sp)
                }
            }
        }

        when (subTab) {
            0 -> {
                OutlinedTextField(
                    value = studentSearch,
                    onValueChange = { studentSearch = it },
                    label = { Text("Search students by name, email, or phone") },
                    leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                filteredStudents.forEach { stu ->
                    InnoCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(stu.name, style = MaterialTheme.typography.titleMedium)
                                Text(stu.email, style = MaterialTheme.typography.bodySmall)
                                Text(
                                    text = "${stu.phone} · ${stu.totalVisits} visits (${stu.completedVisits} done)",
                                    style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                                )
                            }
                            val (tagText, tone) = when {
                                stu.isBlocked -> "Blocked" to BannerTone.ERROR
                                stu.hasOpenVisit -> "Inside Lab" to BannerTone.SUCCESS
                                else -> "Active" to BannerTone.INFO
                            }
                            StatusTag(label = tagText, tone = tone)
                        }
                        Spacer(modifier = Modifier.height(10.dp))
                        OutlinedButton(
                            onClick = { blockTarget = stu.id },
                            enabled = uiState.isOnline && !uiState.busy,
                            modifier = Modifier.fillMaxWidth(),
                            border = BorderStroke(1.dp, SlateBorder),
                        ) {
                            Icon(
                                imageVector = if (stu.isBlocked) Icons.Outlined.CheckCircleOutline else Icons.Outlined.Block,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp),
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(if (stu.isBlocked) "Unblock Student" else "Block Student")
                        }
                    }
                }
            }

            1 -> {
                uiState.sections.forEach { sec ->
                    InnoCard {
                        BayOccupancyRow(
                            name = sec.name,
                            status = sec.status,
                            occupiedSeats = uiState.occupiedSeatsForSection(sec),
                            totalSeats = sec.totalSeats,
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf("Open", "Maintenance", "Closed").forEach { st ->
                                FilterChip(
                                    selected = sec.status == st,
                                    onClick = { onUpdateSectionStatus(sec, st) },
                                    enabled = uiState.isOnline && !uiState.busy,
                                    label = { Text(st, fontSize = 12.sp) },
                                )
                            }
                        }
                    }
                }
            }

            2 -> {
                InnoCard {
                    Text("Publish Notice", style = MaterialTheme.typography.titleMedium)
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedTextField(
                        value = noticeTitle,
                        onValueChange = { noticeTitle = it },
                        label = { Text("Notice Title") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("general", "maintenance", "policy").forEach { typeOpt ->
                            FilterChip(
                                selected = noticeType == typeOpt,
                                onClick = { noticeType = typeOpt },
                                label = { Text(typeOpt.replaceFirstChar { it.uppercase() }) },
                            )
                        }
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedTextField(
                        value = noticeMessage,
                        onValueChange = { noticeMessage = it },
                        label = { Text("Message") },
                        minLines = 2,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Button(
                        onClick = {
                            onPublishNotice(noticeTitle, noticeMessage, noticeType) {
                                noticeTitle = ""
                                noticeMessage = ""
                            }
                        },
                        enabled = uiState.isOnline && !uiState.busy && noticeTitle.trim().length >= 2 && noticeMessage.trim().length >= 2,
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
                    ) {
                        Icon(Icons.Outlined.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Publish Notice")
                    }
                }

                uiState.notices.forEach { notice ->
                    InnoCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(notice.title, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                            StatusTag(
                                label = if (notice.active) "Active" else "Hidden",
                                tone = if (notice.active) BannerTone.SUCCESS else BannerTone.WARNING,
                            )
                        }
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(notice.message, style = MaterialTheme.typography.bodySmall)
                        Spacer(modifier = Modifier.height(8.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            TextButton(
                                onClick = { onToggleNotice(notice) },
                                enabled = uiState.isOnline && !uiState.busy,
                            ) {
                                Text(if (notice.active) "Hide Notice" else "Show Notice")
                            }
                            IconButton(
                                onClick = { deleteNoticeTarget = notice.id },
                                enabled = uiState.isOnline && !uiState.busy,
                            ) {
                                Icon(Icons.Outlined.DeleteOutline, contentDescription = "Delete notice", tint = SlateMuted)
                            }
                        }
                    }
                }
            }
        }
    }

    if (blockTarget != null) {
        val stu = uiState.allStudents.firstOrNull { it.id == blockTarget }
        if (stu != null) {
            ConfirmActionDialog(
                title = if (stu.isBlocked) "Unblock ${stu.name}?" else "Block ${stu.name}?",
                message = if (stu.isBlocked) {
                    "This will allow ${stu.name} to sign in and check into InnoLab again."
                } else {
                    "This will prevent ${stu.name} from signing in or checking into InnoLab."
                },
                confirmLabel = if (stu.isBlocked) "Unblock" else "Block",
                isDestructive = !stu.isBlocked,
                onConfirm = {
                    blockTarget = null
                    onToggleBlockStudent(stu)
                },
                onDismiss = { blockTarget = null },
            )
        }
    }

    if (deleteNoticeTarget != null) {
        val notice = uiState.notices.firstOrNull { it.id == deleteNoticeTarget }
        if (notice != null) {
            ConfirmActionDialog(
                title = "Delete Notice?",
                message = "Remove \"${notice.title}\" permanently?",
                confirmLabel = "Delete",
                isDestructive = true,
                onConfirm = {
                    deleteNoticeTarget = null
                    onDeleteNotice(notice)
                },
                onDismiss = { deleteNoticeTarget = null },
            )
        }
    }
}

@Composable
private fun DeskRegisterStudentDialog(
    onSubmit: (String, String, String) -> Unit,
    onDismiss: () -> Unit,
) {
    var name by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var phone by rememberSaveable { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Register Student at Desk", style = MaterialTheme.typography.titleLarge) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Creates the student account and sends a password setup email without signing you out.",
                    style = MaterialTheme.typography.bodySmall,
                )
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text("Full Name") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text("Email Address") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = phone,
                    onValueChange = { phone = it },
                    label = { Text("Phone Number (7–15 digits)") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        },
        confirmButton = {
            Button(
                onClick = { onSubmit(name, email, phone) },
                enabled = name.trim().length >= 2 && email.contains("@") && phone.filter { it.isDigit() }.length >= 7,
                colors = ButtonDefaults.buttonColors(containerColor = NavyPrimary),
            ) {
                Text("Register")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel")
            }
        },
    )
}
