package ma.credit360.modules.simulation.application;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Locale;
import ma.credit360.modules.admin.infrastructure.persistence.entity.CreditProductEntity;
import ma.credit360.modules.admin.infrastructure.persistence.entity.SystemParameterEntity;
import ma.credit360.modules.admin.infrastructure.persistence.repository.CreditProductRepository;
import ma.credit360.modules.admin.infrastructure.persistence.repository.SystemParameterRepository;
import ma.credit360.modules.auth.application.AuditService;
import ma.credit360.modules.client.application.ClientService;
import ma.credit360.modules.simulation.api.dto.CreateSimulationRequest;
import ma.credit360.modules.simulation.api.dto.CreditSimulationDto;
import ma.credit360.modules.simulation.infrastructure.persistence.entity.CreditSimulationEntity;
import ma.credit360.modules.simulation.infrastructure.persistence.repository.CreditSimulationRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CreditSimulationService {
    public record ApplicationSolvency(BigDecimal monthlyPayment, BigDecimal debtRatio,
            BigDecimal repaymentCapacity, boolean eligible, String ineligibilityReason) { }
    public static final String MAX_DEBT_RATIO_PARAMETER = "MAX_DEBT_RATIO_PERCENT";
    private final CreditProductRepository products;
    private final ClientService clients;
    private final SystemParameterRepository parameters;
    private final CreditSimulationRepository simulations;
    private final CreditSimulationCalculator calculator;
    private final AuditService audit;

    public CreditSimulationService(CreditProductRepository products, ClientService clients,
            SystemParameterRepository parameters, CreditSimulationRepository simulations,
            CreditSimulationCalculator calculator, AuditService audit) {
        this.products = products;
        this.clients = clients;
        this.parameters = parameters;
        this.simulations = simulations;
        this.calculator = calculator;
        this.audit = audit;
    }

    @Transactional
    public CreditSimulationDto create(Long actorId, boolean advisorScope, Long clientId,
            CreateSimulationRequest request) {
        String productCode = request.productCode().trim().toUpperCase(Locale.ROOT);
        CreditProductEntity product = products.findById(productCode)
                .filter(CreditProductEntity::isActive)
                .orElseThrow(() -> invalid("ACTIVE_CREDIT_PRODUCT_NOT_FOUND", "Le produit sélectionné est introuvable ou inactif."));
        validateProductInput(product, request);
        if (clientId != null) clients.get(actorId, advisorScope, clientId);

        BigDecimal maximumDebtRatio = loadDebtRatioThreshold();
        CreditSimulationCalculation calculation;
        try {
            calculation = calculator.calculate(request.principalAmount(), request.durationMonths(), product.getAnnualRate(),
                    request.monthlyIncome(), request.monthlyCharges(), maximumDebtRatio);
        } catch (IllegalArgumentException exception) {
            throw invalid("INVALID_SIMULATION", exception.getMessage());
        }

        CreditSimulationEntity saved = simulations.saveAndFlush(new CreditSimulationEntity(clientId, actorId,
                product.getProductCode(), product.getLabel(), request.principalAmount(), request.durationMonths(),
                product.getAnnualRate(), request.monthlyIncome(), request.monthlyCharges(), calculation.monthlyPayment(),
                calculation.debtRatio(), calculation.totalCost(), calculation.interestCost(), calculation.eligible(),
                calculation.ineligibilityReason(), OffsetDateTime.now(ZoneOffset.UTC)));
        audit.recordAdministrative(actorId, "CREDIT_SIMULATION_CREATED", "CREDIT_SIMULATION",
                saved.getId().toString(), "{}");
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public Page<CreditSimulationDto> history(Long actorId, int page, int size) {
        return simulations.findByUserIdOrderByCreatedAtDesc(actorId,
                PageRequest.of(Math.max(0, page), Math.clamp(size, 1, 100))).map(this::toDto);
    }

    @Transactional(readOnly = true)
    public CreditSimulationDto get(Long actorId, Long simulationId) {
        return simulations.findByIdAndUserId(simulationId, actorId).map(this::toDto)
                .orElseThrow(() -> new SimulationException(HttpStatus.NOT_FOUND, "SIMULATION_NOT_FOUND", "Simulation introuvable."));
    }

    /** Replaces the calculation attached to a draft while keeping the prior simulation as immutable history. */
    @Transactional
    public void recalculateForDraft(Long actorId, Long applicationId, Long clientId, String productCode,
            String productLabel, BigDecimal annualRate, BigDecimal amount, int durationMonths,
            BigDecimal monthlyIncome, BigDecimal monthlyCharges) {
        java.util.List<CreditSimulationEntity> previous = simulations.lockByApplicationIdAndUserId(applicationId, actorId);
        previous.forEach(CreditSimulationEntity::detachFromApplication);
        if (!previous.isEmpty()) simulations.saveAllAndFlush(previous);
        CreditSimulationCalculation calculation = calculator.calculate(amount, durationMonths, annualRate,
                monthlyIncome, monthlyCharges, loadDebtRatioThreshold());
        CreditSimulationEntity replacement = new CreditSimulationEntity(clientId, actorId, productCode, productLabel,
                amount, durationMonths, annualRate, monthlyIncome, monthlyCharges, calculation.monthlyPayment(),
                calculation.debtRatio(), calculation.totalCost(), calculation.interestCost(), calculation.eligible(),
                calculation.ineligibilityReason(), OffsetDateTime.now(ZoneOffset.UTC));
        replacement.attachToApplication(applicationId);
        simulations.saveAndFlush(replacement);
    }

    @Transactional(readOnly = true)
    public ApplicationSolvency assessForAnalysis(Long applicationId) {
        CreditSimulationEntity current = simulations.findFirstByApplicationIdOrderByCreatedAtDesc(applicationId)
                .orElseThrow(() -> new SimulationException(HttpStatus.CONFLICT, "APPLICATION_SIMULATION_MISSING",
                        "Le dossier ne possède pas de simulation financière exploitable."));
        BigDecimal threshold = loadDebtRatioThreshold();
        CreditSimulationCalculation calculation = calculator.calculate(current.getPrincipalAmount(),
                current.getDurationMonths(), current.getAnnualRate(), current.getMonthlyIncome(),
                current.getMonthlyCharges(), threshold);
        BigDecimal repaymentCapacity = current.getMonthlyIncome().multiply(threshold)
                .divide(new BigDecimal("100"), 2, java.math.RoundingMode.HALF_UP)
                .subtract(current.getMonthlyCharges()).max(BigDecimal.ZERO);
        return new ApplicationSolvency(calculation.monthlyPayment(), calculation.debtRatio(),
                repaymentCapacity, calculation.eligible(), calculation.ineligibilityReason());
    }

    private void validateProductInput(CreditProductEntity product, CreateSimulationRequest request) {
        if (product.getAnnualRate() == null || product.getAnnualRate().signum() < 0
                || request.principalAmount().compareTo(product.getMinAmount()) < 0
                || request.principalAmount().compareTo(product.getMaxAmount()) > 0
                || request.durationMonths() < product.getMinDurationMonths()
                || request.durationMonths() > product.getMaxDurationMonths()) {
            throw invalid("SIMULATION_OUT_OF_PRODUCT_RANGE", "Le montant ou la durée ne respecte pas les limites du produit actif.");
        }
        if (request.monthlyIncome().signum() <= 0) {
            throw invalid("INVALID_MONTHLY_INCOME", "Le revenu mensuel net doit être strictement positif.");
        }
        if (request.monthlyCharges().signum() < 0) {
            throw invalid("INVALID_MONTHLY_CHARGES", "Les charges mensuelles ne peuvent pas être négatives.");
        }
    }

    private BigDecimal loadDebtRatioThreshold() {
        SystemParameterEntity parameter = parameters.findByParameterKeyAndActiveTrue(MAX_DEBT_RATIO_PARAMETER)
                .orElseThrow(() -> new SimulationException(HttpStatus.INTERNAL_SERVER_ERROR,
                        "SIMULATION_CONFIGURATION_MISSING", "Le paramètre de seuil d’endettement est indisponible."));
        try {
            BigDecimal threshold = new BigDecimal(parameter.getValueText());
            if (threshold.signum() <= 0 || threshold.compareTo(new BigDecimal("100")) > 0) throw new NumberFormatException();
            return threshold;
        } catch (NumberFormatException exception) {
            throw new SimulationException(HttpStatus.INTERNAL_SERVER_ERROR,
                    "SIMULATION_CONFIGURATION_INVALID", "Le paramètre de seuil d’endettement est invalide.");
        }
    }

    private CreditSimulationDto toDto(CreditSimulationEntity entity) {
        return new CreditSimulationDto(entity.getId(), entity.getApplicationId(), entity.getClientId(), entity.getProductCode(),
                entity.getProductLabelSnapshot(), decimal(entity.getPrincipalAmount()), entity.getDurationMonths(),
                decimal(entity.getAnnualRate()), decimal(entity.getMonthlyIncome()), decimal(entity.getMonthlyCharges()),
                decimal(entity.getMonthlyPayment()), decimal(entity.getTotalCost()), decimal(entity.getInterestCost()),
                decimal(entity.getDebtRatio()), entity.isEligible(), entity.getIneligibilityReason(), entity.getCreatedAt());
    }

    private static String decimal(BigDecimal value) { return value == null ? null : value.toPlainString(); }

    private static SimulationException invalid(String code, String message) {
        return new SimulationException(HttpStatus.BAD_REQUEST, code, message);
    }
}
