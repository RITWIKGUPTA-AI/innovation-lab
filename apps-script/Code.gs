/**
 * InnoLab Standalone Google Apps Script — Two-Way Sync & Auto Check-Out
 *
 * Firebase Project : gen-lang-client-0885621755
 * Firestore DB     : ai-studio-innovationlab-6a4c080c-da68-475d-a2ec-955ddd7b5265
 *
 * Security notes:
 * - Store the GCP Service Account JSON (or SA_CLIENT_EMAIL + SA_PRIVATE_KEY) ONLY
 *   in Apps Script Project Settings -> Script Properties. Never paste keys here.
 * - Grant the service account ONLY the "Cloud Datastore User" (roles/datastore.user) role.
 * - This script is the ONLY automatic writer to the linked Google Spreadsheet.
 */

var FIREBASE_PROJECT_ID = 'gen-lang-client-0885621755';
var FIRESTORE_DB_ID = 'ai-studio-innovationlab-6a4c080c-da68-475d-a2ec-955ddd7b5265';
var FIRESTORE_DOC_ROOT =
  'projects/' + FIREBASE_PROJECT_ID + '/databases/' + FIRESTORE_DB_ID + '/documents';
var FIRESTORE_BASE_URL = 'https://firestore.googleapis.com/v1/' + FIRESTORE_DOC_ROOT;
var IST_TZ = 'Asia/Kolkata';

var PERMANENT_HEADERS = [
  'Student ID',
  'Full Name',
  'Email',
  'Phone',
  'Registered At (IST)',
  'Total Visits',
  'Completed Visits',
  'Current Status',
];

var DAILY_HEADERS = [
  'Log ID',
  'Date',
  'Student Name',
  'Email',
  'Phone',
  'Check-in Time (IST)',
  'Check-out Time (IST)',
  'Duration',
  'Lab Bay',
  'Purpose',
  'Status',
];

var PROP_SA_JSON = 'SA_JSON';
var PROP_SA_EMAIL = 'SA_CLIENT_EMAIL';
var PROP_SA_KEY = 'SA_PRIVATE_KEY';
var PROP_INITIAL_DONE = 'INITIAL_FULL_SYNC_DONE';
var PROP_USER_CURSOR = 'LAST_USER_SYNC_ISO';
var PROP_ATTENDANCE_CURSOR = 'LAST_ATTENDANCE_SYNC_ISO';
var PROP_PENDING_EDITS = 'PENDING_SHEET_EDITS_JSON';
var PROP_BASELINE_PREFIX = 'SYNC_BASELINE_V1_';
var PROP_BASELINE_COUNT = 'SYNC_BASELINE_V1_CHUNKS';
var PROP_LAST_AUTO_CHECKOUT_DATE = 'LAST_AUTO_CHECKOUT_DATE';
var PROP_ERROR_LOG = 'SYNC_ERROR_LOG_JSON';

/* ========================================================================== */
/* Entry Points (Run Manually or via Installable Triggers)                    */
/* ========================================================================== */

/**
 * Simple connection verification tool.
 * Checks Script Properties, OAuth token, Firestore settings/googleSheets,
 * Spreadsheet access, both tab names, and exact Row 1 headers.
 */
function testConnection() {
  var report = [];
  try {
    var token = getServiceAccountAccessToken_();
    report.push('1) Service Account OAuth token: OK');

    var sheetsCfg = loadSheetsConfigFromFirestore_(token);
    report.push(
      '2) Firestore settings/googleSheets: OK (Spreadsheet ID: ' +
        sheetsCfg.spreadsheetId +
        ', Tabs: "' +
        sheetsCfg.permanentSheetName +
        '" & "' +
        sheetsCfg.dailySheetName +
        '")'
    );

    var labCfg = loadAutoCheckOutConfigFromFirestore_(token);
    report.push(
      '3) Firestore settings/labConfig: OK (autoCheckOutEnabled=' +
        labCfg.autoCheckOutEnabled +
        ', autoCheckOutTimeIst="' +
        labCfg.autoCheckOutTimeIst +
        '")'
    );

    var ss = SpreadsheetApp.openById(sheetsCfg.spreadsheetId);
    report.push('4) Linked Spreadsheet opened: OK ("' + ss.getName() + '")');

    var permSheet = ss.getSheetByName(sheetsCfg.permanentSheetName);
    if (!permSheet) {
      throw new Error(
        'Tab "' + sheetsCfg.permanentSheetName + '" does not exist in "' + ss.getName() + '".'
      );
    }
    verifyHeadersOrThrow_(permSheet, PERMANENT_HEADERS, sheetsCfg.permanentSheetName);
    report.push('5) "' + sheetsCfg.permanentSheetName + '" headers verified: OK');

    var dailySheet = ss.getSheetByName(sheetsCfg.dailySheetName);
    if (!dailySheet) {
      throw new Error(
        'Tab "' + sheetsCfg.dailySheetName + '" does not exist in "' + ss.getName() + '".'
      );
    }
    verifyHeadersOrThrow_(dailySheet, DAILY_HEADERS, sheetsCfg.dailySheetName);
    report.push('6) "' + sheetsCfg.dailySheetName + '" headers verified: OK');

    Logger.log('SUCCESS — All checks passed:\n' + report.join('\n'));
    return 'OK';
  } catch (err) {
    var msg = formatErr_(err);
    recordErrorLog_('testConnection', msg);
    Logger.log('FAILED — Partial progress:\n' + report.join('\n') + '\nERROR: ' + msg);
    throw err;
  }
}

/**
 * Programmatically creates all 3 installable triggers for the currently linked Sheet:
 * 1) Installable onEdit trigger (onSheetEdit)
 * 2) 5-minute incremental sync + auto check-out (runPeriodicSync)
 * 3) Nightly full reconciliation at ~2:00 AM IST (runNightlyReconciliation)
 */
function setupTriggers() {
  var token = getServiceAccountAccessToken_();
  var sheetsCfg = loadSheetsConfigFromFirestore_(token);

  var managedHandlers = {
    onSheetEdit: true,
    runPeriodicSync: true,
    runNightlyReconciliation: true,
  };

  var existing = ScriptApp.getProjectTriggers();
  for (var i = 0; i < existing.length; i++) {
    if (managedHandlers[existing[i].getHandlerFunction()]) {
      ScriptApp.deleteTrigger(existing[i]);
    }
  }

  ScriptApp.newTrigger('onSheetEdit')
    .forSpreadsheet(sheetsCfg.spreadsheetId)
    .onEdit()
    .create();

  ScriptApp.newTrigger('runPeriodicSync')
    .timeBased()
    .everyMinutes(5)
    .create();

  ScriptApp.newTrigger('runNightlyReconciliation')
    .timeBased()
    .everyDays(1)
    .atHour(2)
    .inTimezone(IST_TZ)
    .create();

  Logger.log(
    'Installed 3 triggers for spreadsheet ' +
      sheetsCfg.spreadsheetId +
      ': onSheetEdit, runPeriodicSync (every 5m), runNightlyReconciliation (daily ~2 AM IST).'
  );
}

/**
 * Prints the last 20 logged errors stored in Script Properties.
 */
function viewSyncErrors() {
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty(PROP_ERROR_LOG);
  if (!raw) {
    Logger.log('No sync errors recorded.');
    return;
  }
  Logger.log(raw);
}

/**
 * Runs a one-time full initial sync immediately (safe to re-run manually).
 */
