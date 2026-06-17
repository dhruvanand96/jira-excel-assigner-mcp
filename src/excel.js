import readXlsxFile from "read-excel-file/node";
import { normalizeHeader, summarizeIssues } from "./issues.js";

const ISSUE_COLUMN_HINTS = new Set([
  "issue",
  "issue_key",
  "issue_id",
  "key",
  "jira",
  "jira_key",
  "jira_issue",
  "jira_url",
  "issue_url",
  "url",
  "ticket",
  "ticket_key"
]);

export async function readIssuesFromExcel(filePath, options = {}) {
  if (!filePath) throw new Error("filePath is required.");

  const rows = await readXlsxFile(filePath, options.sheetName ? { sheet: options.sheetName } : undefined);
  if (rows.length === 0) throw new Error("Workbook sheet is empty.");

  const headers = rows[0].map((value) => String(value || "").trim());
  const issueColumnIndex = findIssueColumnIndex(headers, options.issueColumn);
  const issueColumn = issueColumnIndex === null ? null : headers[issueColumnIndex];
  const filter = createRowFilter(headers, options);
  const sourceRows = rows.slice(1).map((row, index) => ({
    rowNumber: index + 2,
    row
  }));
  const filteredRows = sourceRows.filter(({ row }) => filter.matches(row));
  const candidates = filteredRows.map(({ row, rowNumber }) => ({
    rowNumber,
    value: issueColumnIndex === null ? row.join(" ") : row[issueColumnIndex]
  }));

  return {
    filePath,
    sheetName: options.sheetName || "first sheet",
    issueColumn,
    filter: filter.description,
    totalDataRows: sourceRows.length,
    filteredDataRows: filteredRows.length,
    ...summarizeIssues(candidates)
  };
}

function findIssueColumnIndex(headers, requestedColumn) {
  if (requestedColumn) {
    const exact = headers.findIndex((header) => header === requestedColumn);
    if (exact >= 0) return exact;

    const normalizedRequested = normalizeHeader(requestedColumn);
    const normalized = headers.findIndex(
      (header) => normalizeHeader(header) === normalizedRequested
    );
    if (normalized >= 0) return normalized;

    throw new Error(`Issue column not found: ${requestedColumn}`);
  }

  const hinted = headers.findIndex((header) => ISSUE_COLUMN_HINTS.has(normalizeHeader(header)));
  if (hinted >= 0) return hinted;

  const issueLike = headers.findIndex((header) => normalizeHeader(header).includes("issue"));
  return issueLike >= 0 ? issueLike : null;
}

function createRowFilter(headers, options) {
  const filterColumn = options.filterColumn;
  const filterValue = options.filterValue;
  const caseSensitive = options.filterCaseSensitive === true;

  if (!filterColumn && !filterValue) {
    return {
      description: null,
      matches: () => true
    };
  }

  if (!filterColumn || filterValue === undefined || filterValue === null) {
    throw new Error("Both filterColumn and filterValue are required when filtering Excel rows.");
  }

  const columnIndex = findColumnIndex(headers, filterColumn);
  if (columnIndex === null) throw new Error(`Filter column not found: ${filterColumn}`);

  const expectedValue = normalizeFilterValue(filterValue, caseSensitive);
  return {
    description: {
      column: headers[columnIndex],
      value: String(filterValue),
      caseSensitive
    },
    matches: (row) => normalizeFilterValue(row[columnIndex], caseSensitive) === expectedValue
  };
}

function findColumnIndex(headers, requestedColumn) {
  const exact = headers.findIndex((header) => header === requestedColumn);
  if (exact >= 0) return exact;

  const normalizedRequested = normalizeHeader(requestedColumn);
  const normalized = headers.findIndex((header) => normalizeHeader(header) === normalizedRequested);
  return normalized >= 0 ? normalized : null;
}

function normalizeFilterValue(value, caseSensitive) {
  const text = String(value ?? "").trim();
  return caseSensitive ? text : text.toLowerCase();
}
