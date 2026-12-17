/**
 * Real `.xlsx` export for the valuation result page — a genuine OOXML workbook
 * (ZIP package + spreadsheet parts), never a CSV with an Excel extension.
 *
 * WHY HAND-ROLLED (dependency evaluation, per the handoff)
 *
 *   Candidates considered: `xlsx`/SheetJS on npm (stale npm line carrying an unpatched
 *   prototype-pollution advisory — rejected on security), `exceljs` (large transitive
 *   surface, browser bundling friction), `write-excel-file` (viable but a new runtime
 *   dependency for a fixed, small schema). This writer adds ZERO dependencies: the only
 *   non-platform code is the reviewed ZIP writer beside this file. Output is byte-
 *   deterministic for a given response (timestamps derive from the evaluation instant,
 *   never the clock), licence questions disappear, and every cell type is explicit.
 *
 * HONESTY / SAFETY RULES ENCODED HERE
 *
 *   - Every string cell is an `inlineStr` TEXT cell. There is no formula path in this
 *     writer at all — no `<f>` element can ever be emitted — so provider- or
 *     user-derived text beginning with `=`, `+`, `-` or `@` can never execute in a
 *     spreadsheet. Tests assert the absence of `<f>` and the text round-trip.
 *   - Numeric fields are written as NUMERIC cells (`<v>` without `t`), with the money
 *     number format applied for money columns; the underlying value is the server's
 *     number, never re-rounded or re-scaled.
 *   - `null` becomes an explicit unavailable/unknown TEXT label — never an empty cell
 *     that reads as zero, never a fabricated 0.
 *   - Illegal XML characters are stripped defensively; all text is XML-escaped.
 */
import type { ValuationResponse } from '../../../api/portfolioValuation';
import { buildStoredZip, utf8, type ZipEntry } from './zipStore';
import {
  buildValuationReportModel,
  cleanFloat,
  type ReportPosition,
  type ValuationReportModel,
} from './valuationReportModel';

/* ------------------------------------------------------------------ cell model */

type SheetCell =
  | { readonly kind: 'text'; readonly text: string; readonly style: number }
  | { readonly kind: 'number'; readonly value: number; readonly style: number };

interface SheetSpec {
  readonly name: string;
  readonly widths: readonly number[];
  readonly rows: readonly (readonly SheetCell[])[];
}

const STYLE_DEFAULT = 0;
const STYLE_BOLD = 1;
const STYLE_MONEY = 2;
/** Precision-preserving numeric format for raw returned prices/values (numFmtId 164). */
const STYLE_PRICE = 4;
const STYLE_WRAP = 3;

function text(textValue: string, style: number = STYLE_DEFAULT): SheetCell {
  return { kind: 'text', text: textValue, style };
}

function number(value: number, style: number = STYLE_DEFAULT): SheetCell {
  // Arithmetic noise (qty × unit = 3854.9999999999995) must not reach the
  // sheet: the 8-dp-capable price formats would render the artifact.
  return { kind: 'number', value: cleanFloat(value), style };
}

/** Numeric when the value is a finite number, otherwise the supplied label as text. */
function numberOrText(value: number | null, label: string, style: number = STYLE_MONEY): SheetCell {
  return value !== null && Number.isFinite(value) ? number(value, style) : text(label, STYLE_WRAP);
}

/* ------------------------------------------------------------------ XML helpers */

