import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Database,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Loader2,
  LogOut,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
  Table2,
  Unlink,
  Users,
  X,
} from 'lucide-react';
import { AdminLayout } from '../../components/layouts/AdminLayout';
import { GoogleSignInButton } from '../../components/common/GoogleSignInButton';
import { useLab } from '../../context/LabContext';
import {
  clearGoogleSheetsConfig,
  fetchGoogleSheetsConfig,
  saveGoogleSheetsConfig,
} from '../../lib/db';
import {
  DAILY_SHEET_DEFAULT_NAME,
  PERMANENT_SHEET_DEFAULT_NAME,
  SheetsApiError,
  SpreadsheetMetadata,
  createTwoSheetSpreadsheet,
  ensureTwoTabsExist,
  extractSpreadsheetId,
  getSpreadsheetMetadata,
  readSheetRows,
  syncDailyAttendanceSheet,
  syncPermanentStudentsSheet,
} from '../../lib/googleSheetsApi';
import {
  clearSheetsAccessToken,
  initWorkspaceAuth,
  signInWithGoogleSheets,
  signOutGoogleSheets,
} from '../../lib/googleSheetsAuth';
import { GoogleSheetsConfig } from '../../types/lab';
import { formatIstDateTime12h, getTodayIsoDate } from '../../utils/dates';

type ActiveSheetTab = 'permanent' | 'daily';
type DailySyncScope = 'all' | 'date';

interface PendingConfirmation {
  title: string;
  description: string;
  details: string[];
  confirmLabel: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => Promise<void>;
}

