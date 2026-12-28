package ma.credit360.modules.report.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import ma.credit360.modules.auth.application.AuditService;
import ma.credit360.modules.credit.api.dto.CreditDto;
import ma.credit360.modules.credit.application.CreditLifecycleService;
import ma.credit360.modules.dossier.api.dto.ApplicationSummaryDto;
import ma.credit360.modules.dossier.application.DossierException;
import ma.credit360.modules.dossier.application.DossierService;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;

class ReportExportServiceTest {

    @Test
    void exportsDossiersCsvEscapingFormulaInjectionAndAuditsExport() {
        DossierService dossiers = mock(DossierService.class);
        CreditLifecycleService credits = mock(CreditLifecycleService.class);
        AuditService audit = mock(AuditService.class);
        var service = new ReportExportService(dossiers, credits, audit);

        var row = new ApplicationSummaryDto(1L, "D-100", 5L, "=CMD()", "DEMO_AUTO", "Automobile",
                "EN_ANALYSE", new BigDecimal("120000.00"), 48, OffsetDateTime.parse("2026-12-01T10:00:00Z"),
                OffsetDateTime.parse("2026-12-02T10:00:00Z"));
        when(dossiers.list(9L, true, null, null, 0, 500)).thenReturn(new PageImpl<>(List.of(row)));

        var result = service.export(9L, true, "dossiers", null, null, "csv");
        String text = new String(result.content(), StandardCharsets.UTF_8);

        assertThat(result.filename()).isEqualTo("rapport-dossiers.csv");
        assertThat(text).contains("\"D-100\";\"'=CMD()\";\"Automobile\";\"EN_ANALYSE\";\"120000.00\";\"48\"");
        verify(audit).recordAdministrative(9L, "REPORT_EXPORTED", "REPORT", "dossiers", "{\"format\":\"csv\",\"rows\":1}");
    }

    @Test
    void exportsCreditsCsvAndAuditsExport() {
        DossierService dossiers = mock(DossierService.class);
        CreditLifecycleService credits = mock(CreditLifecycleService.class);
        AuditService audit = mock(AuditService.class);
        var service = new ReportExportService(dossiers, credits, audit);

        var credit = new CreditDto(4L, "CRD-1", "D-100", new BigDecimal("100000.00"), new BigDecimal("5.000000"),
                36, new BigDecimal("2997.09"), new BigDecimal("95000.00"), "MAD", LocalDate.of(2026, 12, 1), "ACTIF");
        when(credits.listCredits(9L, false)).thenReturn(List.of(credit));

        var result = service.export(9L, false, "credits", null, null, "csv");
        String text = new String(result.content(), StandardCharsets.UTF_8);

        assertThat(result.filename()).isEqualTo("rapport-credits.csv");
        assertThat(text).contains("\"CRD-1\";\"D-100\";\"ACTIF\";\"100000.00\";\"2997.09\";\"95000.00\";\"36\"");
        verify(audit).recordAdministrative(9L, "REPORT_EXPORTED", "REPORT", "credits", "{\"format\":\"csv\",\"rows\":1}");
    }

    @Test
    void exportsDossiersXlsxWithValidWorkbookAndAuditsExport() throws Exception {
        DossierService dossiers = mock(DossierService.class);
        CreditLifecycleService credits = mock(CreditLifecycleService.class);
        AuditService audit = mock(AuditService.class);
        var service = new ReportExportService(dossiers, credits, audit);

        var row = new ApplicationSummaryDto(1L, "D-100", 5L, "=CMD()", "DEMO_AUTO", "Crédit automobile démo",
                "EN_ANALYSE", new BigDecimal("120000.00"), 48, OffsetDateTime.parse("2026-12-01T10:00:00Z"),
                OffsetDateTime.parse("2026-12-02T10:00:00Z"));
        when(dossiers.list(9L, true, null, null, 0, 500)).thenReturn(new PageImpl<>(List.of(row)));

        var result = service.export(9L, true, "dossiers", null, null, "xlsx");
        Map<String, String> entries = unzipEntries(result.content());

        assertThat(result.filename()).isEqualTo("rapport-dossiers.xlsx");
        assertThat(result.mediaType()).isEqualTo("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        assertThat(entries).containsKeys("[Content_Types].xml", "xl/workbook.xml", "xl/styles.xml", "xl/worksheets/sheet1.xml");
        assertThat(entries.get("xl/styles.xml")).contains("FF2563EB", "#,##0.00");
        assertThat(entries.get("xl/worksheets/sheet1.xml"))
                .contains("Référence", "D-100", "&apos;=CMD()", "Crédit automobile démo", "120000.00",
                        "2026-12-01 10:00", "state=\"frozen\"", "<autoFilter ref=\"A1:H2\"/>");
        verify(audit).recordAdministrative(9L, "REPORT_EXPORTED", "REPORT", "dossiers", "{\"format\":\"xlsx\",\"rows\":1}");
    }

    @Test
    void rejectsUnsupportedFormatOrType() {
        var service = new ReportExportService(mock(DossierService.class), mock(CreditLifecycleService.class), mock(AuditService.class));
        assertThatThrownBy(() -> service.export(9L, true, "dossiers", null, null, "pdf"))
                .isInstanceOf(DossierException.class);
        assertThatThrownBy(() -> service.export(9L, true, "unknown", null, null, "csv"))
                .isInstanceOf(DossierException.class);
    }

    private static Map<String, String> unzipEntries(byte[] content) throws Exception {
        Map<String, String> entries = new HashMap<>();
        try (ZipInputStream zip = new ZipInputStream(new ByteArrayInputStream(content), StandardCharsets.UTF_8)) {
            ZipEntry entry;
            while ((entry = zip.getNextEntry()) != null) {
                entries.put(entry.getName(), new String(zip.readAllBytes(), StandardCharsets.UTF_8));
            }
        }
        return entries;
    }
}
