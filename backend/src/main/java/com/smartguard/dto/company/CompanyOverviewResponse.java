package com.smartguard.dto.company;

public record CompanyOverviewResponse(
        long customers,
        long activeCustomers,
        long stores,
        long cameras,
        long gateways,
        long gatewaysOnline,
        long gatewaysPending,
        long alertsToday,
        long alertsUnderReview,
        long alertsConfirmed
) {
}
