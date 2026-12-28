package ma.credit360.modules.credit.application;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.Locale;

import org.springframework.stereotype.Component;

/**
 * Dependency-free PDF 1.4 generator for the approved credit contract snapshot.
 * Uses A4 dimensions (595 x 842 pt) and WinAnsiEncoding for French accents.
 */
@Component
public class ContractPdfGenerator {
    private static final Charset WIN_ANSI = Charset.forName("windows-1252");

    public byte[] generate(String applicationReference, int revision, String clientName, String nationalId,
            String productLabel, String amount, int duration, String annualRate) {
        String formattedAmount = formatAmount(amount);
        String formattedRate = formatRate(annualRate);
        String monthlyPayment = computeMonthlyPayment(amount, duration, annualRate);

        StringBuilder s = new StringBuilder();

        // Top corporate blue banner (A4 width = 595, height = 842)
        rectFill(s, 0, 760, 595, 82, 0.059, 0.149, 0.361); // #0F265C deep navy
        rectFill(s, 0, 756, 595, 4, 0.145, 0.388, 0.922);  // #2563EB accent blue

        // Vector logo mark "360°"
        rectFill(s, 42, 776, 46, 46, 0.145, 0.388, 0.922);
        text(s, "F2", 14, 48, 794, 1, 1, 1, "360°");

        // Header branding & contract title
        text(s, "F2", 16, 100, 804, 1, 1, 1, "CRÉDIT 360°");
        text(s, "F1", 9, 100, 789, 0.80, 0.86, 0.96, "CONTRAT DE CRÉDIT — ÉTABLISSEMENT DE DÉMONSTRATION PFE");

        // Reference & version pill on top right
        text(s, "F2", 10, 415, 804, 1, 1, 1, "Dossier : " + safe(applicationReference));
        text(s, "F1", 9, 415, 789, 0.80, 0.86, 0.96, "Version contrat : v" + revision);

        // Demonstration disclaimer banner
        rectFill(s, 42, 712, 511, 28, 0.996, 0.953, 0.780); // soft amber
        rectStroke(s, 42, 712, 511, 28, 0.851, 0.467, 0.024, 0.8);
        text(s, "F2", 8.5, 52, 723, 0.573, 0.251, 0.055,
                "MENTION LÉGALE PFE : Document de démonstration généré automatiquement — sans valeur contractuelle bancaire réelle.");

        // Section 1: Borrower Identification
        sectionHeader(s, 42, 682, 511, "1. IDENTIFICATION DE L'EMPRUNTEUR");
        rectStroke(s, 42, 614, 511, 64, 0.82, 0.85, 0.90, 0.8);
        labelValue(s, 54, 656, "Nom complet :", safe(clientName));
        labelValue(s, 310, 656, "Identifiant national (CIN) :", safe(nationalId));
        labelValue(s, 54, 632, "Référence du dossier :", safe(applicationReference));
        labelValue(s, 310, 632, "Produit de crédit :", safe(productLabel));

        // Section 2: Financial Conditions Table
        sectionHeader(s, 42, 580, 511, "2. CONDITIONS FINANCIÈRES APPROUVÉES");
        int tableTop = 576;
        int rowH = 24;
        String[][] rows = {
            { "Montant du capital approuvé", formattedAmount + " MAD" },
            { "Durée de remboursement", duration + " mois" },
            { "Taux d'intérêt nominal annuel", formattedRate + " %" },
            { "Mensualité indicative (hors assurance)", monthlyPayment },
            { "Devise du contrat", "Dirham marocain (MAD)" },
            { "Modalité de remboursement", "Échéances mensuelles constantes selon échéancier" }
        };

        // Table header
        rectFill(s, 42, tableTop - rowH, 511, rowH, 0.945, 0.961, 0.976);
        rectStroke(s, 42, tableTop - rowH, 511, rowH, 0.82, 0.85, 0.90, 0.8);
        text(s, "F2", 9, 54, tableTop - 16, 0.12, 0.16, 0.23, "Paramètre financier");
        text(s, "F2", 9, 310, tableTop - 16, 0.12, 0.16, 0.23, "Condition retenue");

        for (int i = 0; i < rows.length; i++) {
            int y = tableTop - (i + 2) * rowH;
            if (i % 2 == 1) {
                rectFill(s, 42, y, 511, rowH, 0.973, 0.980, 0.988);
            }
            rectStroke(s, 42, y, 511, rowH, 0.82, 0.85, 0.90, 0.6);
            text(s, "F1", 9, 54, y + 8, 0.28, 0.33, 0.41, rows[i][0]);
            text(s, "F2", 9, 310, y + 8, 0.06, 0.09, 0.16, rows[i][1]);
        }

        // Section 3: Contractual Clauses
        int clausesTop = 374;
        sectionHeader(s, 42, clausesTop, 511, "3. ENGAGEMENT ET VALIDITÉ ÉLECTRONIQUE");
        rectStroke(s, 42, clausesTop - 72, 511, 68, 0.82, 0.85, 0.90, 0.8);
        text(s, "F1", 8.5, 54, clausesTop - 22, 0.20, 0.25, 0.33,
                "Les conditions financières ci-dessus sont extraites de la décision d'octroi enregistrée dans CRÉDIT 360°.");
        text(s, "F1", 8.5, 54, clausesTop - 37, 0.20, 0.25, 0.33,
                "Le présent contrat est soumis à une signature électronique tripartite sécurisée par code OTP à usage unique :");
        text(s, "F1", 8.5, 54, clausesTop - 52, 0.20, 0.25, 0.33,
                "1) Conseiller clientèle   2) Emprunteur (Client)   3) Responsable habilité.");

        // Section 4: Electronic Signatures Block
        int sigTop = 266;
        sectionHeader(s, 42, sigTop, 511, "4. SIGNATURES ÉLECTRONIQUES TRIPARTITES");
        String[] signers = { "1. Conseiller", "2. Client (Emprunteur)", "3. Responsable habilité" };
        int boxW = 163;
        int gap = 11;
        for (int i = 0; i < signers.length; i++) {
            int x = 42 + i * (boxW + gap);
            rectFill(s, x, sigTop - 102, boxW, 98, 0.980, 0.984, 0.992);
            rectStroke(s, x, sigTop - 102, boxW, 98, 0.80, 0.84, 0.90, 0.8);
            text(s, "F2", 9, x + 10, sigTop - 20, 0.059, 0.149, 0.361, signers[i]);
            text(s, "F3", 8, x + 10, sigTop - 36, 0.39, 0.45, 0.55, "Validation OTP sécurisée");
            line(s, x + 10, sigTop - 74, x + boxW - 10, sigTop - 74, 0.75, 0.80, 0.87);
            text(s, "F1", 7.5, x + 10, sigTop - 88, 0.45, 0.50, 0.58, "Horodatage & empreinte SHA-256");
        }

        // Footer
        line(s, 42, 56, 553, 56, 0.82, 0.85, 0.90);
        text(s, "F1", 8, 42, 40, 0.42, 0.47, 0.55,
                "CRÉDIT 360° · Dossier " + safe(applicationReference) + " · Version v" + revision + " · Document de démonstration PFE");
        text(s, "F2", 8, 505, 40, 0.42, 0.47, 0.55, "Page 1 / 1");

        byte[] content = s.toString().getBytes(WIN_ANSI);
        ByteArrayOutputStream pdf = new ByteArrayOutputStream();
        write(pdf, "%PDF-1.4\n");
        int[] offsets = new int[8];
        offsets[1] = pdf.size();
        write(pdf, "1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n");
        offsets[2] = pdf.size();
        write(pdf, "2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n");
        offsets[3] = pdf.size();
        write(pdf, "3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> /Contents 7 0 R >>endobj\n");
        offsets[4] = pdf.size();
        write(pdf, "4 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>endobj\n");
        offsets[5] = pdf.size();
        write(pdf, "5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>endobj\n");
        offsets[6] = pdf.size();
        write(pdf, "6 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>endobj\n");
        offsets[7] = pdf.size();
        write(pdf, "7 0 obj<< /Length " + content.length + " >>stream\n");
        pdf.writeBytes(content);
        write(pdf, "endstream endobj\n");

        int xref = pdf.size();
        write(pdf, "xref\n0 8\n0000000000 65535 f \n");
        for (int i = 1; i <= 7; i++) {
            write(pdf, String.format("%010d 00000 n \n", offsets[i]));
        }
        write(pdf, "trailer<< /Size 8 /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n");
        return pdf.toByteArray();
    }

