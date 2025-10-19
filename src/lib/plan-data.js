import { fetchSheetMatrix, resolveColumns } from "./planning-sheet";

function toBoolean(value) {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    return value !== 0;
  }

  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return ["true", "yes", "y", "1", "done", "oui"].includes(normalized);
  }

  return false;
}

function sheetSerialToISO(serial) {
  if (typeof serial !== "number" || Number.isNaN(serial)) {
    return null;
  }

  const millisecondsPerDay = 24 * 60 * 60 * 1000;
  const excelEpoch = Date.UTC(1899, 11, 30);
  const tick = excelEpoch + serial * millisecondsPerDay;
  const date = new Date(tick);
  if (Number.isNaN(date.valueOf())) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

function sheetDateToISO(value) {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }

  if (typeof value === "number") {
    return sheetSerialToISO(value);
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "") {
      return null;
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return new Date(`${trimmed}T00:00:00Z`).toISOString().slice(0, 10);
    }

    if (/^\d{2}[/-]\d{2}[/-]\d{4}$/.test(trimmed)) {
      const [day, month, year] = trimmed.split(/[/-]/);
      const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
      if (!Number.isNaN(date.valueOf())) {
        return date.toISOString().slice(0, 10);
      }
    }

    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.valueOf())) {
      return parsed.toISOString().slice(0, 10);
    }
  }

  return null;
}

function parseDuration(duration) {
  if (typeof duration !== "string" || duration.trim() === "") {
    return { label: "", minutes: 0 };
  }

  const normalized = duration.replace(/\s+/g, "").toLowerCase();

  if (!normalized.includes("h") && !normalized.includes("m")) {
    const minutes = Number.parseInt(normalized, 10);
    return Number.isFinite(minutes)
      ? { label: `${minutes} min`, minutes }
      : { label: duration, minutes: 0 };
  }

  const [hoursRaw, restRaw = ""] = normalized.split("h");
  const hours = Number.parseInt(hoursRaw, 10) || 0;

  let minutes = 0;

  if (restRaw.includes("m")) {
    minutes = Number.parseInt(restRaw.replace("m", ""), 10) || 0;
  } else if (restRaw.length > 0) {
    minutes = Number.parseInt(restRaw, 10) || 0;
  }

  const totalMinutes = hours * 60 + minutes;
  const label =
    hours > 0 ? `${hours}h${minutes.toString().padStart(2, "0")}` : `${minutes} min`;

  return { label, minutes: totalMinutes };
}

export async function getPlanItems() {
  const { header, rows } = await fetchSheetMatrix();
  const columns = resolveColumns(header);

  return rows
    .map((row, index) => {
      const dateValue = columns.date !== undefined ? row?.[columns.date] : null;
      const moduleValue = columns.module !== undefined ? row?.[columns.module] ?? "" : "";
      const chapterValue =
        columns.chapter !== undefined ? row?.[columns.chapter] ?? "" : "";
      const durationValue =
        columns.duration !== undefined ? row?.[columns.duration] ?? "" : "";
      const videoValue =
        columns.video !== undefined ? row?.[columns.video] ?? "" : "";
      const exercisesValue =
        columns.exercises !== undefined ? row?.[columns.exercises] ?? "" : "";

      const dateISO = sheetDateToISO(dateValue);
      const { label: durationLabel, minutes } = parseDuration(durationValue);

      return {
        id: `row-${index}`,
        rowIndex: index,
        dateISO,
        module: moduleValue ?? "",
        chapter: chapterValue ?? "",
        durationLabel,
        durationMinutes: minutes,
        videoDone: toBoolean(videoValue),
        exercisesDone: toBoolean(exercisesValue),
      };
    })
    .filter((item) => item.chapter.trim() !== "");
}
