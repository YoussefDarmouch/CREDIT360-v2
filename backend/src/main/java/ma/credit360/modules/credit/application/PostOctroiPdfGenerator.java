package ma.credit360.modules.credit.application;

import java.io.ByteArrayOutputStream;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Component;

/**
 * Dependency-free PDF 1.4 generator for post-disbursement documents
 * (Mise en demeure, mainlevée, avenant). Uses A4 dimensions (595 x 842 pt)
 * and WinAnsiEncoding for proper French accents.
 */
@Component
public class PostOctroiPdfGenerator {
    private static final Charset WIN_ANSI = Charset.forName("windows-1252");

    public byte[] generate(String title, List<String> lines) {
        StringBuilder s = new StringBuilder();

        // Top corporate blue banner (A4 width = 595, height = 842)
        rectFill(s, 0, 760, 595, 82, 0.059, 0.149, 0.361); // #0F265C deep navy
        rectFill(s, 0, 756, 595, 4, 0.145, 0.388, 0.922);  // #2563EB accent blue

        // Vector logo mark "360°"
        rectFill(s, 42, 776, 46, 46, 0.145, 0.388, 0.922);
        text(s, "F2", 14, 48, 794, 1, 1, 1, "360°");

        // Header branding & document title
        text(s, "F2", 16, 100, 804, 1, 1, 1, "CRÉDIT 360°");
        text(s, "F1", 9, 100, 789, 0.80, 0.86, 0.96, safe(title));

        // Demonstration disclaimer banner
        rectFill(s, 42, 712, 511, 28, 0.996, 0.953, 0.780);
        rectStroke(s, 42, 712, 511, 28, 0.851, 0.467, 0.024, 0.8);
        text(s, "F2", 8.5, 52, 723, 0.573, 0.251, 0.055,
                "MENTION LÉGALE PFE : Document de démonstration généré automatiquement — sans valeur juridique réelle.");

        // Section header
        rectFill(s, 42, 682, 4, 14, 0.145, 0.388, 0.922);
        text(s, "F2", 10, 52, 685, 0.059, 0.149, 0.361, "DÉTAILS DU DOCUMENT");

        // Content card
        int cardTop = 674;
        int cardHeight = Math.max(180, lines.size() * 24 + 36);
        int cardBottom = cardTop - cardHeight;
        rectStroke(s, 42, cardBottom, 511, cardHeight, 0.82, 0.85, 0.90, 0.8);

        int y = cardTop - 26;
        for (String raw : lines) {
            if (y < 90) break;
            String line = safe(raw);
            int colon = line.indexOf(':');
            if (colon > 0 && colon < 32) {
                String label = line.substring(0, colon + 1).trim();
                String val = line.substring(colon + 1).trim();
                text(s, "F1", 9.5, 56, y, 0.42, 0.47, 0.55, label);
                text(s, "F2", 9.5, 195, y, 0.06, 0.09, 0.16, val);
            } else {
                text(s, "F1", 9.5, 56, y, 0.20, 0.25, 0.33, line);
            }
            y -= 24;
        }

        // Footer
        line(s, 42, 56, 553, 56, 0.82, 0.85, 0.90);
        text(s, "F1", 8, 42, 40, 0.42, 0.47, 0.55,
                "CRÉDIT 360° · Suivi post-octroi · Document de démonstration PFE");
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

    private static String escape(String value) {
        return value.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)");
    }

    private static void write(ByteArrayOutputStream out, String value) {
        out.writeBytes(value.getBytes(StandardCharsets.US_ASCII));
    }
}