function runInitialFullSync() {
  return runWithLock_('runInitialFullSync', function () {
    return executeFullReconciliation_();
  });
}

/**
 * Time-driven periodic sync (recommended every 5 minutes).
 * Order: Verify headers -> Pull Sheet edits first -> Auto check-out -> Push Firestore deltas.
 */
function runPeriodicSync() {
  return runWithLock_('runPeriodicSync', function () {
    var props = PropertiesService.getScriptProperties();
    if (props.getProperty(PROP_INITIAL_DONE) !== 'true') {
      Logger.log('Initial full sync has not run yet. Executing full reconciliation first...');
      return executeFullReconciliation_();
    }

    var token = getServiceAccountAccessToken_();
    var sheetsCfg = loadSheetsConfigFromFirestore_(token);
    var ss = SpreadsheetApp.openById(sheetsCfg.spreadsheetId);
    var permSheet = getVerifiedSheetOrThrow_(ss, sheetsCfg.permanentSheetName, PERMANENT_HEADERS);
    var dailySheet = getVerifiedSheetOrThrow_(ss, sheetsCfg.dailySheetName, DAILY_HEADERS);

    // 1. Pull Sheet edits FIRST (never overwrite unsynced human edits)
    var pullResult = pullSheetEditsFirst_(token, permSheet, dailySheet);

    // 2. Auto check-out if admin schedule has been reached
    var autoRes = runAutoCheckOutIfDue_(token);

    // 3. Incremental push of changed Firestore records (where updatedAt > cursor)
    var pushRes = pushIncrementalFirestoreChanges_(
      token,
      permSheet,
      dailySheet,
      pullResult.protectedIds,
      autoRes.checkedOutLogIds,
      autoRes.checkedOutStudentIds
    );

    Logger.log(
      'runPeriodicSync OK | pulledFromSheet=' +
        pullResult.appliedCount +
        ', revertedInvalid=' +
        pullResult.revertedCount +
        ', autoCheckedOut=' +
        autoRes.checkedOutLogIds.length +
        ', pushedStudents=' +
        pushRes.upsertedStudents +
        ', pushedLogs=' +
        pushRes.upsertedLogs
    );
  });
}

/**
 * Nightly full reconciliation (catches legacy documents without updatedAt).
 * Still pulls Sheet edits first and never clears any tab.
 */
function runNightlyReconciliation() {
  return runWithLock_('runNightlyReconciliation', function () {
    return executeFullReconciliation_();
  });
}

/**
 * Installable onEdit trigger attached to the linked spreadsheet.
 * Validates Name, Phone, and Purpose; reverts protected columns or invalid edits.
 */
function onSheetEdit(e) {
  if (!e || !e.range) return;

  return runWithLock_('onSheetEdit', function () {
    var token = getServiceAccountAccessToken_();
    var sheetsCfg = loadSheetsConfigFromFirestore_(token);
    var sheet = e.range.getSheet();
    var ss = sheet.getParent();
    if (ss.getId() !== sheetsCfg.spreadsheetId) {
      return;
    }

    var sheetName = sheet.getName();
    var isPerm = sheetName === sheetsCfg.permanentSheetName;
    var isDaily = sheetName === sheetsCfg.dailySheetName;
    if (!isPerm && !isDaily) {
      return;
    }

    var expectedHeaders = isPerm ? PERMANENT_HEADERS : DAILY_HEADERS;
    verifyHeadersOrThrow_(sheet, expectedHeaders, sheetName);

    var startRow = e.range.getRow();
    var numRows = e.range.getNumRows();
    var startCol = e.range.getColumn();
    var numCols = e.range.getNumColumns();

    // Prevent editing Row 1 headers from silently breaking structure
    if (startRow === 1) {
      verifyHeadersOrThrow_(sheet, expectedHeaders, sheetName);
      if (numRows === 1) return;
      startRow = 2;
      numRows -= 1;
    }

    var baseline = loadBaselineMap_();
    var width = expectedHeaders.length;
    var rowRange = sheet.getRange(startRow, 1, numRows, width);
    var displayRows = rowRange.getDisplayValues();

    for (var r = 0; r < numRows; r++) {
      var rowNum = startRow + r;
      var rowValues = displayRows[r];
      var recordId = String(rowValues[0] || '').trim();
      if (!recordId) {
        continue;
      }

      if (isPerm) {
        handlePermanentRowEdit_(
          token,
          sheet,
          rowNum,
          rowValues,
          startCol,
          startCol + numCols - 1,
          baseline,
          numRows === 1 && numCols === 1 ? e.oldValue : undefined
        );
      } else {
        handleDailyRowEdit_(
          token,
          sheet,
          rowNum,
          rowValues,
          startCol,
          startCol + numCols - 1,
          baseline,
          numRows === 1 && numCols === 1 ? e.oldValue : undefined
        );
      }
    }

    saveBaselineMap_(baseline);
  });
}

/* ========================================================================== */
/* Core Sync Pipelines                                                        */
/* ========================================================================== */

function executeFullReconciliation_() {
  var token = getServiceAccountAccessToken_();
  var sheetsCfg = loadSheetsConfigFromFirestore_(token);
  var ss = SpreadsheetApp.openById(sheetsCfg.spreadsheetId);
  var permSheet = getVerifiedSheetOrThrow_(ss, sheetsCfg.permanentSheetName, PERMANENT_HEADERS);
  var dailySheet = getVerifiedSheetOrThrow_(ss, sheetsCfg.dailySheetName, DAILY_HEADERS);

  // 1. Pull any pending / modified Sheet edits FIRST
  var pullRes = pullSheetEditsFirst_(token, permSheet, dailySheet);

  // 2. Run auto check-out if due
  var autoRes = runAutoCheckOutIfDue_(token);

  // 3. Full paginated scan of users, attendance, and openVisits
  var nowIso = new Date().toISOString();
  var allUsers = listAllDocuments_(token, 'users');
  var allAttendance = listAllDocuments_(token, 'attendance');
  var allOpenVisits = listAllDocuments_(token, 'openVisits');

  var usersById = {};
  var visitTotalsByUid = {};
  var openVisitByUid = {};

  for (var o = 0; o < allOpenVisits.length; o++) {
    openVisitByUid[allOpenVisits[o].id] = true;
  }

  for (var a = 0; a < allAttendance.length; a++) {
    var logDoc = allAttendance[a];
    var uid = String(logDoc.fields.studentId || '').trim();
    if (!uid) continue;
    if (!visitTotalsByUid[uid]) {
      visitTotalsByUid[uid] = { total: 0, completed: 0, open: false };
    }
    visitTotalsByUid[uid].total += 1;
    if (logDoc.fields.checkOut) {
      visitTotalsByUid[uid].completed += 1;
    } else {
      visitTotalsByUid[uid].open = true;
    }
  }

  var studentRows = [];
  for (var u = 0; u < allUsers.length; u++) {
    var userDoc = allUsers[u];
    usersById[userDoc.id] = userDoc.fields;
    if (pullRes.protectedIds['P:' + userDoc.id]) {
      continue; // Never overwrite an unsynced or failed Sheet edit
    }
    var stats = visitTotalsByUid[userDoc.id] || { total: 0, completed: 0, open: false };
    var hasOpen = Boolean(openVisitByUid[userDoc.id] || stats.open);
    studentRows.push(buildPermanentRow_(userDoc.id, userDoc.fields, stats, hasOpen));
  }

  // Sort oldest-registered first for stable Permanent directory order
  studentRows.sort(function (x, y) {
    return String(x._createdAt || '').localeCompare(String(y._createdAt || ''));
  });

  var dailyRows = [];
  for (var i = 0; i < allAttendance.length; i++) {
    var attDoc = allAttendance[i];
    if (pullRes.protectedIds['D:' + attDoc.id]) {
      continue; // Never overwrite an unsynced or failed Sheet edit
    }
    var stuFields = usersById[attDoc.fields.studentId] || null;
    dailyRows.push(buildDailyRow_(attDoc.id, attDoc.fields, stuFields));
  }

  // Sort newest check-in first for appends
  dailyRows.sort(function (x, y) {
    return String(y._checkIn || '').localeCompare(String(x._checkIn || ''));
  });

  var permStats = upsertRowsById_(permSheet, PERMANENT_HEADERS, studentRows, [3]);
  var dailyStats = upsertRowsById_(dailySheet, DAILY_HEADERS, dailyRows, [4]);

  // Update baseline for every successfully synced row
  var baseline = loadBaselineMap_();
  for (var p = 0; p < studentRows.length; p++) {
    var sr = studentRows[p].values;
    baseline['P:' + sr[0]] = hashPair_(sr[1], sr[3]);
  }
  for (var d = 0; d < dailyRows.length; d++) {
    var dr = dailyRows[d].values;
    baseline['D:' + dr[0]] = hashString_(dr[9]);
  }
  saveBaselineMap_(baseline);

  var props = PropertiesService.getScriptProperties();
  props.setProperties({
    INITIAL_FULL_SYNC_DONE: 'true',
    LAST_USER_SYNC_ISO: nowIso,
    LAST_ATTENDANCE_SYNC_ISO: nowIso,
  });

  updateSheetsSyncMeta_(token, nowIso, true, true);

  Logger.log(
    'Full reconciliation OK | pulled=' +
      pullRes.appliedCount +
      ', reverted=' +
      pullRes.revertedCount +
      ', autoCheckedOut=' +
      autoRes.checkedOutLogIds.length +
      ', students(updated=' +
      permStats.updated +
      ', appended=' +
      permStats.appended +
      '), attendance(updated=' +
      dailyStats.updated +
      ', appended=' +
      dailyStats.appended +
      ')'
  );
}