/** Strips XML-1.0-illegal characters, then escapes the five XML metacharacters. */
export function xmlText(raw: string): string {
  // XML 1.0 forbids these code points in content (tab/newline/CR are legal but unused here).
  const stripped = raw.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  return stripped
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function columnLetter(index0: number): string {
  let n = index0;
  let out = '';
  do {
    const rem = n % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

/* ------------------------------------------------------------------ part builders */

function buildWorksheet(sheet: SheetSpec): string {
  const cols = sheet.widths
    .map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${String(width)}" customWidth="1"/>`)
    .join('');
  const rows = sheet.rows
    .map((cells, rowIndex) => {
      const rowNumber = rowIndex + 1;
      const cellXml = cells
        .map((cell, colIndex) => {
          const ref = `${columnLetter(colIndex)}${String(rowNumber)}`;
          const styleAttr = cell.style === STYLE_DEFAULT ? '' : ` s="${String(cell.style)}"`;
          if (cell.kind === 'number') {
            return `<c r="${ref}"${styleAttr}><v>${String(cell.value)}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"${styleAttr}><is><t xml:space="preserve">${xmlText(cell.text)}</t></is></c>`;
        })
        .join('');
      return `<row r="${String(rowNumber)}">${cellXml}</row>`;
    })
    .join('');
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetViews><sheetView workbookViewId="0">' +
    '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' +
    '<selection pane="bottomLeft" activeCell="A2" sqref="A2"/>' +
    '</sheetView></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="15"/>' +
    `<cols>${cols}</cols>` +
    `<sheetData>${rows}</sheetData>` +
    '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>' +
    '</worksheet>'
  );
}

const STYLES_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  // Custom price format: two familiar decimals, then up to eight more ONLY when the
  // returned number carries them — the cell keeps its raw value and its DISPLAY never
  // silently rounds 137.256 to 137.26.
  '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00##############"/></numFmts>' +
  '<fonts count="2">' +
  '<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>' +
  '<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>' +
  '</fonts>' +
  '<fills count="2">' +
  '<fill><patternFill patternType="none"/></fill>' +
  '<fill><patternFill patternType="gray125"/></fill>' +
  '</fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="5">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  '<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>' +
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '</cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  '</styleSheet>';

function buildWorkbook(sheetNames: readonly string[]): string {
  const sheets = sheetNames
    .map((name, index) => `<sheet name="${xmlText(name)}" sheetId="${String(index + 1)}" r:id="rId${String(index + 1)}"/>`)
    .join('');
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    `<sheets>${sheets}</sheets></workbook>`
  );
}

function buildWorkbookRels(sheetCount: number): string {
  const sheetRels = Array.from({ length: sheetCount }, (_, index) => {
    const id = index + 1;
    return `<Relationship Id="rId${String(id)}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${String(id)}.xml"/>`;
  }).join('');
  const stylesId = sheetCount + 1;
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    sheetRels +
    `<Relationship Id="rId${String(stylesId)}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    '</Relationships>'
  );
}

function buildContentTypes(sheetCount: number): string {
  const sheetOverrides = Array.from({ length: sheetCount }, (_, index) => {
    const id = index + 1;
    return `<Override PartName="/xl/worksheets/sheet${String(id)}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`;
  }).join('');
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    sheetOverrides +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
    '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
    '</Types>'
  );
}

const ROOT_RELS =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
  '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
  '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
  '</Relationships>';

function buildCoreProps(title: string, evaluatedAt: string): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
    'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
    'xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    `<dc:title>${xmlText(title)}</dc:title>` +
    '<dc:creator>IIPS portfolio valuation export</dc:creator>' +
    '<cp:lastModifiedBy>IIPS portfolio valuation export</cp:lastModifiedBy>' +
    `<dcterms:created xsi:type="dcterms:W3CDTF">${xmlText(evaluatedAt)}</dcterms:created>` +
    `<dcterms:modified xsi:type="dcterms:W3CDTF">${xmlText(evaluatedAt)}</dcterms:modified>` +
    '<dc:description>Historical snapshot of one valuation response; original timestamps preserved as returned.</dc:description>' +
    '</cp:coreProperties>'
  );
}

const APP_PROPS =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" ' +
  'xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">' +
  '<Application>IIPS portfolio valuation export</Application>' +
  '</Properties>';

/* ------------------------------------------------------------------ sheet content */

function summarySheet(model: ValuationReportModel, evaluatedAt: string): SheetSpec {
  const rows: SheetCell[][] = [[text('Field', STYLE_BOLD), text('Detail', STYLE_BOLD)]];
  for (const section of model.sections) {
    rows.push([text(section.title, STYLE_BOLD), text('', STYLE_BOLD)]);
    for (const field of section.fields) {
      rows.push([text(field.label, STYLE_WRAP), text(field.value, STYLE_WRAP)]);
    }
  }
  rows.push([text('Export', STYLE_BOLD), text('', STYLE_BOLD)]);
  rows.push([text('File name', STYLE_WRAP), text(`${model.filenameStem}.xlsx`, STYLE_WRAP)]);
  rows.push([text('Evaluated at (as returned)', STYLE_WRAP), text(evaluatedAt, STYLE_WRAP)]);
  rows.push([text('Report type', STYLE_WRAP), text('Historical snapshot of one valuation response — not live, not a saved W-33 company assessment', STYLE_WRAP)]);
  for (const limitation of model.limitations) {
    rows.push([text('Limitation', STYLE_WRAP), text(limitation, STYLE_WRAP)]);
  }
  return { name: 'Summary', widths: [38, 110], rows };
}

