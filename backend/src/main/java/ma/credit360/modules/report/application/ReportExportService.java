package ma.credit360.modules.report.application;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import ma.credit360.modules.auth.application.AuditService;
import ma.credit360.modules.credit.api.dto.CreditDto;
import ma.credit360.modules.credit.application.CreditLifecycleService;
import ma.credit360.modules.dossier.api.dto.ApplicationSummaryDto;
import ma.credit360.modules.dossier.application.DossierException;
import ma.credit360.modules.dossier.application.DossierService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Generates scoped CSV and XLSX reports for dossiers and credits (UC-061) while enforcing
 * role visibility (RG-01) and auditing every export (RG-18).
 */
@Service
public class ReportExportService {
    private static final int MAX_EXPORT_ROWS = 500;
    private static final String XLSX_MEDIA_TYPE =
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    private static final DateTimeFormatter XLSX_DATETIME_FMT =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
    private static final DateTimeFormatter XLSX_DATE_FMT =
            DateTimeFormatter.ofPattern("yyyy-MM-dd");
    private final DossierService dossiers;
    private final CreditLifecycleService credits;
    private final AuditService audit;

    public ReportExportService(DossierService dossiers, CreditLifecycleService credits, AuditService audit) {
        this.dossiers = dossiers;
        this.credits = credits;
        this.audit = audit;
    }

    public record ExportedReport(String filename, String mediaType, byte[] content) {}

    @Transactional
    public ExportedReport export(Long actorId, boolean advisorScope, String type, String status, String query, String format) {
        String normalizedType = type == null || type.isBlank() ? "dossiers" : type.trim().toLowerCase(java.util.Locale.ROOT);
        String normalizedFormat = format == null || format.isBlank() ? "csv" : format.trim().toLowerCase(java.util.Locale.ROOT);
        if (!"csv".equals(normalizedFormat) && !"xlsx".equals(normalizedFormat)) {
            throw new DossierException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_EXPORT_FORMAT",
                    "Formats pris en charge pour l'export : CSV et XLSX.");
        }

        if ("dossiers".equals(normalizedType)) {
            List<ApplicationSummaryDto> rows = dossiers.list(actorId, advisorScope, status, query, 0, MAX_EXPORT_ROWS).getContent();
            audit.recordAdministrative(actorId, "REPORT_EXPORTED", "REPORT", "dossiers",
                    "{\"format\":\"" + normalizedFormat + "\",\"rows\":" + rows.size() + "}");
            if ("xlsx".equals(normalizedFormat)) {
                return new ExportedReport("rapport-dossiers.xlsx", XLSX_MEDIA_TYPE, buildDossiersXlsx(rows));
            }
            String csv = buildDossiersCsv(rows);
            return new ExportedReport("rapport-dossiers.csv", "text/csv;charset=UTF-8",
                    ("\uFEFF" + csv).getBytes(StandardCharsets.UTF_8));
        }

        if ("credits".equals(normalizedType)) {
            List<CreditDto> rows = credits.listCredits(actorId, advisorScope);
            audit.recordAdministrative(actorId, "REPORT_EXPORTED", "REPORT", "credits",
                    "{\"format\":\"" + normalizedFormat + "\",\"rows\":" + rows.size() + "}");
            if ("xlsx".equals(normalizedFormat)) {
                return new ExportedReport("rapport-credits.xlsx", XLSX_MEDIA_TYPE, buildCreditsXlsx(rows));
            }
            String csv = buildCreditsCsv(rows);
            return new ExportedReport("rapport-credits.csv", "text/csv;charset=UTF-8",
                    ("\uFEFF" + csv).getBytes(StandardCharsets.UTF_8));
        }