function pushIncrementalFirestoreChanges_(
  token,
  permSheet,
  dailySheet,
  protectedIds,
  forcedLogIds,
  forcedStudentIds
) {
  var props = PropertiesService.getScriptProperties();
  var lastUserIso = props.getProperty(PROP_USER_CURSOR) || '1970-01-01T00:00:00.000Z';
  var lastAttIso = props.getProperty(PROP_ATTENDANCE_CURSOR) || '1970-01-01T00:00:00.000Z';

  // Overlap by 5 seconds to avoid missing writes sharing the boundary timestamp
  var userSince = shiftIsoSeconds_(lastUserIso, -5);
  var attSince = shiftIsoSeconds_(lastAttIso, -5);

  var changedUsers = queryUpdatedSince_(token, 'users', userSince, 250);
  var changedLogs = queryUpdatedSince_(token, 'attendance', attSince, 250);

  var usersMap = {};
  var affectedStudentIds = {};

  for (var i = 0; i < changedUsers.length; i++) {
    usersMap[changedUsers[i].id] = changedUsers[i].fields;
    affectedStudentIds[changedUsers[i].id] = true;
  }
  for (var f = 0; f < forcedStudentIds.length; f++) {
    affectedStudentIds[forcedStudentIds[f]] = true;
  }

  var logsMap = {};
  for (var j = 0; j < changedLogs.length; j++) {
    logsMap[changedLogs[j].id] = changedLogs[j].fields;
    if (changedLogs[j].fields.studentId) {
      affectedStudentIds[changedLogs[j].fields.studentId] = true;
    }
  }
  for (var l = 0; l < forcedLogIds.length; l++) {
    var lid = forcedLogIds[l];
    if (!logsMap[lid]) {
      var fetchedLog = getDocument_(token, 'attendance/' + lid);
      if (fetchedLog) {
        logsMap[lid] = fetchedLog.fields;
        if (fetchedLog.fields.studentId) {
          affectedStudentIds[fetchedLog.fields.studentId] = true;
        }
      }
    }
  }

  // Fetch missing user docs for affected students
  var affectedUids = Object.keys(affectedStudentIds);
  for (var k = 0; k < affectedUids.length; k++) {
    var uid = affectedUids[k];
    if (!usersMap[uid]) {
      var uDoc = getDocument_(token, 'users/' + uid);
      if (uDoc) {
        usersMap[uid] = uDoc.fields;
      }
    }
  }

  var studentRowsToUpsert = [];
  for (var m = 0; m < affectedUids.length; m++) {
    var studentId = affectedUids[m];
    if (protectedIds['P:' + studentId] || !usersMap[studentId]) {
      continue;
    }
    var stuStats = computeStudentVisitStats_(token, studentId);
    studentRowsToUpsert.push(
      buildPermanentRow_(studentId, usersMap[studentId], stuStats, stuStats.open)
    );
  }

  var dailyRowsToUpsert = [];
  var changedLogIds = Object.keys(logsMap);
  for (var n = 0; n < changedLogIds.length; n++) {
    var logId = changedLogIds[n];
    if (protectedIds['D:' + logId]) {
      continue;
    }
    var logFields = logsMap[logId];
    var stuFields = usersMap[logFields.studentId] || null;
    dailyRowsToUpsert.push(buildDailyRow_(logId, logFields, stuFields));
  }

  var permStats = { updated: 0, appended: 0 };
  if (studentRowsToUpsert.length > 0) {
    permStats = upsertRowsById_(permSheet, PERMANENT_HEADERS, studentRowsToUpsert, [3]);
  }

  var dailyStats = { updated: 0, appended: 0 };
  if (dailyRowsToUpsert.length > 0) {
    dailyRowsToUpsert.sort(function (x, y) {
      return String(y._checkIn || '').localeCompare(String(x._checkIn || ''));
    });
    dailyStats = upsertRowsById_(dailySheet, DAILY_HEADERS, dailyRowsToUpsert, [4]);
  }

  // Update baseline & cursors
  var baseline = loadBaselineMap_();
  for (var p = 0; p < studentRowsToUpsert.length; p++) {
    var sr = studentRowsToUpsert[p].values;
    baseline['P:' + sr[0]] = hashPair_(sr[1], sr[3]);
  }
  for (var d = 0; d < dailyRowsToUpsert.length; d++) {
    var dr = dailyRowsToUpsert[d].values;
    baseline['D:' + dr[0]] = hashString_(dr[9]);
  }
  saveBaselineMap_(baseline);

  var maxUserCursor = lastUserIso;
  for (var q = 0; q < changedUsers.length; q++) {
    var uTs = changedUsers[q].fields.updatedAt || changedUsers[q].fields.createdAt;
    if (uTs && uTs > maxUserCursor) maxUserCursor = uTs;
  }

  var maxAttCursor = lastAttIso;
  for (var r = 0; r < changedLogs.length; r++) {
    var aTs = changedLogs[r].fields.updatedAt || changedLogs[r].fields.createdAt;
    if (aTs && aTs > maxAttCursor) maxAttCursor = aTs;
  }

  props.setProperties({
    LAST_USER_SYNC_ISO: maxUserCursor,
    LAST_ATTENDANCE_SYNC_ISO: maxAttCursor,
  });

  if (permStats.updated + permStats.appended > 0 || dailyStats.updated + dailyStats.appended > 0) {
    updateSheetsSyncMeta_(
      token,
      new Date().toISOString(),
      permStats.updated + permStats.appended > 0,
      dailyStats.updated + dailyStats.appended > 0
    );
  }

  return {
    upsertedStudents: permStats.updated + permStats.appended,
    upsertedLogs: dailyStats.updated + dailyStats.appended,
  };
}

