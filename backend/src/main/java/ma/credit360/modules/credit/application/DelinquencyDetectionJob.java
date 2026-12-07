package ma.credit360.modules.credit.application;

import java.time.LocalDate;
import java.time.ZoneOffset;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class DelinquencyDetectionJob {
    private final PostDisbursementService service;
    public DelinquencyDetectionJob(PostDisbursementService service) { this.service=service; }
    @Scheduled(cron="${credit360.post-disbursement.delinquency-cron:0 0 2 * * *}",zone="UTC")
    public void detect() { service.detectDelinquencies(LocalDate.now(ZoneOffset.UTC)); }
}