export const GoogleSheetsPage: React.FC = () => {
  const { students, bookings, authUser, showToast, refreshAllData } = useLab();

  // Google Workspace OAuth state (in-memory access token only)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Firebase-persisted spreadsheet link
  const [configLoading, setConfigLoading] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);
  const [sheetsConfig, setSheetsConfig] = useState<GoogleSheetsConfig | null>(null);
  const [spreadsheetMeta, setSpreadsheetMeta] = useState<SpreadsheetMetadata | null>(null);

  // Create new spreadsheet form
  const [newTitle, setNewTitle] = useState('InnoLab — Student & Daily Attendance');
  const [newPermanentTab, setNewPermanentTab] = useState(PERMANENT_SHEET_DEFAULT_NAME);
  const [newDailyTab, setNewDailyTab] = useState(DAILY_SHEET_DEFAULT_NAME);

  // Link existing spreadsheet form
  const [existingUrlInput, setExistingUrlInput] = useState('');
  const [inspectedMeta, setInspectedMeta] = useState<SpreadsheetMetadata | null>(null);
  const [inspectingExisting, setInspectingExisting] = useState(false);
  const [linkPermanentTab, setLinkPermanentTab] = useState(PERMANENT_SHEET_DEFAULT_NAME);
  const [linkDailyTab, setLinkDailyTab] = useState(DAILY_SHEET_DEFAULT_NAME);

  // Live Google Sheets preview & sync state
  const [activeTab, setActiveTab] = useState<ActiveSheetTab>('permanent');
  const [dailyScope, setDailyScope] = useState<DailySyncScope>('all');
  const [targetDate, setTargetDate] = useState<string>(getTodayIsoDate());
  const [sheetLoading, setSheetLoading] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [permanentRows, setPermanentRows] = useState<string[][]>([]);
  const [dailyRows, setDailyRows] = useState<string[][]>([]);
  const [syncBusy, setSyncBusy] = useState(false);

  // Mandatory confirmation dialog state
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);

  useEffect(() => {
    const unsubscribe = initWorkspaceAuth(
      (signedInUser, token) => {
        setGoogleUser(signedInUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setGoogleUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleApiError = useCallback((err: unknown, fallback: string): string => {
    if (err instanceof SheetsApiError && err.status === 401) {
      clearSheetsAccessToken();
      setAccessToken(null);
      setNeedsAuth(true);
      setAuthNotice('Your Google Sheets session expired. Please sign in with Google again.');
      return 'Google Sheets session expired. Please reconnect.';
    }
    if (err instanceof Error && err.message) return err.message;
    return fallback;
  }, []);

  const loadLiveSheets = useCallback(
    async (token: string, cfg: GoogleSheetsConfig) => {
      setSheetLoading(true);
      setSheetError(null);
      try {
        const meta = await getSpreadsheetMetadata(token, cfg.spreadsheetId);
        setSpreadsheetMeta(meta);

        const availableTitles = new Set(meta.sheets.map((s) => s.title));
        const permPromise = availableTitles.has(cfg.permanentSheetName)
          ? readSheetRows(token, cfg.spreadsheetId, cfg.permanentSheetName)
          : Promise.resolve<string[][]>([]);
        const dailyPromise = availableTitles.has(cfg.dailySheetName)
          ? readSheetRows(token, cfg.spreadsheetId, cfg.dailySheetName)
          : Promise.resolve<string[][]>([]);

        const [permValues, dailyValues] = await Promise.all([permPromise, dailyPromise]);
        setPermanentRows(permValues);
        setDailyRows(dailyValues);
      } catch (err) {
        const msg = handleApiError(err, 'Could not read Google Sheet data.');
        setSheetError(msg);
      } finally {
        setSheetLoading(false);
      }
    },
    [handleApiError]
  );

  const loadSavedConfigAndSheets = useCallback(
    async (token: string) => {
      setConfigLoading(true);
      setConfigError(null);
      const res = await fetchGoogleSheetsConfig();
      setConfigLoading(false);

      if (res.error) {
        setConfigError(res.error);
        return;
      }

      setSheetsConfig(res.data);
      if (res.data) {
        await loadLiveSheets(token, res.data);
      } else {
        setSpreadsheetMeta(null);
        setPermanentRows([]);
        setDailyRows([]);
      }
    },
    [loadLiveSheets]
  );

  useEffect(() => {
    if (!needsAuth && accessToken) {
      void loadSavedConfigAndSheets(accessToken);
    }
  }, [needsAuth, accessToken, loadSavedConfigAndSheets]);

  const handleGoogleLogin = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await signInWithGoogleSheets();
      setGoogleUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      showToast(
        'Google Sheets connected',
        'success',
        result.user.email || 'Authorized to read and write spreadsheets.'
      );
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Google sign-in was cancelled or blocked. Please allow pop-ups and try again.';
      setAuthNotice(msg);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleLogout = async () => {
    await signOutGoogleSheets();
    setGoogleUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
    setSpreadsheetMeta(null);
    setPermanentRows([]);
    setDailyRows([]);
    showToast('Disconnected Google Sheets', 'info');
  };

  const handleInspectExisting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setSheetError(null);
    const id = extractSpreadsheetId(existingUrlInput);
    if (!id) {
      setSheetError('Please paste a valid Google Sheets URL or Spreadsheet ID.');
      return;
    }

    setInspectingExisting(true);
    try {
      const meta = await getSpreadsheetMetadata(accessToken, id);
      setInspectedMeta(meta);
      const tabTitles = meta.sheets.map((s) => s.title);
      if (tabTitles.includes(PERMANENT_SHEET_DEFAULT_NAME)) {
        setLinkPermanentTab(PERMANENT_SHEET_DEFAULT_NAME);
      }
      if (tabTitles.includes(DAILY_SHEET_DEFAULT_NAME)) {
        setLinkDailyTab(DAILY_SHEET_DEFAULT_NAME);
      }
    } catch (err) {
      setInspectedMeta(null);
      setSheetError(
        handleApiError(
          err,
          'Could not inspect that spreadsheet. Check the ID and your edit access.'
        )
      );
    } finally {
      setInspectingExisting(false);
    }
  };

  const requestCreateSpreadsheet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    const title = newTitle.trim() || 'InnoLab — Student & Daily Attendance';
    const permName = newPermanentTab.trim() || PERMANENT_SHEET_DEFAULT_NAME;
    const dailyName = newDailyTab.trim() || DAILY_SHEET_DEFAULT_NAME;

    if (permName.toLowerCase() === dailyName.toLowerCase()) {
      setSheetError('Sheet 1 and Sheet 2 must have different tab names.');
      return;
    }

    setPendingConfirm({
      title: 'Create New 2-Sheet Google Spreadsheet?',
      description:
        'This will create a new Google Spreadsheet in your Google account and save its link in Firebase.',
      details: [
        `Spreadsheet title: ${title}`,
        `Sheet 1 (permanent student profiles): "${permName}"`,
        `Sheet 2 (daily check-in / check-out log): "${dailyName}"`,
      ],
      confirmLabel: 'Create Spreadsheet',
      onConfirm: async () => {
        setSyncBusy(true);
        setSheetError(null);
        try {
          const meta = await createTwoSheetSpreadsheet(
            accessToken,
            title,
            permName,
            dailyName
          );
          const nextCfg: GoogleSheetsConfig = {
            spreadsheetId: meta.spreadsheetId,
            spreadsheetTitle: meta.title,
            spreadsheetUrl: meta.spreadsheetUrl,
            permanentSheetName: permName,
            dailySheetName: dailyName,
          };
          const saveRes = await saveGoogleSheetsConfig(nextCfg);
          if (saveRes.error) {
            setConfigError(saveRes.error);
          }
          setSheetsConfig(nextCfg);
          setSpreadsheetMeta(meta);
          await loadLiveSheets(accessToken, nextCfg);
          showToast('Google Spreadsheet created', 'success', meta.title);
        } catch (err) {
          const msg = handleApiError(err, 'Failed to create Google Spreadsheet.');
          setSheetError(msg);
          showToast('Creation failed', 'error', msg);
        } finally {
          setSyncBusy(false);
        }
      },
    });
  };

  const requestLinkExisting = () => {
    if (!accessToken || !inspectedMeta) return;
    const permName = linkPermanentTab.trim() || PERMANENT_SHEET_DEFAULT_NAME;
    const dailyName = linkDailyTab.trim() || DAILY_SHEET_DEFAULT_NAME;

    if (permName.toLowerCase() === dailyName.toLowerCase()) {
      setSheetError('Permanent sheet and Daily sheet must use different tab names.');
      return;
    }

    const existingSet = new Set(inspectedMeta.sheets.map((s) => s.title));
    const missingTabs = [permName, dailyName].filter((t) => !existingSet.has(t));

    setPendingConfirm({
      title: 'Link Existing Google Spreadsheet?',
      description:
        missingTabs.length > 0
          ? 'Linking this spreadsheet will create the missing sheet tab(s) and save the link in Firebase.'
          : 'This will connect InnoLab to the selected tabs in your Google Spreadsheet and save the link in Firebase.',
      details: [
        `Spreadsheet: ${inspectedMeta.title}`,
        `Sheet 1 (permanent students): "${permName}"${existingSet.has(permName) ? ' (existing tab)' : ' (will be created)'}`,
        `Sheet 2 (daily attendance): "${dailyName}"${existingSet.has(dailyName) ? ' (existing tab)' : ' (will be created)'}`,
      ],
      confirmLabel: 'Link Spreadsheet',
      onConfirm: async () => {
        setSyncBusy(true);
        setSheetError(null);
        try {
          const updatedMeta = await ensureTwoTabsExist(
            accessToken,
            inspectedMeta.spreadsheetId,
            permName,
            dailyName
          );
          const nextCfg: GoogleSheetsConfig = {
            spreadsheetId: updatedMeta.spreadsheetId,
            spreadsheetTitle: updatedMeta.title,
            spreadsheetUrl: updatedMeta.spreadsheetUrl,
            permanentSheetName: permName,
            dailySheetName: dailyName,
          };
          const saveRes = await saveGoogleSheetsConfig(nextCfg);
          if (saveRes.error) {
            setConfigError(saveRes.error);
          }
          setSheetsConfig(nextCfg);
          setSpreadsheetMeta(updatedMeta);
          setInspectedMeta(null);
          setExistingUrlInput('');
          await loadLiveSheets(accessToken, nextCfg);
          showToast('Google Spreadsheet linked', 'success', updatedMeta.title);
        } catch (err) {
          const msg = handleApiError(err, 'Failed to link spreadsheet.');
          setSheetError(msg);
          showToast('Link failed', 'error', msg);
        } finally {
          setSyncBusy(false);
        }
      },
    });
  };

  const requestSyncPermanent = () => {
    if (!accessToken || !sheetsConfig) return;
    setPendingConfirm({
      title: `Update "${sheetsConfig.permanentSheetName}" in Google Sheets?`,
      description:
        'This will overwrite the Permanent Students sheet tab with the latest deduplicated student directory from Firebase.',
      details: [
        `Target spreadsheet: ${sheetsConfig.spreadsheetTitle}`,
        `Sheet tab: ${sheetsConfig.permanentSheetName}`,
        `Records to write: ${students.length} unique registered student(s) (stored once per Student ID)`,
      ],
      confirmLabel: 'Sync Permanent Sheet',
      onConfirm: async () => {
        setSyncBusy(true);
        setSheetError(null);
        try {
          await ensureTwoTabsExist(
            accessToken,
            sheetsConfig.spreadsheetId,
            sheetsConfig.permanentSheetName,
            sheetsConfig.dailySheetName
          );
          const { rowCount } = await syncPermanentStudentsSheet(
            accessToken,
            sheetsConfig.spreadsheetId,
            sheetsConfig.permanentSheetName,
            students
          );
          const nowIso = new Date().toISOString();
          const updatedCfg: GoogleSheetsConfig = {
            ...sheetsConfig,
            lastPermanentSyncAt: nowIso,
            lastSyncedBy: googleUser?.email || authUser?.email || 'Staff',
          };
          await saveGoogleSheetsConfig(updatedCfg);
          setSheetsConfig(updatedCfg);
          setActiveTab('permanent');
          await loadLiveSheets(accessToken, updatedCfg);
          showToast(
            'Permanent Students synced',
            'success',
            `${rowCount} unique student profile(s) written to "${sheetsConfig.permanentSheetName}".`
          );
        } catch (err) {
          const msg = handleApiError(err, 'Failed to sync Permanent Students sheet.');
          setSheetError(msg);
          showToast('Sync failed', 'error', msg);
        } finally {
          setSyncBusy(false);
        }
      },
    });
  };

  const dailyRowsToSyncCount = useMemo(() => {
    if (dailyScope === 'all') return bookings.length;
    return bookings.filter((b) => b.date === targetDate).length;
  }, [bookings, dailyScope, targetDate]);

  const requestSyncDaily = () => {
    if (!accessToken || !sheetsConfig) return;
    const scopeText =
      dailyScope === 'all'
        ? `All ${dailyRowsToSyncCount} Firebase attendance record(s) across all dates`
        : `${dailyRowsToSyncCount} attendance record(s) for ${targetDate} (other dates already in the sheet will be preserved)`;

    setPendingConfirm({
      title: `Update "${sheetsConfig.dailySheetName}" in Google Sheets?`,
      description:
        'This will update the Daily Attendance sheet tab with student names, check-in/check-out times (IST), lab bays, and visit purposes from Firebase.',
      details: [
        `Target spreadsheet: ${sheetsConfig.spreadsheetTitle}`,
        `Sheet tab: ${sheetsConfig.dailySheetName}`,
        `Scope: ${scopeText}`,
      ],
      confirmLabel: 'Sync Daily Sheet',
      onConfirm: async () => {
        setSyncBusy(true);
        setSheetError(null);
        try {
          await ensureTwoTabsExist(
            accessToken,
            sheetsConfig.spreadsheetId,
            sheetsConfig.permanentSheetName,
            sheetsConfig.dailySheetName
          );
          const { rowCount, totalRowsInSheet } = await syncDailyAttendanceSheet(
            accessToken,
            sheetsConfig.spreadsheetId,
            sheetsConfig.dailySheetName,
            bookings,
            dailyScope === 'all'
              ? { scope: 'all' }
              : { scope: 'date', targetDate }
          );
          const nowIso = new Date().toISOString();
          const updatedCfg: GoogleSheetsConfig = {
            ...sheetsConfig,
            lastDailySyncAt: nowIso,
            lastSyncedBy: googleUser?.email || authUser?.email || 'Staff',
          };
          await saveGoogleSheetsConfig(updatedCfg);
          setSheetsConfig(updatedCfg);
          setActiveTab('daily');
          await loadLiveSheets(accessToken, updatedCfg);
          showToast(
            'Daily Attendance synced',
            'success',
            `${rowCount} log(s) synced (${totalRowsInSheet} total rows in "${sheetsConfig.dailySheetName}").`
          );
        } catch (err) {
          const msg = handleApiError(err, 'Failed to sync Daily Attendance sheet.');
          setSheetError(msg);
          showToast('Sync failed', 'error', msg);
        } finally {
          setSyncBusy(false);
        }
      },
    });
  };

  const requestSyncBoth = () => {
    if (!accessToken || !sheetsConfig) return;
    const dailyDesc =
      dailyScope === 'all'
        ? `${bookings.length} total attendance log(s)`
        : `${dailyRowsToSyncCount} log(s) for ${targetDate} (preserving other dates)`;

    setPendingConfirm({
      title: 'Sync Both Google Sheets from Firebase?',
      description:
        'This will update both sheets in your linked Google Spreadsheet using live records from Firebase.',
      details: [
        `Target spreadsheet: ${sheetsConfig.spreadsheetTitle}`,
        `Sheet 1 ("${sheetsConfig.permanentSheetName}"): ${students.length} unique permanent student profile(s)`,
        `Sheet 2 ("${sheetsConfig.dailySheetName}"): ${dailyDesc}`,
      ],
      confirmLabel: 'Sync Both Sheets',
      onConfirm: async () => {
        setSyncBusy(true);
        setSheetError(null);
        try {
          await ensureTwoTabsExist(
            accessToken,
            sheetsConfig.spreadsheetId,
            sheetsConfig.permanentSheetName,
            sheetsConfig.dailySheetName
          );
          const permRes = await syncPermanentStudentsSheet(
            accessToken,
            sheetsConfig.spreadsheetId,
            sheetsConfig.permanentSheetName,
            students
          );
          const dailyRes = await syncDailyAttendanceSheet(
            accessToken,
            sheetsConfig.spreadsheetId,
            sheetsConfig.dailySheetName,
            bookings,
            dailyScope === 'all'
              ? { scope: 'all' }
              : { scope: 'date', targetDate }
          );
          const nowIso = new Date().toISOString();
          const updatedCfg: GoogleSheetsConfig = {
            ...sheetsConfig,
            lastPermanentSyncAt: nowIso,
            lastDailySyncAt: nowIso,
            lastSyncedBy: googleUser?.email || authUser?.email || 'Staff',
          };
          await saveGoogleSheetsConfig(updatedCfg);
          setSheetsConfig(updatedCfg);
          await loadLiveSheets(accessToken, updatedCfg);
          showToast(
            'Both Google Sheets synced',
            'success',
            `${permRes.rowCount} permanent student(s) and ${dailyRes.rowCount} daily log(s) updated.`
          );
        } catch (err) {
          const msg = handleApiError(err, 'Failed to sync Google Sheets.');
          setSheetError(msg);
          showToast('Sync failed', 'error', msg);
        } finally {
          setSyncBusy(false);
        }
      },
    });
  };

  const requestUnlinkSpreadsheet = () => {
    if (!sheetsConfig) return;
    setPendingConfirm({
      title: 'Unlink Google Spreadsheet from InnoLab?',
      description:
        'This removes the spreadsheet connection from Firebase settings. Your existing file in Google Sheets will remain untouched.',
      details: [
        `Spreadsheet: ${sheetsConfig.spreadsheetTitle}`,
        `Spreadsheet ID: ${sheetsConfig.spreadsheetId}`,
      ],
      confirmLabel: 'Unlink Spreadsheet',
      tone: 'danger',
      onConfirm: async () => {
        const res = await clearGoogleSheetsConfig();
        if (res.error) {
          setConfigError(res.error);
          showToast('Unlink failed', 'error', res.error);
          return;
        }
        setSheetsConfig(null);
        setSpreadsheetMeta(null);
        setPermanentRows([]);
        setDailyRows([]);
        showToast('Spreadsheet unlinked', 'info');
      },
    });
  };

  const activeRows = activeTab === 'permanent' ? permanentRows : dailyRows;
  const activeHeaders = activeRows[0] || [];
  const activeBodyRows = activeRows.length > 1 ? activeRows.slice(1) : [];

  return (
    <AdminLayout
      title="Google Sheets Sync"
      subtitle="Connect Firebase Firestore with a two-sheet Google Spreadsheet (Permanent Students & Daily Attendance)"
      actions={
        !needsAuth && sheetsConfig ? (
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={sheetsConfig.spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#091426]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open in Google Sheets</span>
            </a>
            <button
              type="button"
              onClick={requestSyncBoth}
              disabled={syncBusy || sheetLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#091426] hover:bg-[#162442] disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
            >
              {syncBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>Sync Both Sheets</span>
            </button>
          </div>
        ) : undefined
      }
    >
      {/* 1. Checking Auth Spinner */}
      {isCheckingAuth && (
        <div className="bg-white border border-slate-200 rounded-xl p-12 flex flex-col items-center justify-center gap-3 text-slate-600">
          <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
          <p className="text-sm font-medium">Checking Google Sheets connection…</p>
        </div>
      )}

      {/* 2. Signed-Out Connect Screen (No mock/seed Workspace data) */}
      {!isCheckingAuth && needsAuth && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-10 max-w-3xl mx-auto">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#091426] text-teal-300 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-bold text-[#091426]">
                Connect Google Sheets to Firebase
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Sign in with your Google account to create or link a Google Spreadsheet
                connected to your live Firebase database. InnoLab maintains two structured
                sheets inside the spreadsheet:
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#091426]">
                <Users className="w-4 h-4 text-teal-600" />
                <span>Sheet 1: Permanent Students</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Stores each registered student&apos;s permanent profile once (Student ID,
                Name, Email, Phone, Registration Date, and Visit Totals) without
                duplicates.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#091426]">
                <Table2 className="w-4 h-4 text-teal-600" />
                <span>Sheet 2: Daily Attendance</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Records daily student visits with Date, Student Name, Check-in &amp;
                Check-out times (IST), Duration, Lab Bay, Purpose, and Status.
              </p>
            </div>
          </div>

          {authNotice && (
            <div
              role="alert"
              className="mt-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{authNotice}</span>
            </div>
          )}

          <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Database className="w-4 h-4 text-slate-400" />
              <span>
                Ready in Firebase: <strong className="text-[#091426]">{students.length}</strong>{' '}
                students · <strong className="text-[#091426]">{bookings.length}</strong>{' '}
                attendance logs
              </span>
            </div>
            <GoogleSignInButton
              onClick={handleGoogleLogin}
              loading={isSigningIn}
              label="Sign in with Google"
            />
          </div>
        </div>
      )}

      {/* 3. Authenticated Google Sheets Workspace */}
      {!isCheckingAuth && !needsAuth && (
        <div className="space-y-6">
          {/* Google Account & Firebase Status Strip */}
          <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#091426] truncate">
                  Google Sheets Connected{googleUser?.email ? ` · ${googleUser.email}` : ''}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Firebase source: {students.length} permanent student(s) ·{' '}
                  {bookings.length} attendance log(s)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void refreshAllData()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#091426]"
              >
                <Database className="w-3.5 h-3.5" />
                <span>Reload Firebase</span>
              </button>
              <button
                type="button"
                onClick={() => void handleGoogleLogout()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Disconnect Google</span>
              </button>
            </div>
          </div>

          {(configError || sheetError) && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-red-800"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Google Sheets Error</p>
                  <p className="mt-0.5">{sheetError || configError}</p>
                </div>
              </div>
              {accessToken && sheetsConfig && (
                <button
                  type="button"
                  onClick={() => void loadLiveSheets(accessToken, sheetsConfig)}
                  className="px-3 py-1.5 rounded-lg bg-white border border-red-200 font-semibold"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {configLoading ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 flex items-center justify-center gap-2.5 text-xs text-slate-600">
              <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
              <span>Loading saved Google Spreadsheet link from Firebase…</span>
            </div>
          ) : !sheetsConfig ? (
            /* Setup: Create New 2-Sheet Spreadsheet OR Link Existing Spreadsheet */
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Option A: Create New Spreadsheet */}
              <form
                onSubmit={requestCreateSpreadsheet}
                className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                  <PlusCircle className="w-4 h-4 text-teal-600 shrink-0" />
                  <div>
                    <h2 className="text-sm font-bold text-[#091426]">
                      Create New 2-Sheet Spreadsheet
                    </h2>
                    <p className="text-xs text-slate-500">
                      Automatically creates both sheets with formatted headers
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#091426] mb-1">
                    Spreadsheet Title
                  </label>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm text-[#091426]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#091426] mb-1">
                      Sheet 1 (Permanent Data)
                    </label>
                    <input
                      type="text"
                      value={newPermanentTab}
                      onChange={(e) => setNewPermanentTab(e.target.value)}
                      required
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm text-[#091426]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#091426] mb-1">
                      Sheet 2 (Daily Log)
                    </label>
                    <input
                      type="text"
                      value={newDailyTab}
                      onChange={(e) => setNewDailyTab(e.target.value)}
                      required
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm text-[#091426]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={syncBusy}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#091426] hover:bg-[#162442] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Create 2-Sheet Google Spreadsheet</span>
                </button>
              </form>

              {/* Option B: Link Existing Spreadsheet */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                  <Link2 className="w-4 h-4 text-teal-600 shrink-0" />
                  <div>
                    <h2 className="text-sm font-bold text-[#091426]">
                      Link Existing Google Spreadsheet
                    </h2>
                    <p className="text-xs text-slate-500">
                      Paste a spreadsheet URL or ID to inspect its tabs
                    </p>
                  </div>
                </div>

                <form onSubmit={handleInspectExisting} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#091426] mb-1">
                      Google Sheets URL or Spreadsheet ID
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={existingUrlInput}
                        onChange={(e) => setExistingUrlInput(e.target.value)}
                        placeholder="https://docs.google.com/spreadsheets/d/..."
                        required
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm text-[#091426]"
                      />
                      <button
                        type="submit"
                        disabled={inspectingExisting}
                        className="px-4 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#091426] shrink-0"
                      >
                        {inspectingExisting ? 'Checking…' : 'Inspect'}
                      </button>
                    </div>
                  </div>
                </form>

                {inspectedMeta && (
                  <div className="pt-3 border-t border-slate-100 space-y-3">
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                      <p className="font-bold text-[#091426]">{inspectedMeta.title}</p>
                      <p className="text-slate-500 mt-0.5">
                        Existing tabs:{' '}
                        {inspectedMeta.sheets.map((s) => s.title).join(', ') || 'None'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#091426] mb-1">
                          Sheet 1 Tab (Permanent)
                        </label>
                        <input
                          type="text"
                          value={linkPermanentTab}
                          onChange={(e) => setLinkPermanentTab(e.target.value)}
                          list="existing-sheet-tabs"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#091426] mb-1">
                          Sheet 2 Tab (Daily)
                        </label>
                        <input
                          type="text"
                          value={linkDailyTab}
                          onChange={(e) => setLinkDailyTab(e.target.value)}
                          list="existing-sheet-tabs"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                        />
                      </div>
                      <datalist id="existing-sheet-tabs">
                        {inspectedMeta.sheets.map((s) => (
                          <option key={s.sheetId} value={s.title} />
                        ))}
                      </datalist>
                    </div>

                    <button
                      type="button"
                      onClick={requestLinkExisting}
                      disabled={syncBusy}
                      className="w-full py-2.5 px-4 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                    >
                      <Link2 className="w-4 h-4" />
                      <span>Connect These Two Sheets</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Linked Two-Sheet Controls & Live Google Sheets Preview */
            <>
              {/* Linked Spreadsheet Banner */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-teal-600 shrink-0" />
                    <h2 className="text-sm font-bold text-[#091426] truncate">
                      {spreadsheetMeta?.title || sheetsConfig.spreadsheetTitle}
                    </h2>
                  </div>
                  <p className="text-xs font-mono text-slate-500 truncate">
                    ID: {sheetsConfig.spreadsheetId}
                  </p>
                  {sheetsConfig.lastSyncedBy && (
                    <p className="text-[11px] text-slate-500">
                      Last synced by {sheetsConfig.lastSyncedBy}
                      {sheetsConfig.lastDailySyncAt
                        ? ` · ${formatIstDateTime12h(sheetsConfig.lastDailySyncAt)} IST`
                        : ''}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      accessToken && void loadLiveSheets(accessToken, sheetsConfig)
                    }
                    disabled={sheetLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#091426] disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${sheetLoading ? 'animate-spin' : ''}`}
                    />
                    <span>Refresh Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={requestUnlinkSpreadsheet}
                    disabled={syncBusy}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-xs font-semibold text-slate-600"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    <span>Unlink</span>
                  </button>
                </div>
              </div>

              {/* Two Sheets Sync Control Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Sheet 1: Permanent Students */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                        Sheet 1 · Stored Once
                      </span>
                      <span className="text-xs font-mono text-slate-500">
                        Tab: {sheetsConfig.permanentSheetName}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#091426]">
                      Permanent Student Directory
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Deduplicated master list of every registered student stored once per
                      Student ID: Name, Email, Phone, Registered Date (IST), Total Visits,
                      Completed Visits, and Current Status.
                    </p>
                    <div className="pt-1 flex flex-wrap gap-4 text-xs">
                      <span className="text-slate-600">
                        Firebase students:{' '}
                        <strong className="font-mono text-[#091426]">
                          {students.length}
                        </strong>
                      </span>
                      <span className="text-slate-600">
                        Rows in Sheet 1:{' '}
                        <strong className="font-mono text-[#091426]">
                          {Math.max(0, permanentRows.length - 1)}
                        </strong>
                      </span>
                    </div>
                    {sheetsConfig.lastPermanentSyncAt && (
                      <p className="text-[11px] text-slate-400">
                        Last synced: {formatIstDateTime12h(sheetsConfig.lastPermanentSyncAt)}{' '}
                        IST
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={requestSyncPermanent}
                    disabled={syncBusy || sheetLoading}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#091426] hover:bg-[#162442] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <Users className="w-4 h-4" />
                    <span>Sync Sheet 1 ({students.length} Students)</span>
                  </button>
                </div>

                {/* Sheet 2: Daily Attendance */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                        Sheet 2 · Daily Activity
                      </span>
                      <span className="text-xs font-mono text-slate-500">
                        Tab: {sheetsConfig.dailySheetName}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#091426]">
                      Daily Student Check-In &amp; Check-Out Log
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Daily attendance log with Date, Student Name, Email, Phone, Check-in
                      Time (IST), Check-out Time (IST), Duration, Lab Bay, Purpose, and
                      Status.
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                        <button
                          type="button"
                          onClick={() => setDailyScope('all')}
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                            dailyScope === 'all'
                              ? 'bg-[#091426] text-white'
                              : 'text-slate-600'
                          }`}
                        >
                          All Logs ({bookings.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setDailyScope('date')}
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                            dailyScope === 'date'
                              ? 'bg-[#091426] text-white'
                              : 'text-slate-600'
                          }`}
                        >
                          Selected Date
                        </button>
                      </div>

                      {dailyScope === 'date' && (
                        <div className="relative">
                          <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="date"
                            value={targetDate}
                            onChange={(e) => e.target.value && setTargetDate(e.target.value)}
                            className="pl-8 pr-2.5 py-1 rounded-lg border border-slate-200 text-xs font-mono text-[#091426]"
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-4 text-xs">
                      <span className="text-slate-600">
                        Matching logs:{' '}
                        <strong className="font-mono text-[#091426]">
                          {dailyRowsToSyncCount}
                        </strong>
                      </span>
                      <span className="text-slate-600">
                        Rows in Sheet 2:{' '}
                        <strong className="font-mono text-[#091426]">
                          {Math.max(0, dailyRows.length - 1)}
                        </strong>
                      </span>
                    </div>
                    {sheetsConfig.lastDailySyncAt && (
                      <p className="text-[11px] text-slate-400">
                        Last synced: {formatIstDateTime12h(sheetsConfig.lastDailySyncAt)} IST
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={requestSyncDaily}
                    disabled={syncBusy || sheetLoading}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#091426] hover:bg-[#162442] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <Table2 className="w-4 h-4" />
                    <span>Sync Sheet 2 ({dailyRowsToSyncCount} Logs)</span>
                  </button>
                </div>
              </div>

              {/* Live Google Sheets Preview Table */}
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('permanent')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        activeTab === 'permanent'
                          ? 'bg-[#091426] text-white'
                          : 'bg-slate-100 text-slate-600 hover:text-[#091426]'
                      }`}
                    >
                      Sheet 1: {sheetsConfig.permanentSheetName} (
                      {Math.max(0, permanentRows.length - 1)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('daily')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        activeTab === 'daily'
                          ? 'bg-[#091426] text-white'
                          : 'bg-slate-100 text-slate-600 hover:text-[#091426]'
                      }`}
                    >
                      Sheet 2: {sheetsConfig.dailySheetName} (
                      {Math.max(0, dailyRows.length - 1)})
                    </button>
                  </div>
                  <span className="text-xs text-slate-500">
                    Live preview read directly from Google Sheets
                  </span>
                </div>

                {sheetLoading ? (
                  <div className="p-8 space-y-3">
                    {[1, 2, 3, 4].map((n) => (
                      <div
                        key={n}
                        className="h-8 rounded-lg bg-slate-100 animate-pulse"
                      />
                    ))}
                  </div>
                ) : activeBodyRows.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <p className="text-sm font-semibold text-[#091426]">
                      No data rows in &ldquo;
                      {activeTab === 'permanent'
                        ? sheetsConfig.permanentSheetName
                        : sheetsConfig.dailySheetName}
                      &rdquo; yet
                    </p>
                    <p className="text-xs text-slate-500">
                      Click the Sync button above to write live Firebase records into this
                      sheet.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                          {activeHeaders.map((col, idx) => (
                            <th key={`${col}-${idx}`} className="py-3 px-4 whitespace-nowrap">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeBodyRows.slice(0, 100).map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-slate-50/70">
                            {activeHeaders.map((_, cIdx) => (
                              <td
                                key={cIdx}
                                className="py-2.5 px-4 text-slate-700 whitespace-nowrap max-w-xs truncate"
                                title={row[cIdx] || ''}
                              >
                                {row[cIdx] || '—'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {activeBodyRows.length > 100 && (
                      <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50 text-xs text-slate-500">
                        Showing first 100 of {activeBodyRows.length} rows. Open Google
                        Sheets to view all rows.
                      </div>
                    )}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {/* Mandatory User Confirmation Dialog for Spreadsheet Creations / Overwrites / Unlinks */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sheets-confirm-title"
        >
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    pendingConfirm.tone === 'danger'
                      ? 'bg-red-50 text-red-600'
                      : 'bg-teal-50 text-teal-700'
                  }`}
                >
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    id="sheets-confirm-title"
                    className="text-sm font-bold text-[#091426]"
                  >
                    {pendingConfirm.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {pendingConfirm.description}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={syncBusy}
                onClick={() => setPendingConfirm(null)}
                className="p-1 text-slate-400 hover:text-[#091426]"
                aria-label="Close confirmation dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ul className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs text-slate-700">
              {pendingConfirm.details.map((item, idx) => (
                <li key={idx} className="leading-relaxed">
                  • {item}
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={syncBusy}
                onClick={() => setPendingConfirm(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={syncBusy}
                onClick={async () => {
                  const action = pendingConfirm.onConfirm;
                  await action();
                  setPendingConfirm(null);
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-semibold disabled:opacity-60 ${
                  pendingConfirm.tone === 'danger'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-[#091426] hover:bg-[#162442]'
                }`}
              >
                {syncBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{syncBusy ? 'Working…' : pendingConfirm.confirmLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