/* ========================================================================== */
/* Pull-First Sheet Validation & Firestore Sync Back                          */
/* ========================================================================== */

function pullSheetEditsFirst_(token, permSheet, dailySheet) {
  var protectedIds = {};
  var appliedCount = 0;
  var revertedCount = 0;
  var baseline = loadBaselineMap_();
  var props = PropertiesService.getScriptProperties();

  // Drain any pending edits recorded earlier if an edit failed transiently
  var pendingRaw = props.getProperty(PROP_PENDING_EDITS);
  var pendingQueue = [];
  if (pendingRaw) {
    try {
      pendingQueue = JSON.parse(pendingRaw) || [];
    } catch (e) {
      pendingQueue = [];
    }
  }

  // Scan Tab 1 (Permanent Students) editable columns (Name=col 2, Phone=col 4) vs baseline
  var permLastRow = permSheet.getLastRow();
  if (permLastRow > 1) {
    var permDisplay = permSheet.getRange(2, 1, permLastRow - 1, PERMANENT_HEADERS.length).getDisplayValues();
    for (var i = 0; i < permDisplay.length; i++) {
      var row = permDisplay[i];
      var studentId = String(row[0] || '').trim();
      if (!studentId) continue;

      var baseKey = 'P:' + studentId;
      var currentHash = hashPair_(row[1], row[3]);
      if (baseline[baseKey] && baseline[baseKey] !== currentHash) {
        var resP = applyPermanentSheetValuesToFirestore_(token, permSheet, i + 2, row, baseline);
        if (resP.status === 'applied') {
          appliedCount += 1;
        } else if (resP.status === 'reverted') {
          revertedCount += 1;
        } else {
          // Validation/transient error: protect row from being overwritten by Firestore push
          protectedIds[baseKey] = true;
        }
      }
    }
  }

  // Scan Tab 2 (Daily Attendance) editable column (Purpose=col 10) vs baseline
  var dailyLastRow = dailySheet.getLastRow();
  if (dailyLastRow > 1) {
    var dailyDisplay = dailySheet.getRange(2, 1, dailyLastRow - 1, DAILY_HEADERS.length).getDisplayValues();
    for (var j = 0; j < dailyDisplay.length; j++) {
      var dRow = dailyDisplay[j];
      var logId = String(dRow[0] || '').trim();
      if (!logId) continue;

      var dKey = 'D:' + logId;
      var currentPurposeHash = hashString_(dRow[9]);
      if (baseline[dKey] && baseline[dKey] !== currentPurposeHash) {
        var resD = applyDailySheetPurposeToFirestore_(token, dailySheet, j + 2, dRow, baseline);
        if (resD.status === 'applied') {
          appliedCount += 1;
        } else if (resD.status === 'reverted') {
          revertedCount += 1;
        } else {
          protectedIds[dKey] = true;
        }
      }
    }
  }

  if (pendingQueue.length > 0) {
    props.deleteProperty(PROP_PENDING_EDITS);
  }
  saveBaselineMap_(baseline);

  return {
    protectedIds: protectedIds,
    appliedCount: appliedCount,
    revertedCount: revertedCount,
  };
}

function handlePermanentRowEdit_(token, sheet, rowNum, rowValues, minCol, maxCol, baseline, singleOldVal) {
  var studentId = String(rowValues[0] || '').trim();
  if (!studentId) return;

  // Check if any protected column (1,3,5,6,7,8) was touched
  var touchedEditable = false;
  var touchedProtected = false;
  for (var col = minCol; col <= maxCol; col++) {
    if (col === 2 || col === 4) {
      touchedEditable = true;
    } else if (col <= PERMANENT_HEADERS.length) {
      touchedProtected = true;
    }
  }

  var existingUser = getDocument_(token, 'users/' + studentId);
  if (!existingUser) {
    recordErrorLog_('onSheetEdit', 'Student ID "' + studentId + '" was not found in Firestore; reverting row.');
    if (singleOldVal !== undefined && maxCol === minCol) {
      sheet.getRange(rowNum, minCol).setValue(singleOldVal);
    }
    return;
  }

  if (touchedProtected) {
    // Restore protected columns immediately from Firestore
    var stats = computeStudentVisitStats_(token, studentId);
    var canonical = buildPermanentRow_(studentId, existingUser.fields, stats, stats.open).values;
    for (var colIdx = 1; colIdx <= PERMANENT_HEADERS.length; colIdx++) {
      if (colIdx !== 2 && colIdx !== 4 && colIdx >= minCol && colIdx <= maxCol) {
        sheet.getRange(rowNum, colIdx).setValue(canonical[colIdx - 1]);
      }
    }
    recordErrorLog_(
      'onSheetEdit',
      'Protected column edit blocked on "' + sheet.getName() + '" row ' + rowNum + '. Only Full Name and Phone are editable.'
    );
  }

  if (touchedEditable) {
    applyPermanentSheetValuesToFirestore_(token, sheet, rowNum, rowValues, baseline, existingUser);
  }
}

function applyPermanentSheetValuesToFirestore_(token, sheet, rowNum, rowValues, baseline, optExistingUser) {
  var studentId = String(rowValues[0] || '').trim();
  var cleanName = cleanCellText_(rowValues[1]);
  var cleanPhone = cleanCellText_(rowValues[3]);

  var userDoc = optExistingUser || getDocument_(token, 'users/' + studentId);
  if (!userDoc) {
    recordErrorLog_('pullPermanentEdit', 'Student ID "' + studentId + '" not found in Firestore.');
    return { status: 'error' };
  }

  var oldName = String(userDoc.fields.name || '').trim();
  var oldPhone = String(userDoc.fields.phone || '').trim();

  // Validate Name (2..120 chars)
  if (cleanName.length < 2 || cleanName.length > 120) {
    sheet.getRange(rowNum, 2).setValue(oldName);
    sheet.getRange(rowNum, 2).setNote('Reverted: Full Name must be 2 to 120 characters.');
    recordErrorLog_('validateName', 'Rejected invalid Name "' + cleanName + '" for ' + studentId);
    return { status: 'reverted' };
  }

  // Validate Phone (7..30 chars, 7..15 digits)
  var newDigits = cleanPhone.replace(/\D/g, '');
  if (cleanPhone.length < 7 || cleanPhone.length > 30 || newDigits.length < 7 || newDigits.length > 15) {
    sheet.getRange(rowNum, 4).setNumberFormat('@').setValue(oldPhone);
    sheet.getRange(rowNum, 4).setNote('Reverted: Phone must contain 7 to 15 digits.');
    recordErrorLog_('validatePhone', 'Rejected invalid Phone "' + cleanPhone + '" for ' + studentId);
    return { status: 'reverted' };
  }

  if (cleanName === oldName && cleanPhone === oldPhone) {
    baseline['P:' + studentId] = hashPair_(cleanName, cleanPhone);
    return { status: 'unchanged' };
  }

  var oldDigits = oldPhone.replace(/\D/g, '');
  var writes = [];
  var nowIso = new Date().toISOString();

  if (newDigits !== oldDigits) {
    var existingIndex = getDocument_(token, 'phoneIndex/' + newDigits);
    if (existingIndex && existingIndex.fields.uid && existingIndex.fields.uid !== studentId) {
      sheet.getRange(rowNum, 4).setNumberFormat('@').setValue(oldPhone);
      sheet.getRange(rowNum, 4).setNote('Reverted: Phone number already belongs to another student.');
      recordErrorLog_('validatePhone', 'Duplicate phone "' + cleanPhone + '" blocked for ' + studentId);
      return { status: 'reverted' };
    }
    if (oldDigits) {
      writes.push({
        delete: FIRESTORE_DOC_ROOT + '/phoneIndex/' + oldDigits,
      });
    }
    writes.push({
      update: {
        name: FIRESTORE_DOC_ROOT + '/phoneIndex/' + newDigits,
        fields: {
          uid: { stringValue: studentId },
        },
      },
    });
  }

  writes.push({
    update: {
      name: FIRESTORE_DOC_ROOT + '/users/' + studentId,
      fields: {
        name: { stringValue: cleanName },
        phone: { stringValue: cleanPhone },
        updatedAt: { timestampValue: nowIso },
      },
    },
    updateMask: {
      fieldPaths: ['name', 'phone', 'updatedAt'],
    },
    currentDocument: { exists: true },
  });

  commitWrites_(token, writes);
  sheet.getRange(rowNum, 2).clearNote();
  sheet.getRange(rowNum, 4).setNumberFormat('@').clearNote();
  baseline['P:' + studentId] = hashPair_(cleanName, cleanPhone);
  return { status: 'applied' };
}

