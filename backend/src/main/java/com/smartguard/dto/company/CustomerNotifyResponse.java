package com.smartguard.dto.company;

public record CustomerNotifyResponse(
        Long customerId,
        String customerName,
        boolean telegramEnabled,
        String telegramChatIds,
        boolean whatsappEnabled,
        String whatsappPhone
) {
}
