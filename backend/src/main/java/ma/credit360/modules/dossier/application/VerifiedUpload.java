package ma.credit360.modules.dossier.application;

public record VerifiedUpload(String originalName, String mediaType, byte[] content) {
    public VerifiedUpload { content = content.clone(); }
    @Override public byte[] content() { return content.clone(); }
}