function handleDailyRowEdit_(token, sheet, rowNum, rowValues, minCol, maxCol, baseline, singleOldVal) {
  var logId = String(rowValues[0] || '').trim();
  if (!logId) return;

  var touchedEditable = minCol <= 10 && maxCol >= 10;
  var touchedProtected = false;
  for (var col = minCol; col <= maxCol; col++) {
    if (col !== 10 && col <= DAILY_HEADERS.length) {
      touchedProtected = true;
    }
  }

  var existingLog = getDocument_(token, 'attendance/' + logId);
  if (!existingLog) {
    recordErrorLog_('onSheetEdit', 'Log ID "' + logId + '" was not found in Firestore; reverting edit.');
    if (singleOldVal !== undefined && maxCol === minCol) {
      sheet.getRange(rowNum, minCol).setValue(singleOldVal);
    }
    return;
  }

  if (touchedProtected) {
    var stuDoc = existingLog.fields.studentId
      ? getDocument_(token, 'users/' + existingLog.fields.studentId)
      : null;
    var canonical = buildDailyRow_(logId, existingLog.fields, stuDoc ? stuDoc.fields : null).values;
    for (var colIdx = 1; colIdx <= DAILY_HEADERS.length; colIdx++) {
      if (colIdx !== 10 && colIdx >= minCol && colIdx <= maxCol) {
        sheet.getRange(rowNum, colIdx).setValue(canonical[colIdx - 1]);
      }
    }
    recordErrorLog_(
      'onSheetEdit',
      'Protected column edit blocked on "' + sheet.getName() + '" row ' + rowNum + '. Only Purpose is editable.'
    );
  }

  if (touchedEditable) {
    applyDailySheetPurposeToFirestore_(token, sheet, rowNum, rowValues, baseline, existingLog);
  }
}

function applyDailySheetPurposeToFirestore_(token, sheet, rowNum, rowValues, baseline, optExistingLog) {
  var logId = String(rowValues[0] || '').trim();
  var cleanPurpose = cleanCellText_(rowValues[9]);

  var logDoc = optExistingLog || getDocument_(token, 'attendance/' + logId);
  if (!logDoc) {
    recordErrorLog_('pullDailyEdit', 'Log ID "' + logId + '" not found in Firestore.');
    return { status: 'error' };
  }

  var oldPurpose = String(logDoc.fields.purpose || '').trim();
  if (cleanPurpose.length < 3 || cleanPurpose.length > 300) {
    sheet.getRange(rowNum, 10).setValue(oldPurpose);
    sheet.getRange(rowNum, 10).setNote('Reverted: Purpose must be 3 to 300 characters.');
    recordErrorLog_('validatePurpose', 'Rejected invalid Purpose for ' + logId);
    return { status: 'reverted' };
  }

  if (cleanPurpose === oldPurpose) {
    baseline['D:' + logId] = hashString_(cleanPurpose);
    return { status: 'unchanged' };
  }

  var nowIso = new Date().toISOString();
  commitWrites_(token, [
    {
      update: {
        name: FIRESTORE_DOC_ROOT + '/attendance/' + logId,
        fields: {
          purpose: { stringValue: cleanPurpose },
          updatedAt: { timestampValue: nowIso },
        },
      },
      updateMask: {
        fieldPaths: ['purpose', 'updatedAt'],
      },
      currentDocument: { exists: true },
    },
  ]);

  sheet.getRange(rowNum, 10).clearNote();
  baseline['D:' + logId] = hashString_(cleanPurpose);
  return { status: 'applied' };
}

/* ========================================================================== */
/* Auto Check-Out (Atomic attendance update + openVisits delete)              */
/* ========================================================================== */

function runAutoCheckOutIfDue_(token) {
  var cfg = loadAutoCheckOutConfigFromFirestore_(token);
  if (!cfg.autoCheckOutEnabled) {
    return { checkedOutLogIds: [], checkedOutStudentIds: [] };
  }

  var now = new Date();
  var todayIst = Utilities.formatDate(now, IST_TZ, 'yyyy-MM-dd');
  var currentHmIst = Utilities.formatDate(now, IST_TZ, 'HH:mm');
  var nowIso = now.toISOString();

  var openVisits = listAllDocuments_(token, 'openVisits');
  if (openVisits.length === 0) {
    return { checkedOutLogIds: [], checkedOutStudentIds: [] };
  }

  var checkedOutLogIds = [];
  var checkedOutStudentIds = [];

  for (var i = 0; i < openVisits.length; i++) {
    var ov = openVisits[i];
    var studentUid = ov.id;
    var logId = String(ov.fields.logId || '').trim();
    var checkInIso = String(ov.fields.checkIn || '').trim();
    if (!logId || !checkInIso) continue;

    var checkInDateObj = new Date(checkInIso);
    var checkInDateIst = Utilities.formatDate(checkInDateObj, IST_TZ, 'yyyy-MM-dd');
    var checkInHmIst = Utilities.formatDate(checkInDateObj, IST_TZ, 'HH:mm');

    var isPreviousDayOpen = checkInDateIst < todayIst;
    var isPastTodayCutoff =
      checkInDateIst === todayIst &&
      currentHmIst >= cfg.autoCheckOutTimeIst &&
      checkInHmIst <= cfg.autoCheckOutTimeIst;

    if (!isPreviousDayOpen && !isPastTodayCutoff) {
      continue;
    }

    // Atomic commit: update attendance/{logId} + delete openVisits/{studentUid} together
    commitWrites_(token, [
      {
        update: {
          name: FIRESTORE_DOC_ROOT + '/attendance/' + logId,
          fields: {
            checkOut: { timestampValue: nowIso },
            checkOutMethod: { stringValue: 'Auto' },
            updatedAt: { timestampValue: nowIso },
          },
        },
        updateMask: {
          fieldPaths: ['checkOut', 'checkOutMethod', 'updatedAt'],
        },
        currentDocument: { exists: true },
      },
      {
        delete: FIRESTORE_DOC_ROOT + '/openVisits/' + studentUid,
      },
    ]);

    checkedOutLogIds.push(logId);
    checkedOutStudentIds.push(studentUid);
  }

  if (checkedOutLogIds.length > 0) {
    PropertiesService.getScriptProperties().setProperty(PROP_LAST_AUTO_CHECKOUT_DATE, todayIst);
    Logger.log('Auto checked out ' + checkedOutLogIds.length + ' open visit(s).');
  }

  return {
    checkedOutLogIds: checkedOutLogIds,
    checkedOutStudentIds: checkedOutStudentIds,
  };
}

