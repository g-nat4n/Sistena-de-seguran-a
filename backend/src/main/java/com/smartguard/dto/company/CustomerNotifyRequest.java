package com.smartguard.dto.company;

import jakarta.validation.constraints.Size;

public record CustomerNotifyRequest(
        Boolean telegramEnabled,
        @Size(max = 500) String telegramChatIds,
        Boolean whatsappEnabled,
        @Size(max = 40) String whatsappPhone
) {
}