        throw new DossierException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_REPORT_TYPE",
                "Type de rapport invalide : utilisez 'dossiers' ou 'credits'.");
    }

    private byte[] buildDossiersXlsx(List<ApplicationSummaryDto> rows) {
        List<String> headers = List.of(
                "Référence", "Client", "Produit", "Statut",
                "Montant (MAD)", "Durée (mois)", "Créé le", "Mis à jour le");
        List<List<Object>> data = rows.stream()
                .map(row -> List.<Object>of(
                        orEmpty(row.reference()),
                        orEmpty(row.clientName()),
                        orEmpty(row.productLabel()),
                        orEmpty(row.status()),
                        orEmpty(row.requestedAmount()),
                        orEmpty(row.durationMonths()),
                        formatDateTime(row.createdAt()),
                        formatDateTime(row.updatedAt())))
                .toList();
        return buildXlsx("Dossiers", headers, data, new int[]{24, 26, 28, 18, 18, 15, 20, 20});
    }

    private byte[] buildCreditsXlsx(List<CreditDto> rows) {
        List<String> headers = List.of(
                "N° Contrat", "Dossier", "Statut", "Capital initial (MAD)",
                "Mensualité (MAD)", "Capital restant (MAD)", "Durée (mois)", "Date mise en place");
        List<List<Object>> data = rows.stream()
                .map(row -> List.<Object>of(
                        orEmpty(row.reference()),
                        orEmpty(row.applicationReference()),
                        orEmpty(row.status()),
                        orEmpty(row.principalAmount()),
                        orEmpty(row.monthlyPayment()),
                        orEmpty(row.outstandingPrincipal()),
                        orEmpty(row.durationMonths()),
                        formatDate(row.disbursedOn())))
                .toList();
        return buildXlsx("Crédits", headers, data, new int[]{22, 24, 16, 22, 20, 22, 15, 20});
    }

    private static Object orEmpty(Object value) {
        return value == null ? "" : value;
    }

    private static String formatDateTime(OffsetDateTime dt) {
        return dt == null ? "" : dt.withOffsetSameInstant(ZoneOffset.UTC).format(XLSX_DATETIME_FMT);
    }

    private static String formatDate(LocalDate d) {
        return d == null ? "" : d.format(XLSX_DATE_FMT);
    }

    private static byte[] buildXlsx(String sheetName, List<String> headers, List<List<Object>> rows, int[] widths) {
        String lastCol = columnName(headers.size() - 1);
        int lastRow = Math.max(1, rows.size() + 1);
        StringBuilder sheet = new StringBuilder(4096);
        sheet.append("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>")
             .append("<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">")
             .append("<sheetViews><sheetView workbookViewId=\"0\">")
             .append("<pane ySplit=\"1\" topLeftCell=\"A2\" activePane=\"bottomLeft\" state=\"frozen\"/>")
             .append("</sheetView></sheetViews>")
             .append("<sheetFormatPr defaultRowHeight=\"20\"/>")
             .append("<cols>");
        for (int i = 0; i < widths.length; i++) {
            int col = i + 1;
            sheet.append("<col min=\"").append(col).append("\" max=\"").append(col)
                 .append("\" width=\"").append(widths[i]).append("\" customWidth=\"1\"/>");
        }
        sheet.append("</cols><sheetData>");
        appendXlsxRow(sheet, 1, headers.stream().<Object>map(h -> h).toList(), true);
        for (int r = 0; r < rows.size(); r++) {
            appendXlsxRow(sheet, r + 2, rows.get(r), false);
        }
        sheet.append("</sheetData>")
             .append("<autoFilter ref=\"A1:").append(lastCol).append(lastRow).append("\"/>")
             .append("</worksheet>");

        String workbook = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>"
                + "<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" "
                + "xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\">"
                + "<sheets><sheet name=\"" + escapeXml(sheetName) + "\" sheetId=\"1\" r:id=\"rId1\"/></sheets>"
                + "</workbook>";

        // Styles:
        // 0: default text, 1: header (blue #2563EB, white bold), 2: even row text (#F8FAFC),
        // 3: odd row decimal (#,##0.00), 4: even row decimal (#,##0.00),
        // 5: odd row integer (0), 6: even row integer (0)
        String styles = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>"
                + "<styleSheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">"
                + "<numFmts count=\"1\"><numFmt numFmtId=\"164\" formatCode=\"#,##0.00\"/></numFmts>"
                + "<fonts count=\"2\">"
                + "<font><sz val=\"10\"/><color rgb=\"FF0F172A\"/><name val=\"Calibri\"/></font>"
                + "<font><b/><sz val=\"10\"/><color rgb=\"FFFFFFFF\"/><name val=\"Calibri\"/></font>"
                + "</fonts>"
                + "<fills count=\"4\">"
                + "<fill><patternFill patternType=\"none\"/></fill>"
                + "<fill><patternFill patternType=\"gray125\"/></fill>"
                + "<fill><patternFill patternType=\"solid\"><fgColor rgb=\"FF2563EB\"/></patternFill></fill>"
                + "<fill><patternFill patternType=\"solid\"><fgColor rgb=\"FFF8FAFC\"/></patternFill></fill>"
                + "</fills>"
                + "<borders count=\"2\">"
                + "<border><left/><right/><top/><bottom/><diagonal/></border>"
                + "<border>"
                + "<left style=\"thin\"><color rgb=\"FFE2E8F0\"/></left>"
                + "<right style=\"thin\"><color rgb=\"FFE2E8F0\"/></right>"
                + "<top style=\"thin\"><color rgb=\"FFE2E8F0\"/></top>"
                + "<bottom style=\"thin\"><color rgb=\"FFE2E8F0\"/></bottom>"
                + "<diagonal/>"
                + "</border>"
                + "</borders>"
                + "<cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs>"
                + "<cellXfs count=\"7\">"
                + "<xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyBorder=\"1\" applyAlignment=\"1\"><alignment vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"0\" fontId=\"1\" fillId=\"2\" borderId=\"1\" xfId=\"0\" applyFont=\"1\" applyFill=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"0\" fontId=\"0\" fillId=\"3\" borderId=\"1\" xfId=\"0\" applyFill=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"164\" fontId=\"0\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"right\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"164\" fontId=\"0\" fillId=\"3\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyFill=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"right\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"1\" fontId=\"0\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"right\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"1\" fontId=\"0\" fillId=\"3\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyFill=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"right\" vertical=\"center\"/></xf>"
                + "</cellXfs></styleSheet>";

        String contentTypes = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>"
                + "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">"
                + "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>"
                + "<Default Extension=\"xml\" ContentType=\"application/xml\"/>"
                + "<Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/>"
                + "<Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>"
                + "<Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/>"
                + "</Types>";

        String rootRels = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>"
                + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">"
                + "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/>"
                + "</Relationships>";

        String workbookRels = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>"
                + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">"
                + "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet1.xml\"/>"
                + "<Relationship Id=\"rId2\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/>"
                + "</Relationships>";

        try (ByteArrayOutputStream out = new ByteArrayOutputStream();
             ZipOutputStream zip = new ZipOutputStream(out, StandardCharsets.UTF_8)) {
            writeZipEntry(zip, "[Content_Types].xml", contentTypes);
            writeZipEntry(zip, "_rels/.rels", rootRels);
            writeZipEntry(zip, "xl/workbook.xml", workbook);
            writeZipEntry(zip, "xl/_rels/workbook.xml.rels", workbookRels);
            writeZipEntry(zip, "xl/styles.xml", styles);
            writeZipEntry(zip, "xl/worksheets/sheet1.xml", sheet.toString());
            zip.finish();
            return out.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Impossible de générer le fichier XLSX.", ex);
        }
    }

    private static void writeZipEntry(ZipOutputStream zip, String name, String content) throws IOException {
        zip.putNextEntry(new ZipEntry(name));
        zip.write(content.getBytes(StandardCharsets.UTF_8));
        zip.closeEntry();
    }

    private static void appendXlsxRow(StringBuilder sheet, int rowNum, List<Object> values, boolean header) {
        boolean evenRow = !header && (rowNum % 2 == 0);
        sheet.append("<row r=\"").append(rowNum).append("\"")
             .append(header ? " ht=\"26\" customHeight=\"1\"" : " ht=\"20\" customHeight=\"1\"")
             .append(">");
        for (int c = 0; c < values.size(); c++) {
            String cellRef = columnName(c) + rowNum;
            Object val = values.get(c);
            if (!header && val instanceof BigDecimal) {
                int style = evenRow ? 4 : 3;
                sheet.append("<c r=\"").append(cellRef).append("\" s=\"").append(style).append("\" t=\"n\">")
                     .append("<v>").append(val).append("</v></c>");
            } else if (!header && val instanceof Number) {
                int style = evenRow ? 6 : 5;
                sheet.append("<c r=\"").append(cellRef).append("\" s=\"").append(style).append("\" t=\"n\">")
                     .append("<v>").append(val).append("</v></c>");
            } else {
                int style = header ? 1 : (evenRow ? 2 : 0);
                String text = sanitizeSpreadsheetText(String.valueOf(val));
                sheet.append("<c r=\"").append(cellRef).append("\" s=\"").append(style)
                     .append("\" t=\"inlineStr\"><is><t xml:space=\"preserve\">")
                     .append(escapeXml(text))
                     .append("</t></is></c>");
            }
        }
        sheet.append("</row>");
    }

    private static String columnName(int index) {
        StringBuilder col = new StringBuilder();
        int n = index;
        while (n >= 0) {
            col.insert(0, (char) ('A' + (n % 26)));
            n = (n / 26) - 1;
        }
        return col.toString();
    }

    private static String sanitizeSpreadsheetText(String raw) {
        if (!raw.isEmpty() && (raw.charAt(0) == '=' || raw.charAt(0) == '+' || raw.charAt(0) == '-' || raw.charAt(0) == '@')) {
            return "'" + raw;
        }
        return raw;
    }

    private static String escapeXml(String value) {
        return value.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&apos;");
    }

    private String buildDossiersCsv(List<ApplicationSummaryDto> rows) {
        StringBuilder sb = new StringBuilder("Reference;Client;Produit;Statut;Montant_MAD;Duree_mois;Cree_le;Mis_a_jour_le\r\n");
        for (ApplicationSummaryDto row : rows) {
            sb.append(csvCell(row.reference())).append(';')
              .append(csvCell(row.clientName())).append(';')
              .append(csvCell(row.productLabel())).append(';')
              .append(csvCell(row.status())).append(';')
              .append(csvCell(row.requestedAmount())).append(';')
              .append(csvCell(row.durationMonths())).append(';')
              .append(csvCell(row.createdAt())).append(';')
              .append(csvCell(row.updatedAt())).append("\r\n");
        }
        return sb.toString();
    }

    private String buildCreditsCsv(List<CreditDto> rows) {
        StringBuilder sb = new StringBuilder("Contrat;Dossier;Statut;Capital_initial_MAD;Mensualite_MAD;Capital_restant_MAD;Duree_mois;Date_mise_en_place\r\n");
        for (CreditDto row : rows) {
            sb.append(csvCell(row.reference())).append(';')
              .append(csvCell(row.applicationReference())).append(';')
              .append(csvCell(row.status())).append(';')
              .append(csvCell(row.principalAmount())).append(';')
              .append(csvCell(row.monthlyPayment())).append(';')
              .append(csvCell(row.outstandingPrincipal())).append(';')
              .append(csvCell(row.durationMonths())).append(';')
              .append(csvCell(row.disbursedOn())).append("\r\n");
        }
        return sb.toString();
    }

    private static String csvCell(Object value) {
        if (value == null) return "\"\"";
        String raw = String.valueOf(value);
        // Prevent CSV formula injection when opened in spreadsheet software.
        if (!raw.isEmpty() && (raw.charAt(0) == '=' || raw.charAt(0) == '+' || raw.charAt(0) == '-' || raw.charAt(0) == '@')) {
            raw = "'" + raw;
        }
        return '"' + raw.replace("\"", "\"\"") + '"';
    }
}