const POSITION_HEADERS: readonly { readonly header: string; readonly width: number }[] = [
  { header: 'Row #', width: 7 },
  { header: 'Symbol', width: 14 },
  { header: 'Company ID', width: 24 },
  { header: 'Quantity', width: 10 },
  { header: 'Security ID', width: 30 },
  { header: 'Exchange segment', width: 15 },
  { header: 'Exchange source', width: 34 },
  { header: 'Valuation status', width: 26 },
  { header: 'Observed value', width: 16 },
  { header: 'Currency', width: 9 },
  { header: 'Observed unit price', width: 16 },
  { header: 'Observed as of (as returned)', width: 26 },
  { header: 'Freshness verdict', width: 14 },
  { header: 'Source classification', width: 16 },
  { header: 'Received at (as returned)', width: 26 },
  { header: 'Prior observation (not counted)', width: 44 },
  { header: 'Execution', width: 44 },
  { header: 'Quote', width: 34 },
  { header: 'Read error', width: 22 },
  { header: 'Stored unit price (stored, at import)', width: 20 },
  { header: 'Stored value (stored, at import)', width: 20 },
  { header: 'Stored weight % (stored, at import)', width: 20 },
  { header: 'Share of valued subtotal % (current)', width: 30 },
  { header: 'Weight suppression reason', width: 26 },
];

function positionRow(position: ReportPosition): SheetCell[] {
  return [
    number(position.ordinal),
    text(position.symbolText),
    text(position.companyIdText),
    number(position.quantity),
    text(position.securityIdText),
    text(position.segmentText),
    text(position.exchangeSourceText, STYLE_WRAP),
    text(position.statusText, STYLE_WRAP),
    numberOrText(position.observedValue, position.observedValueText, STYLE_PRICE),
    text(position.currencyText),
    numberOrText(position.ltp, position.ltpText, STYLE_PRICE),
    text(position.observedAsOfText),
    text(position.freshnessText),
    text(position.sourceClassificationText),
    text(position.receivedAtText),
    text(position.priorObservationText, STYLE_WRAP),
    text(position.executionText, STYLE_WRAP),
    text(position.quoteText, STYLE_WRAP),
    text(position.readErrorText),
    number(position.storedUnitPrice, STYLE_PRICE),
    number(position.storedValue, STYLE_PRICE),
    number(position.storedWeightPct),
    numberOrText(position.observedSharePct, position.observedShareText),
    text(position.weightSuppressionText),
  ];
}

function positionsSheet(model: ValuationReportModel): SheetSpec {
  const header = POSITION_HEADERS.map((column) => text(column.header, STYLE_BOLD));
  return {
    name: 'Positions',
    widths: POSITION_HEADERS.map((column) => column.width),
    rows: [header, ...model.positions.map(positionRow)],
  };
}

function warningsSheet(model: ValuationReportModel): SheetSpec {
  const rows: SheetCell[][] = [[text('Kind', STYLE_BOLD), text('Row #', STYLE_BOLD), text('Code', STYLE_BOLD), text('Detail', STYLE_BOLD)]];
  for (const warning of model.warnings) {
    rows.push([
      text(warning.kind === 'consistency' ? 'consistency disagreement' : 'open methodology decision'),
      warning.ordinal === null ? text('—') : number(warning.ordinal),
      text(warning.code),
      text(warning.detail, STYLE_WRAP),
    ]);
  }
  if (model.warnings.length === 0) {
    rows.push([text('none'), text('—'), text('—'), text('The response carried no consistency disagreement and no open methodology decision.')]);
  }
  return { name: 'Warnings', widths: [26, 8, 34, 120], rows };
}

/* ------------------------------------------------------------------ package */

/**
 * Builds the complete `.xlsx` package bytes for one valuation response.
 * Deterministic: identical `(response, portfolioName)` inputs produce identical bytes.
 */
export function buildValuationXlsx(response: ValuationResponse, portfolioName: string | null): Uint8Array {
  const model = buildValuationReportModel(response, portfolioName);
  const sheets: readonly SheetSpec[] = [
    summarySheet(model, response.view.evaluatedAt),
    positionsSheet(model),
    warningsSheet(model),
  ];

  const entries: ZipEntry[] = [
    { name: '[Content_Types].xml', data: utf8(buildContentTypes(sheets.length)) },
    { name: '_rels/.rels', data: utf8(ROOT_RELS) },
    { name: 'docProps/core.xml', data: utf8(buildCoreProps(model.filenameStem, response.view.evaluatedAt)) },
    { name: 'docProps/app.xml', data: utf8(APP_PROPS) },
    { name: 'xl/workbook.xml', data: utf8(buildWorkbook(sheets.map((sheet) => sheet.name))) },
    { name: 'xl/_rels/workbook.xml.rels', data: utf8(buildWorkbookRels(sheets.length)) },
    { name: 'xl/styles.xml', data: utf8(STYLES_XML) },
    ...sheets.map((sheet, index) => ({
      name: `xl/worksheets/sheet${String(index + 1)}.xml`,
      data: utf8(buildWorksheet(sheet)),
    })),
  ];

  // Evaluation instant (UTC) — never the wall clock, so identical responses are byte-identical.
  const modifiedAt = new Date(response.view.evaluatedAt);
  const stamp = Number.isNaN(modifiedAt.getTime()) ? new Date(0) : modifiedAt;
  return buildStoredZip(entries, stamp);
}
