import { getSheetsClient } from "./google-sheets";

const SHEET_ID = process.env.GOOGLE_SHEETS_ID;
const RAW_RANGE = process.env.GOOGLE_SHEETS_RANGE ?? "Sheet1";
const SHEET_NAME = RAW_RANGE.includes("!") ? RAW_RANGE.split("!")[0] : RAW_RANGE;

function ensureSheetConfiguration() {
  if (!SHEET_ID) {
    throw new Error(
      "Missing Google Sheet configuration. Set the GOOGLE_SHEETS_ID environment variable.",
    );
  }
}

function normalizeHeader(value) {
  return value
    ?.toString()
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

const COLUMN_KEYS = {
  date: ["date"],
  module: ["module"],
  chapter: ["chapitre", "chapter"],
  duration: ["duree", "durée", "duration"],
  video: ["video", "vidéo"],
  exercises: ["exercises", "exercices"],
};

export async function fetchSheetMatrix() {
  ensureSheetConfiguration();

  const sheets = await getSheetsClient();
  const range = RAW_RANGE.includes("!") ? RAW_RANGE : `${RAW_RANGE}!A:ZZ`;
  const { data } = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range,
    valueRenderOption: "UNFORMATTED_VALUE",
    dateTimeRenderOption: "SERIAL_NUMBER",
  });

  const values = data.values ?? [];
  const header = values[0] ?? [];
  const rows = values.slice(1);

  return { header, rows };
}

export function resolveColumns(header) {
  const normalized = header.map((value) => normalizeHeader(value));
  const indices = {};

  for (const [key, candidates] of Object.entries(COLUMN_KEYS)) {
    for (const candidate of candidates) {
      const foundIndex = normalized.indexOf(candidate);
      if (foundIndex !== -1) {
        indices[key] = foundIndex;
        break;
      }
    }
  }

  return indices;
}

export function columnIndexToLetter(index) {
  let dividend = index + 1;
  let columnName = "";

  while (dividend > 0) {
    const modulo = (dividend - 1) % 26;
    columnName = String.fromCharCode(65 + modulo) + columnName;
    dividend = Math.floor((dividend - modulo) / 26);
  }

  return columnName;
}

export function getSheetMetadata() {
  ensureSheetConfiguration();
  return { sheetId: SHEET_ID, sheetName: SHEET_NAME };
}
