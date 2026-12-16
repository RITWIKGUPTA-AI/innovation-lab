import { Booking, Student } from '../types/lab';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export const PERMANENT_SHEET_DEFAULT_NAME = 'Permanent Students';
export const DAILY_SHEET_DEFAULT_NAME = 'Daily Attendance';

export const PERMANENT_HEADERS = [
  'Student ID',
  'Full Name',
  'Email',
  'Phone',
  'Registered At (IST)',
  'Total Visits',
  'Completed Visits',
  'Current Status',
];

export const DAILY_HEADERS = [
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

export class SheetsApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

export interface SheetTabInfo {
  sheetId: number;
  title: string;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: SheetTabInfo[];
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{15,}$/.test(trimmed)) return trimmed;
  return null;
}

function escapeA1SheetName(sheetTitle: string): string {
  return `'${sheetTitle.replace(/'/g, "''")}'`;
}

function sanitizeCell(value: string | number | null | undefined): string | number {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return value;
  const str = String(value);
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  const text = await res.text();
  let json: Record<string, unknown> = {};
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      // Non-JSON response
    }
  }

  if (!res.ok) {
    const apiErr = json.error as { message?: string } | undefined;
    const msg =
      apiErr?.message ||
      (res.status === 401
        ? 'Your Google Sheets session expired. Please reconnect Google Sheets.'
        : `Google Sheets API request failed (${res.status}).`);
    throw new SheetsApiError(msg, res.status);
  }

  return json as T;
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const data = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)`,
    accessToken
  );

  return {
    spreadsheetId: data.spreadsheetId || spreadsheetId,
    title: data.properties?.title || 'Untitled Spreadsheet',
    spreadsheetUrl:
      data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    sheets: (data.sheets || [])
      .map((s) => ({
        sheetId: s.properties?.sheetId ?? 0,
        title: s.properties?.title || '',
      }))
      .filter((s) => Boolean(s.title)),
  };
}

async function styleHeaderRowAndFreeze(
  accessToken: string,
  spreadsheetId: string,
  sheetIds: number[]
): Promise<void> {
  if (sheetIds.length === 0) return;

  const requests = sheetIds.flatMap((sheetId) => [
    {
      updateSheetProperties: {
        properties: {
          sheetId,
          gridProperties: { frozenRowCount: 1 },
        },
        fields: 'gridProperties.frozenRowCount',
      },
    },
    {
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: 0,
          endRowIndex: 1,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.035, green: 0.078, blue: 0.149 },
            textFormat: {
              foregroundColor: { red: 1, green: 1, blue: 1 },
              bold: true,
              fontSize: 10,
            },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    },
  ]);

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ requests }),
    }
  );
}

export async function createTwoSheetSpreadsheet(
  accessToken: string,
  title: string,
  permanentSheetName = PERMANENT_SHEET_DEFAULT_NAME,
  dailySheetName = DAILY_SHEET_DEFAULT_NAME
): Promise<SpreadsheetMetadata> {
  const cleanTitle = title.trim() || 'InnoLab — Student & Daily Attendance';
  const cleanPermanent = permanentSheetName.trim() || PERMANENT_SHEET_DEFAULT_NAME;
  const cleanDaily = dailySheetName.trim() || DAILY_SHEET_DEFAULT_NAME;

  const created = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  }>(SHEETS_API_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title: cleanTitle,
      },
      sheets: [
        {
          properties: {
            title: cleanPermanent,
            gridProperties: { frozenRowCount: 1 },
          },
        },
        {
          properties: {
            title: cleanDaily,
            gridProperties: { frozenRowCount: 1 },
          },
        },
      ],
    }),
  });

  const spreadsheetId = created.spreadsheetId;
  const sheetInfos: SheetTabInfo[] = (created.sheets || []).map((s) => ({
    sheetId: s.properties?.sheetId ?? 0,
    title: s.properties?.title || '',
  }));

  await writeSheetValues(accessToken, spreadsheetId, cleanPermanent, [PERMANENT_HEADERS]);
  await writeSheetValues(accessToken, spreadsheetId, cleanDaily, [DAILY_HEADERS]);
  await styleHeaderRowAndFreeze(
    accessToken,
    spreadsheetId,
    sheetInfos.map((s) => s.sheetId)
  );

  return {
    spreadsheetId,
    title: created.properties?.title || cleanTitle,
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    sheets: sheetInfos,
  };
}

export async function ensureTwoTabsExist(
  accessToken: string,
  spreadsheetId: string,
  permanentSheetName: string,
  dailySheetName: string
): Promise<SpreadsheetMetadata> {
  const meta = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  const existingTitles = new Set(meta.sheets.map((s) => s.title));
  const requests: Array<{ addSheet: { properties: { title: string } } }> = [];

  if (!existingTitles.has(permanentSheetName)) {
    requests.push({
      addSheet: {
        properties: { title: permanentSheetName },
      },
    });
  }
  if (!existingTitles.has(dailySheetName)) {
    requests.push({
      addSheet: {
        properties: { title: dailySheetName },
      },
    });
  }

  if (requests.length > 0) {
    await sheetsFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ requests }),
      }
    );
  }

  const updatedMeta = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  const targetIds = updatedMeta.sheets
    .filter((s) => s.title === permanentSheetName || s.title === dailySheetName)
    .map((s) => s.sheetId);

  await styleHeaderRowAndFreeze(accessToken, spreadsheetId, targetIds);
  return updatedMeta;
}

export async function readSheetRows(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string
): Promise<string[][]> {
  const range = `${escapeA1SheetName(sheetTitle)}!A1:Z1000`;
  const data = await sheetsFetch<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
    accessToken
  );
  return data.values || [];
}

async function clearSheetValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string
): Promise<void> {
  const range = `${escapeA1SheetName(sheetTitle)}!A1:Z10000`;
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:clear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({}),
    }
  );
}

async function writeSheetValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  rows: Array<Array<string | number>>
): Promise<void> {
  const range = `${escapeA1SheetName(sheetTitle)}!A1`;
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        range,
        majorDimension: 'ROWS',
        values: rows,
      }),
    }
  );
}

/**
 * Sheet 1: Permanent Student Master Directory (stored once per unique Student ID).
 */
export async function syncPermanentStudentsSheet(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  students: Student[]
): Promise<{ rowCount: number }> {
  const uniqueMap = new Map<string, Student>();
  for (const s of students) {
    if (s.id && !uniqueMap.has(s.id)) {
      uniqueMap.set(s.id, s);
    }
  }

  const ordered = Array.from(uniqueMap.values()).sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt)
  );

  const values: Array<Array<string | number>> = [
    PERMANENT_HEADERS,
    ...ordered.map((s) => [
      sanitizeCell(s.id),
      sanitizeCell(s.name),
      sanitizeCell(s.email),
      sanitizeCell(s.phone),
      sanitizeCell(s.registeredAt),
      s.totalBookings,
      s.completedVisits,
      sanitizeCell(s.status),
    ]),
  ];

  await clearSheetValues(accessToken, spreadsheetId, sheetTitle);
  await writeSheetValues(accessToken, spreadsheetId, sheetTitle, values);
  return { rowCount: ordered.length };
}

function bookingToDailyRow(b: Booking): Array<string | number> {
  return [
    sanitizeCell(b.id),
    sanitizeCell(b.date),
    sanitizeCell(b.studentName),
    sanitizeCell(b.studentEmail),
    sanitizeCell(b.studentPhone),
    sanitizeCell(b.checkInIst ? `${b.checkInIst} IST` : ''),
    sanitizeCell(b.checkOutIst ? `${b.checkOutIst} IST` : ''),
    sanitizeCell(b.durationLabel),
    sanitizeCell(b.sectionName),
    sanitizeCell(b.purpose),
    sanitizeCell(b.status),
  ];
}

/**
 * Sheet 2: Daily Attendance Log (Date, Student Name, Check-in, Check-out, Purpose, etc.).
 * - scope 'all': replaces sheet with all Firebase attendance logs sorted newest first.
 * - scope 'date': preserves rows for other dates already in Google Sheets and upserts all logs for targetDate.
 */
export async function syncDailyAttendanceSheet(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  bookings: Booking[],
  options: { scope: 'all' } | { scope: 'date'; targetDate: string }
): Promise<{ rowCount: number; totalRowsInSheet: number }> {
  let rowsToWrite: Array<Array<string | number>>;
  let syncedCount: number;

  if (options.scope === 'all') {
    const sorted = [...bookings].sort((a, b) =>
      b.checkInIso.localeCompare(a.checkInIso)
    );
    syncedCount = sorted.length;
    rowsToWrite = [DAILY_HEADERS, ...sorted.map(bookingToDailyRow)];
  } else {
    const existing = await readSheetRows(accessToken, spreadsheetId, sheetTitle);
    const existingBody = existing.length > 1 ? existing.slice(1) : [];
    const preservedOtherDates = existingBody.filter(
      (row) => (row[1] || '').trim() !== options.targetDate
    );

    const dateBookings = bookings
      .filter((b) => b.date === options.targetDate)
      .sort((a, b) => b.checkInIso.localeCompare(a.checkInIso));

    syncedCount = dateBookings.length;
    rowsToWrite = [
      DAILY_HEADERS,
      ...dateBookings.map(bookingToDailyRow),
      ...preservedOtherDates,
    ];
  }

  await clearSheetValues(accessToken, spreadsheetId, sheetTitle);
  await writeSheetValues(accessToken, spreadsheetId, sheetTitle, rowsToWrite);

  return {
    rowCount: syncedCount,
    totalRowsInSheet: Math.max(0, rowsToWrite.length - 1),
  };
}
