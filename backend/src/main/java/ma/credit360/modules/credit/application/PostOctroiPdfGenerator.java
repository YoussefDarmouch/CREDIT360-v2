package ma.credit360.modules.credit.application;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
public class PostOctroiPdfGenerator {
    public byte[] generate(String title, List<String> lines) {
        StringBuilder stream = new StringBuilder("BT /F1 11 Tf 50 790 Td 15 TL\n");
        stream.append('(').append(ascii(title)).append(") Tj T*\n");
        for (String line : lines) stream.append('(').append(escape(ascii(line))).append(") Tj T*\n");
        stream.append("ET\n");
        byte[] content = stream.toString().getBytes(StandardCharsets.US_ASCII);
        ByteArrayOutputStream pdf = new ByteArrayOutputStream(); write(pdf, "%PDF-1.4\n");
        int[] offsets = new int[6];
        offsets[1] = pdf.size(); write(pdf, "1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n");
        offsets[2] = pdf.size(); write(pdf, "2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n");
        offsets[3] = pdf.size(); write(pdf, "3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>endobj\n");
        offsets[4] = pdf.size(); write(pdf, "4 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>endobj\n");
        offsets[5] = pdf.size(); write(pdf, "5 0 obj<< /Length " + content.length + " >>stream\n"); pdf.writeBytes(content); write(pdf, "endstream endobj\n");
        int xref = pdf.size(); write(pdf, "xref\n0 6\n0000000000 65535 f \n");
        for (int i = 1; i <= 5; i++) write(pdf, String.format("%010d 00000 n \n", offsets[i]));
        write(pdf, "trailer<< /Size 6 /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n"); return pdf.toByteArray();
    }
    private static String ascii(String value) { return "(" + escape(Normalizer.normalize(value, Normalizer.Form.NFD).replaceAll("\\p{M}+", "").replaceAll("[^\\x20-\\x7E]", "?")) + ")"; }
    private static String escape(String value) { return value.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)"); }
    private static void write(ByteArrayOutputStream out, String value) { out.writeBytes(value.getBytes(StandardCharsets.US_ASCII)); }
}
