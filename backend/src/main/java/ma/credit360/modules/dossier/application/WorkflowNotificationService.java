package ma.credit360.modules.dossier.application;

import ma.credit360.modules.dossier.api.dto.WorkflowNotificationDto;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.WorkflowNotificationEntity;
import ma.credit360.modules.dossier.infrastructure.persistence.repository.WorkflowNotificationRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WorkflowNotificationService {
    private final WorkflowNotificationRepository notifications;

    public WorkflowNotificationService(WorkflowNotificationRepository notifications) {
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public Page<WorkflowNotificationDto> list(Long recipientId, int page, int size) {
        return notifications.findByRecipientUserIdOrderByCreatedAtDesc(recipientId,
                PageRequest.of(Math.max(0, page), Math.clamp(size, 1, 100))).map(this::dto);
    }

    @Transactional(readOnly = true)
    public long unreadCount(Long recipientId) {
        return notifications.countByRecipientUserIdAndReadAtIsNull(recipientId);
    }

    @Transactional
    public WorkflowNotificationDto markRead(Long recipientId, Long notificationId) {
        WorkflowNotificationEntity notification = notifications.lockForRecipient(notificationId, recipientId)
                .orElseThrow(() -> new DossierException(HttpStatus.FORBIDDEN, "NOTIFICATION_OUT_OF_SCOPE",
                        "Cette notification ne vous est pas destinée."));
        notification.markRead();
        return dto(notifications.saveAndFlush(notification));
    }

    private WorkflowNotificationDto dto(WorkflowNotificationEntity n) {
        return new WorkflowNotificationDto(n.getId(), n.getApplicationId(), n.getTitle(), n.getMessage(),
                n.getNotificationType(), n.getReadAt() != null, n.getCreatedAt(), n.getReadAt());
    }
}