    private static void sectionHeader(StringBuilder s, int x, int y, int w, String title) {
        rectFill(s, x, y, 4, 14, 0.145, 0.388, 0.922);
        text(s, "F2", 10, x + 10, y + 3, 0.059, 0.149, 0.361, title);
    }

    private static void labelValue(StringBuilder s, int x, int y, String label, String value) {
        text(s, "F1", 8.5, x, y + 10, 0.42, 0.47, 0.55, label);
        text(s, "F2", 9.5, x, y - 2, 0.06, 0.09, 0.16, value);
    }

    private static void rectFill(StringBuilder s, double x, double y, double w, double h, double r, double g, double b) {
        s.append(String.format(Locale.ROOT, "%.3f %.3f %.3f rg %.2f %.2f %.2f %.2f re f\n", r, g, b, x, y, w, h));
    }

    private static void rectStroke(StringBuilder s, double x, double y, double w, double h, double r, double g, double b, double lw) {
        s.append(String.format(Locale.ROOT, "%.2f w %.3f %.3f %.3f RG %.2f %.2f %.2f %.2f re S\n", lw, r, g, b, x, y, w, h));
    }

    private static void line(StringBuilder s, double x1, double y1, double x2, double y2, double r, double g, double b) {
        s.append(String.format(Locale.ROOT, "0.75 w %.3f %.3f %.3f RG %.2f %.2f m %.2f %.2f l S\n", r, g, b, x1, y1, x2, y2));
    }

