import { NextResponse } from "next/server";

import {
  fetchSheetMatrix,
  resolveColumns,
  columnIndexToLetter,
  getSheetMetadata,
} from "../../../lib/planning-sheet";
import { getSheetsClient } from "../../../lib/google-sheets";

const FIELD_HEADERS = {
  video: "Video",
  exercises: "Exercises",
};

export async function POST(request) {
  try {
    const payload = await request.json();
    const { rowIndex, field, value } = payload ?? {};

    if (!Number.isInteger(rowIndex) || rowIndex < 0) {
      return NextResponse.json({ error: "Invalid row index" }, { status: 400 });
    }

    if (!FIELD_HEADERS[field]) {
      return NextResponse.json({ error: "Invalid field" }, { status: 400 });
    }

    const { header, rows } = await fetchSheetMatrix();
    if (rowIndex >= rows.length) {
      return NextResponse.json({ error: "Row index out of bounds" }, { status: 400 });
    }

    const columns = resolveColumns(header);
    const sheets = await getSheetsClient();
    const { sheetId, sheetName } = getSheetMetadata();

    let columnIndex = columns[field];
    if (columnIndex === undefined) {
      columnIndex = header.length;
      const headerRange = `${sheetName}!${columnIndexToLetter(columnIndex)}1`;
      await sheets.spreadsheets.values.update({
        spreadsheetId: sheetId,
        range: headerRange,
        valueInputOption: "RAW",
        requestBody: {
          values: [[FIELD_HEADERS[field]]],
        },
      });
    }

    const targetRange = `${sheetName}!${columnIndexToLetter(columnIndex)}${rowIndex + 2}`;
    await sheets.spreadsheets.values.update({
      spreadsheetId: sheetId,
      range: targetRange,
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [[value ? "TRUE" : "FALSE"]],
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to update Google Sheet", error);
    return NextResponse.json(
      { error: "Failed to update Google Sheet" },
      { status: 500 },
    );
  }
}