/* ========================================================================== */
/* Google Sheet Upsert & Strict Header Verification                           */
/* ========================================================================== */

function getVerifiedSheetOrThrow_(ss, sheetName, expectedHeaders) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    throw new Error('Required tab "' + sheetName + '" was not found in Google Sheets.');
  }
  verifyHeadersOrThrow_(sheet, expectedHeaders, sheetName);
  return sheet;
}

function verifyHeadersOrThrow_(sheet, expectedHeaders, sheetName) {
  if (sheet.getLastRow() === 0 || sheet.getLastColumn() < expectedHeaders.length) {
    throw new Error(
      'Header mismatch on "' +
        sheetName +
        '": Row 1 does not contain all ' +
        expectedHeaders.length +
        ' expected headers (' +
        expectedHeaders.join(' | ') +
        ').'
    );
  }
  var row1 = sheet.getRange(1, 1, 1, expectedHeaders.length).getDisplayValues()[0];
  for (var i = 0; i < expectedHeaders.length; i++) {
    var actual = String(row1[i] || '').trim();
    if (actual !== expectedHeaders[i]) {
      throw new Error(
        'Header mismatch on "' +
          sheetName +
          '" at column ' +
          (i + 1) +
          ': expected "' +
          expectedHeaders[i] +
          '" but found "' +
          actual +
          '". Sync stopped to prevent corrupting the sheet.'
      );
    }
  }
}

/**
 * Upserts rows by Column A ID (Student ID or Log ID) without EVER clearing a tab.
 */
function upsertRowsById_(sheet, headers, rowEntries, plainTextColIndices) {
  if (rowEntries.length === 0) {
    return { updated: 0, appended: 0 };
  }

  var width = headers.length;
  var lastRow = sheet.getLastRow();
  var idToRowNum = {};

  if (lastRow > 1) {
    var idCells = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
    for (var i = 0; i < idCells.length; i++) {
      var existingId = String(idCells[i][0] || '').trim();
      if (existingId && !idToRowNum[existingId]) {
        idToRowNum[existingId] = i + 2;
      }
    }
  }

  var updated = 0;
  var appends = [];

  for (var j = 0; j < rowEntries.length; j++) {
    var rowValues = rowEntries[j].values;
    var rowId = String(rowValues[0] || '').trim();
    if (!rowId) continue;

    var targetRow = idToRowNum[rowId];
    if (typeof targetRow === 'number' && targetRow >= 2) {
      var range = sheet.getRange(targetRow, 1, 1, width);
      formatTextCols_(sheet, targetRow, 1, plainTextColIndices);
      range.setValues([rowValues]);
      updated += 1;
    } else if (!targetRow) {
      idToRowNum[rowId] = -1; // Guard against duplicates within same batch
      appends.push(rowValues);
    }
  }

  if (appends.length > 0) {
    var appendStart = Math.max(sheet.getLastRow() + 1, 2);
    formatTextCols_(sheet, appendStart, appends.length, plainTextColIndices);
    sheet.getRange(appendStart, 1, appends.length, width).setValues(appends);
  }

  return { updated: updated, appended: appends.length };
}

function formatTextCols_(sheet, startRow, numRows, colIndices1Based) {
  if (!colIndices1Based || numRows <= 0) return;
  for (var i = 0; i < colIndices1Based.length; i++) {
    sheet.getRange(startRow, colIndices1Based[i], numRows, 1).setNumberFormat('@');
  }
}

/* ========================================================================== */
/* Row Formatters (Exact Match with InnoLab Web App Columns & IST Times)      */
/* ========================================================================== */

function buildPermanentRow_(uid, userFields, stats, hasOpenVisit) {
  var statusLabel =
    String(userFields.status || 'active') === 'blocked'
      ? 'Blocked'
      : hasOpenVisit
      ? 'Checked-in'
      : 'Active';

  return {
    _createdAt: String(userFields.createdAt || ''),
    values: [
      uid,
      sanitizeFormulaCell_(userFields.name || 'Student'),
      sanitizeFormulaCell_(userFields.email || ''),
      String(userFields.phone || ''),
      formatIstDateTime12h_(userFields.createdAt),
      Number(stats.total || 0),
      Number(stats.completed || 0),
      statusLabel,
    ],
  };
}

function buildDailyRow_(logId, logFields, optUserFields) {
  var checkInIso = String(logFields.checkIn || '');
  var checkOutIso = logFields.checkOut ? String(logFields.checkOut) : '';
  var dateStr = String(logFields.logDate || '').trim();
  if (!dateStr && checkInIso) {
    dateStr = Utilities.formatDate(new Date(checkInIso), IST_TZ, 'yyyy-MM-dd');
  }

  var studentName = (optUserFields && optUserFields.name) || logFields.studentName || 'Unknown Student';
  var studentEmail = (optUserFields && optUserFields.email) || logFields.studentEmail || '';
  var studentPhone = (optUserFields && optUserFields.phone) || '';

  var checkInLabel = checkInIso ? formatIstTime12h_(checkInIso) + ' IST' : '';
  var checkOutLabel = checkOutIso ? formatIstTime12h_(checkOutIso) + ' IST' : '';
  var durationLabel = formatDurationLabel_(checkInIso, checkOutIso);
  var bayName = logFields.sectionName || inferBayLabel_(logFields.purpose || '');

  var statusLabel = 'Checked-in';
  if (checkOutIso) {
    statusLabel = String(logFields.checkOutMethod || '') === 'Auto' ? 'Auto' : 'Checked-out';
  }

  return {
    _checkIn: checkInIso,
    values: [
      logId,
      dateStr,
      sanitizeFormulaCell_(studentName),
      sanitizeFormulaCell_(studentEmail),
      String(studentPhone),
      checkInLabel,
      checkOutLabel,
      durationLabel,
      sanitizeFormulaCell_(bayName),
      sanitizeFormulaCell_(logFields.purpose || ''),
      statusLabel,
    ],
  };
}

function formatIstTime12h_(isoStr) {
  if (!isoStr) return '';
  var d = new Date(isoStr);
  if (isNaN(d.getTime())) return String(isoStr);
  return Utilities.formatDate(d, IST_TZ, 'hh:mm a').toUpperCase();
}

function formatIstDateTime12h_(isoStr) {
  if (!isoStr) return '';
  var d = new Date(isoStr);
  if (isNaN(d.getTime())) return '';
  return Utilities.formatDate(d, IST_TZ, 'dd MMM yyyy, hh:mm a').replace(/\b(am|pm)\b/i, function (m) {
    return m.toUpperCase();
  }) + ' IST';
}