    private static void text(StringBuilder s, String font, double size, double x, double y, double r, double g, double b, String value) {
        s.append(String.format(Locale.ROOT, "BT /%s %.1f Tf %.3f %.3f %.3f rg %.2f %.2f Td (%s) Tj ET\n",
                font, size, r, g, b, x, y, escape(value)));
    }

    private static String safe(String value) {
        return value == null || value.isBlank() ? "-" : value.trim();
    }

    private static String formatAmount(String raw) {
        try {
            BigDecimal bd = new BigDecimal(raw.trim().replace(',', '.'));
            DecimalFormatSymbols symbols = new DecimalFormatSymbols(Locale.FRENCH);
            symbols.setGroupingSeparator(' ');
            symbols.setDecimalSeparator(',');
            DecimalFormat df = new DecimalFormat("#,##0.00", symbols);
            return df.format(bd);
        } catch (Exception e) {
            return safe(raw);
        }
    }

    private static String formatRate(String raw) {
        try {
            BigDecimal bd = new BigDecimal(raw.trim().replace(',', '.')).setScale(2, RoundingMode.HALF_UP);
            return bd.toPlainString().replace('.', ',');
        } catch (Exception e) {
            return safe(raw);
        }
    }

    private static String computeMonthlyPayment(String amountRaw, int duration, String rateRaw) {
        try {
            if (duration <= 0) return "Selon échéancier";
            BigDecimal principal = new BigDecimal(amountRaw.trim().replace(',', '.'));
            BigDecimal annual = new BigDecimal(rateRaw.trim().replace(',', '.'));
            BigDecimal monthlyRate = annual.divide(BigDecimal.valueOf(1200), 10, RoundingMode.HALF_UP);
            if (monthlyRate.compareTo(BigDecimal.ZERO) == 0) {
                return formatAmount(principal.divide(BigDecimal.valueOf(duration), 2, RoundingMode.HALF_UP).toPlainString()) + " MAD";
            }
            double r = monthlyRate.doubleValue();
            double factor = Math.pow(1 + r, -duration);
            BigDecimal payment = principal.multiply(BigDecimal.valueOf(r / (1 - factor)), MathContext.DECIMAL64)
                    .setScale(2, RoundingMode.HALF_UP);
            return formatAmount(payment.toPlainString()) + " MAD";
        } catch (Exception e) {
            return "Selon échéancier";
        }
    }

    private static String escape(String value) {
        return value.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)");
    }

    private static void write(ByteArrayOutputStream out, String value) {
        out.writeBytes(value.getBytes(StandardCharsets.US_ASCII));
    }
}