function formatDurationLabel_(checkInIso, checkOutIso) {
  if (!checkInIso) return '';
  var start = new Date(checkInIso);
  if (isNaN(start.getTime())) return '';
  var end = checkOutIso ? new Date(checkOutIso) : new Date();
  var mins = Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
  if (mins < 60) return mins + 'm';
  var hrs = Math.floor(mins / 60);
  var rem = mins % 60;
  return rem === 0 ? hrs + 'h' : hrs + 'h ' + rem + 'm';
}

function inferBayLabel_(purpose) {
  var lower = String(purpose || '').toLowerCase();
  if (lower.indexOf('drone') !== -1 || lower.indexOf('uav') !== -1) return 'Drone Flight Cage';
  if (lower.indexOf('ai') !== -1 || lower.indexOf('gpu') !== -1 || lower.indexOf('vision') !== -1) {
    return 'AI Compute Lab';
  }
  if (lower.indexOf('robot') !== -1 || lower.indexOf('solder') !== -1 || lower.indexOf('pcb') !== -1) {
    return 'Robotics Bay';
  }
  return 'General Lab';
}

/* ========================================================================== */
/* Firestore REST API Helpers & OAuth2 Service Account JWT                    */
/* ========================================================================== */

function getServiceAccountAccessToken_() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('SA_ACCESS_TOKEN');
  if (cached) return cached;

  var creds = loadServiceAccountCredentials_();
  var nowSec = Math.floor(Date.now() / 1000);
  var header = { alg: 'RS256', typ: 'JWT' };
  var claimSet = {
    iss: creds.clientEmail,
    scope: 'https://www.googleapis.com/auth/datastore',
    aud: 'https://oauth2.googleapis.com/token',
    exp: nowSec + 3600,
    iat: nowSec,
  };

  var signingInput =
    base64UrlEncode_(JSON.stringify(header)) + '.' + base64UrlEncode_(JSON.stringify(claimSet));
  var sigBytes = Utilities.computeRsaSha256Signature(signingInput, creds.privateKey);
  var jwt = signingInput + '.' + base64UrlEncodeBytes_(sigBytes);

  var resp = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post',
    payload: {
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    },
    muteHttpExceptions: true,
  });

  var code = resp.getResponseCode();
  var body = JSON.parse(resp.getContentText() || '{}');
  if (code < 200 || code >= 300 || !body.access_token) {
    throw new Error(
      'Failed to obtain Service Account OAuth token (' +
        code +
        '): ' +
        (body.error_description || body.error || resp.getContentText())
    );
  }

  cache.put('SA_ACCESS_TOKEN', body.access_token, 3000);
  return body.access_token;
}

function loadServiceAccountCredentials_() {
  var props = PropertiesService.getScriptProperties();
  var rawJson = props.getProperty(PROP_SA_JSON);
  if (rawJson) {
    var parsed = JSON.parse(rawJson);
    if (!parsed.client_email || !parsed.private_key) {
      throw new Error('Script Property SA_JSON is missing client_email or private_key.');
    }
    return {
      clientEmail: String(parsed.client_email).trim(),
      privateKey: String(parsed.private_key).replace(/\\n/g, '\n'),
    };
  }

  var email = props.getProperty(PROP_SA_EMAIL);
  var key = props.getProperty(PROP_SA_KEY);
  if (!email || !key) {
    throw new Error(
      'Missing Service Account credentials in Script Properties. Add SA_JSON (or SA_CLIENT_EMAIL and SA_PRIVATE_KEY) in Project Settings -> Script Properties.'
    );
  }
  return {
    clientEmail: String(email).trim(),
    privateKey: String(key).replace(/\\n/g, '\n'),
  };
}

function loadSheetsConfigFromFirestore_(token) {
  var doc = getDocument_(token, 'settings/googleSheets');
  if (!doc || !doc.fields || !doc.fields.spreadsheetId) {
    throw new Error(
      'No spreadsheet linked in Firestore settings/googleSheets. Link a Google Sheet in Admin -> Google Sheets first.'
    );
  }
  return {
    spreadsheetId: String(doc.fields.spreadsheetId).trim(),
    permanentSheetName: String(doc.fields.permanentSheetName || 'Permanent Students').trim(),
    dailySheetName: String(doc.fields.dailySheetName || 'Daily Attendance').trim(),
  };
}

function updateSheetsSyncMeta_(token, isoNow, updatedPerm, updatedDaily) {
  try {
    var fields = {
      lastSyncedBy: { stringValue: 'Apps Script Auto-Sync' },
      updatedAt: { timestampValue: isoNow },
    };
    var fieldPaths = ['lastSyncedBy', 'updatedAt'];
    if (updatedPerm) {
      fields.lastPermanentSyncAt = { stringValue: isoNow };
      fieldPaths.push('lastPermanentSyncAt');
    }
    if (updatedDaily) {
      fields.lastDailySyncAt = { stringValue: isoNow };
      fieldPaths.push('lastDailySyncAt');
    }
    commitWrites_(token, [
      {
        update: {
          name: FIRESTORE_DOC_ROOT + '/settings/googleSheets',
          fields: fields,
        },
        updateMask: { fieldPaths: fieldPaths },
        currentDocument: { exists: true },
      },
    ]);
  } catch (e) {
    // Non-fatal metadata update
  }
}

function loadAutoCheckOutConfigFromFirestore_(token) {
  var cfgDoc = getDocument_(token, 'settings/labConfig');
  var fields = (cfgDoc && cfgDoc.fields) || {};
  return {
    autoCheckOutEnabled: Boolean(fields.autoCheckOutEnabled === true),
    autoCheckOutTimeIst: /^\d{2}:\d{2}$/.test(String(fields.autoCheckOutTimeIst || ''))
      ? String(fields.autoCheckOutTimeIst)
      : '20:00',
  };
}

function getDocument_(token, relativePath) {
  var resp = firestoreFetch_(token, FIRESTORE_BASE_URL + '/' + relativePath, 'get');
  if (resp.code === 404) return null;
  if (resp.code < 200 || resp.code >= 300) {
    throw new Error('Firestore GET ' + relativePath + ' failed (' + resp.code + '): ' + resp.raw);
  }
  return parseFirestoreDocument_(resp.json);
}

function listAllDocuments_(token, collectionId) {
  var results = [];
  var pageToken = '';
  do {
    var url = FIRESTORE_BASE_URL + '/' + collectionId + '?pageSize=250';
    if (pageToken) {
      url += '&pageToken=' + encodeURIComponent(pageToken);
    }
    var resp = firestoreFetch_(token, url, 'get');
    if (resp.code < 200 || resp.code >= 300) {
      throw new Error('Firestore LIST ' + collectionId + ' failed (' + resp.code + '): ' + resp.raw);
    }
    var docs = (resp.json && resp.json.documents) || [];
    for (var i = 0; i < docs.length; i++) {
      results.push(parseFirestoreDocument_(docs[i]));
    }
    pageToken = (resp.json && resp.json.nextPageToken) || '';
  } while (pageToken);

  return results;
}

function queryUpdatedSince_(token, collectionId, isoTimestamp, maxRows) {
  var payload = {
    structuredQuery: {
      from: [{ collectionId: collectionId }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'updatedAt' },
          op: 'GREATER_THAN',
          value: { timestampValue: isoTimestamp },
        },
      },
      orderBy: [{ field: { fieldPath: 'updatedAt' }, direction: 'ASCENDING' }],
      limit: maxRows || 250,
    },
  };
  return runStructuredQuery_(token, payload);
}

function computeStudentVisitStats_(token, studentId) {
  var payload = {
    structuredQuery: {
      from: [{ collectionId: 'attendance' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'studentId' },
          op: 'EQUAL',
          value: { stringValue: studentId },
        },
      },
      limit: 1000,
    },
  };
  var logs = runStructuredQuery_(token, payload);
  var total = logs.length;
  var completed = 0;
  var open = false;
  for (var i = 0; i < logs.length; i++) {
    if (logs[i].fields.checkOut) {
      completed += 1;
    } else {
      open = true;
    }
  }
  return { total: total, completed: completed, open: open };
}

function runStructuredQuery_(token, queryPayload) {
  var resp = firestoreFetch_(token, FIRESTORE_BASE_URL + ':runQuery', 'post', queryPayload);
  if (resp.code < 200 || resp.code >= 300) {
    throw new Error('Firestore runQuery failed (' + resp.code + '): ' + resp.raw);
  }
  var out = [];
  var items = Array.isArray(resp.json) ? resp.json : [];
  for (var i = 0; i < items.length; i++) {
    if (items[i].document) {
      out.push(parseFirestoreDocument_(items[i].document));
    }
  }
  return out;
}

function commitWrites_(token, writes) {
  if (!writes || writes.length === 0) return;
  var resp = firestoreFetch_(token, FIRESTORE_BASE_URL + ':commit', 'post', { writes: writes });
  if (resp.code < 200 || resp.code >= 300) {
    throw new Error('Firestore commit failed (' + resp.code + '): ' + resp.raw);
  }
  return resp.json;
}

function firestoreFetch_(token, url, method, optPayload) {
  var options = {
    method: method,
    headers: { Authorization: 'Bearer ' + token },
    contentType: 'application/json',
    muteHttpExceptions: true,
  };
  if (optPayload !== undefined) {
    options.payload = JSON.stringify(optPayload);
  }
  var resp = UrlFetchApp.fetch(url, options);
  var raw = resp.getContentText() || '';
  var parsed = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch (e) {
    parsed = null;
  }
  return {
    code: resp.getResponseCode(),
    raw: raw,
    json: parsed,
  };
}

function parseFirestoreDocument_(docObj) {
  var nameParts = String(docObj.name || '').split('/');
  var id = nameParts[nameParts.length - 1] || '';
  var fieldsOut = {};
  var rawFields = docObj.fields || {};
  var keys = Object.keys(rawFields);
  for (var i = 0; i < keys.length; i++) {
    fieldsOut[keys[i]] = unwrapFirestoreValue_(rawFields[keys[i]]);
  }
  return { id: id, fields: fieldsOut };
}

function unwrapFirestoreValue_(valObj) {
  if (!valObj) return null;
  if ('nullValue' in valObj) return null;
  if ('stringValue' in valObj) return valObj.stringValue;
  if ('booleanValue' in valObj) return Boolean(valObj.booleanValue);
  if ('integerValue' in valObj) return Number(valObj.integerValue);
  if ('doubleValue' in valObj) return Number(valObj.doubleValue);
  if ('timestampValue' in valObj) return valObj.timestampValue;
  if ('arrayValue' in valObj) {
    var arr = (valObj.arrayValue && valObj.arrayValue.values) || [];
    return arr.map(unwrapFirestoreValue_);
  }
  if ('mapValue' in valObj) {
    var mapOut = {};
    var mf = (valObj.mapValue && valObj.mapValue.fields) || {};
    var mk = Object.keys(mf);
    for (var i = 0; i < mk.length; i++) {
      mapOut[mk[i]] = unwrapFirestoreValue_(mf[mk[i]]);
    }
    return mapOut;
  }
  return null;
}

/* ========================================================================== */
/* Baseline Store, Lock Wrapper, Sanitization & Logging                       */
/* ========================================================================== */

function runWithLock_(label, fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    recordErrorLog_(label, 'Skipped run because another sync is still holding the script lock.');
    return;
  }
  try {
    return fn();
  } catch (err) {
    var msg = formatErr_(err);
    recordErrorLog_(label, msg);
    Logger.log('[' + label + '] ERROR: ' + msg);
    throw err;
  } finally {
    lock.releaseLock();
  }
}

function loadBaselineMap_() {
  var props = PropertiesService.getScriptProperties();
  var count = Number(props.getProperty(PROP_BASELINE_COUNT) || '0');
  if (!count) return {};
  var joined = '';
  for (var i = 0; i < count; i++) {
    joined += props.getProperty(PROP_BASELINE_PREFIX + i) || '';
  }
  if (!joined) return {};
  try {
    return JSON.parse(joined) || {};
  } catch (e) {
    return {};
  }
}

function saveBaselineMap_(map) {
  var props = PropertiesService.getScriptProperties();
  var serialized = JSON.stringify(map);
  var chunkSize = 8000; // Safe margin below 9 KB per Script Property value
  var newCount = Math.ceil(serialized.length / chunkSize) || 1;
  var prevCount = Number(props.getProperty(PROP_BASELINE_COUNT) || '0');

  var toSet = {};
  for (var i = 0; i < newCount; i++) {
    toSet[PROP_BASELINE_PREFIX + i] = serialized.slice(i * chunkSize, (i + 1) * chunkSize);
  }
  toSet[PROP_BASELINE_COUNT] = String(newCount);
  props.setProperties(toSet);

  for (var j = newCount; j < prevCount; j++) {
    props.deleteProperty(PROP_BASELINE_PREFIX + j);
  }
}

function recordErrorLog_(source, message) {
  try {
    var props = PropertiesService.getScriptProperties();
    var list = [];
    var existing = props.getProperty(PROP_ERROR_LOG);
    if (existing) {
      list = JSON.parse(existing) || [];
    }
    list.unshift({
      atIst: Utilities.formatDate(new Date(), IST_TZ, 'yyyy-MM-dd HH:mm:ss'),
      source: source,
      message: String(message || '').slice(0, 400),
    });
    if (list.length > 20) list = list.slice(0, 20);
    props.setProperty(PROP_ERROR_LOG, JSON.stringify(list));
  } catch (e) {
    // Ignore logging errors
  }
}

function sanitizeFormulaCell_(val) {
  var str = String(val === null || val === undefined ? '' : val);
  return /^[=+\-@\t\r]/.test(str) ? "'" + str : str;
}

function cleanCellText_(val) {
  var s = String(val === null || val === undefined ? '' : val).trim();
  if (s.charAt(0) === "'" && s.length > 1) {
    s = s.slice(1).trim();
  }
  return s;
}

function hashPair_(a, b) {
  return hashString_(cleanCellText_(a) + '\u0001' + cleanCellText_(b));
}

function hashString_(str) {
  var s = cleanCellText_(str);
  var h = 2166136261;
  for (var i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function shiftIsoSeconds_(isoStr, deltaSeconds) {
  var ms = Date.parse(isoStr);
  if (isNaN(ms)) return '1970-01-01T00:00:00.000Z';
  return new Date(Math.max(0, ms + deltaSeconds * 1000)).toISOString();
}

function base64UrlEncode_(text) {
  return Utilities.base64EncodeWebSafe(text, Utilities.Charset.UTF_8).replace(/=+$/, '');
}

function base64UrlEncodeBytes_(bytes) {
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
}

function formatErr_(err) {
  if (!err) return 'Unknown error';
  return err.message ? err.message : String(err);
}
