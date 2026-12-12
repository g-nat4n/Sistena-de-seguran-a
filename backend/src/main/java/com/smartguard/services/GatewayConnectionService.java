package com.smartguard.services;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartguard.dto.company.GatewayConnectionRequest;
import com.smartguard.dto.company.GatewayHealthResponse;
import com.smartguard.dto.company.GatewayRemoteAlertItem;
import com.smartguard.dto.company.GatewayRemoteCameraItem;
import com.smartguard.dto.company.GatewayResponse;
import com.smartguard.entities.Camera;
import com.smartguard.entities.Customer;
import com.smartguard.entities.Gateway;
import com.smartguard.entities.Store;
import com.smartguard.entities.enums.CameraStatus;
import com.smartguard.entities.enums.GatewayStatus;
import com.smartguard.entities.enums.GatewayType;
import com.smartguard.entities.enums.StreamState;
import com.smartguard.exceptions.BusinessException;
import com.smartguard.exceptions.ResourceNotFoundException;
import com.smartguard.entities.User;
import com.smartguard.repositories.CameraRepository;
import com.smartguard.repositories.GatewayRepository;
import com.smartguard.repositories.UserRepository;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class GatewayConnectionService {

    private static final Duration HTTP_TIMEOUT = Duration.ofSeconds(5);

    private final GatewayRepository gatewayRepository;
    private final CameraRepository cameraRepository;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(HTTP_TIMEOUT)
            .build();

    @Transactional
    public GatewayResponse updateConnection(Long gatewayId, GatewayConnectionRequest request) {
        Gateway gateway = requireGateway(gatewayId);
        if (request.gatewayType() != null && !request.gatewayType().isBlank()) {
            gateway.setGatewayType(parseGatewayType(request.gatewayType()));
        }
        if (request.apiBaseUrl() != null) {
            gateway.setApiBaseUrl(blankToNull(request.apiBaseUrl()));
        }
        if (request.viewerBaseUrl() != null) {
            gateway.setViewerBaseUrl(blankToNull(request.viewerBaseUrl()));
        }
        if (request.publicHost() != null) {
            gateway.setPublicHost(blankToNull(request.publicHost()));
        }
        if (request.notes() != null) {
            gateway.setNotes(blankToNull(request.notes()));
        }
        return toGateway(gatewayRepository.save(gateway));
    }

    @Transactional
    public GatewayHealthResponse checkHealth(Long gatewayId) {
        Gateway gateway = requireGateway(gatewayId);
        String apiBase = normalizeApiBase(gateway.getApiBaseUrl());
        if (apiBase == null) {
            throw new BusinessException("Configure apiBaseUrl do site antes de testar a conexão");
        }

        Instant checkedAt = Instant.now();
        long started = System.nanoTime();
        try {
            HttpRequest request = HttpRequest.newBuilder(URI.create(apiBase + "/health"))
                    .timeout(HTTP_TIMEOUT)
                    .GET()
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            long latencyMs = (System.nanoTime() - started) / 1_000_000L;
            boolean online = response.statusCode() >= 200 && response.statusCode() < 300;
            gateway.setStatus(online ? GatewayStatus.ONLINE : GatewayStatus.OFFLINE);
            if (online) {
                gateway.setLastSeenAt(checkedAt);
            }
            gatewayRepository.save(gateway);
            return new GatewayHealthResponse(
                    gateway.getId(),
                    online,
                    gateway.getStatus().name(),
                    checkedAt,
                    online ? "PC SmartGuard alcançável via VPN" : "Resposta HTTP " + response.statusCode(),
                    response.statusCode(),
                    latencyMs
            );
        } catch (Exception ex) {
            long latencyMs = (System.nanoTime() - started) / 1_000_000L;
            gateway.setStatus(GatewayStatus.OFFLINE);
            gatewayRepository.save(gateway);
            return new GatewayHealthResponse(
                    gateway.getId(),
                    false,
                    GatewayStatus.OFFLINE.name(),
                    checkedAt,
                    "Sem alcance ao PC (VPN/API): " + shortMessage(ex),
                    null,
                    latencyMs
            );
        }
    }

    @Transactional(readOnly = true)
    public List<GatewayRemoteCameraItem> remoteCameras(Long gatewayId) {
        Gateway gateway = requireGateway(gatewayId);
        String apiBase = normalizeApiBase(gateway.getApiBaseUrl());
        if (apiBase == null) {
            throw new BusinessException("Configure apiBaseUrl do site");
        }

        try {
            JsonNode root = fetchSiteOverview(apiBase, gateway.getDeviceKey());
            JsonNode cameras = root.path("cameras");
            if (cameras.isArray() && !cameras.isEmpty()) {
                List<GatewayRemoteCameraItem> items = new ArrayList<>();
                for (JsonNode node : cameras) {
                    items.add(parseRemoteCamera(node, gateway.getViewerBaseUrl()));
                }
                return items;
            }
        } catch (BusinessException ex) {
            throw ex;
        } catch (Exception ex) {
            // fallback abaixo
        }

        return fallbackCamerasFromRegistry(gateway);
    }

    @Transactional(readOnly = true)
    public List<GatewayRemoteAlertItem> remoteAlerts(Long gatewayId) {
        Gateway gateway = requireGateway(gatewayId);
        String apiBase = normalizeApiBase(gateway.getApiBaseUrl());
        if (apiBase == null) {
            throw new BusinessException("Configure apiBaseUrl do site");
        }

        try {
            JsonNode root = fetchSiteOverview(apiBase, gateway.getDeviceKey());
            JsonNode alerts = root.path("alerts");
            List<GatewayRemoteAlertItem> items = new ArrayList<>();
            if (alerts.isArray()) {
                for (JsonNode node : alerts) {
                    items.add(new GatewayRemoteAlertItem(
                            longOrNull(node.get("id")),
                            text(node, "type"),
                            text(node, "priority"),
                            text(node, "status"),
                            text(node, "description"),
                            instantOrNull(node.get("occurredAt")),
                            longOrNull(node.get("cameraId")),
                            text(node, "cameraName")
                    ));
                }
            }
            return items;
        } catch (BusinessException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new BusinessException("Falha ao ler alertas do site: " + shortMessage(ex));
        }
    }

    private JsonNode fetchSiteOverview(String apiBase, String deviceKey) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create(apiBase + "/gateway/site-overview"))
                .timeout(HTTP_TIMEOUT)
                .header("X-Device-Key", deviceKey)
                .GET()
                .build();
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() == 404) {
            throw new BusinessException("Site sem endpoint de overview (atualize o SmartGuard da loja)");
        }
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new BusinessException("Site respondeu HTTP " + response.statusCode() + " no overview remoto");
        }
        return objectMapper.readTree(response.body());
    }

    private List<GatewayRemoteCameraItem> fallbackCamerasFromRegistry(Gateway gateway) {
        Store store = gateway.getStore();
        List<Camera> cameras;
        if (store != null) {
            cameras = cameraRepository.findByStoreIdOrderByNameAsc(store.getId());
        } else {
            cameras = List.of();
        }
        String viewerBase = normalizeViewerBase(gateway.getViewerBaseUrl());
        List<GatewayRemoteCameraItem> items = new ArrayList<>();
        for (Camera camera : cameras) {
            String viewerUrl = null;
            String whepUrl = null;
            if (viewerBase != null && camera.getIdentifier() != null && !camera.getIdentifier().isBlank()) {
                String path = "smartguard/" + sanitizeSegment(camera.getIdentifier());
                viewerUrl = viewerBase + "/" + path;
                whepUrl = viewerUrl + "/whep";
            }
            boolean online = camera.getStatus() == CameraStatus.ONLINE
                    || camera.getStreamState() == StreamState.CONNECTED;
            items.add(new GatewayRemoteCameraItem(
                    camera.getId(),
                    camera.getName(),
                    camera.getIdentifier(),
                    camera.getStatus() == null ? null : camera.getStatus().name(),
                    camera.getStreamState() == null ? null : camera.getStreamState().name(),
                    camera.getLastSeenAt(),
                    online,
                    viewerUrl,
                    whepUrl
            ));
        }
        if (items.isEmpty()) {
            throw new BusinessException(
                    "VPN/PC sem overview remoto e sem câmeras da loja no cloud. Verifique apiBaseUrl e o túnel."
            );
        }
        return items;
    }

    private GatewayRemoteCameraItem parseRemoteCamera(JsonNode node, String gatewayViewerBase) {
        String viewerUrl = text(node, "viewerUrl");
        String whepUrl = text(node, "whepUrl");
        String identifier = text(node, "identifier");
        if (viewerUrl == null) {
            String base = normalizeViewerBase(gatewayViewerBase);
            if (base != null && identifier != null) {
                viewerUrl = base + "/smartguard/" + sanitizeSegment(identifier);
                whepUrl = viewerUrl + "/whep";
            }
        }
        Boolean onlineNode = node.hasNonNull("online") ? node.get("online").asBoolean() : null;
        boolean online = onlineNode != null
                ? onlineNode
                : "ONLINE".equalsIgnoreCase(text(node, "status"))
                || "CONNECTED".equalsIgnoreCase(text(node, "streamState"));
        return new GatewayRemoteCameraItem(
                longOrNull(node.get("id")),
                text(node, "name"),
                identifier,
                text(node, "status"),
                text(node, "streamState"),
                instantOrNull(node.get("lastSeenAt")),
                online,
                viewerUrl,
                whepUrl
        );
    }

    private Gateway requireGateway(Long gatewayId) {
        Gateway gateway = gatewayRepository.findById(gatewayId)
                .orElseThrow(() -> new ResourceNotFoundException("Gateway não encontrado"));
        assertCustomerAccess(gateway.getCustomer().getId());
        return gateway;
    }

    private void assertCustomerAccess(Long customerId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null) {
            return;
        }
        boolean customerUser = auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_CUSTOMER_USER".equals(a.getAuthority()));
        if (!customerUser) {
            return;
        }
        Long mine = userRepository.findByEmail(auth.getName())
                .map(User::getCustomer)
                .map(Customer::getId)
                .orElse(null);
        if (mine == null || !mine.equals(customerId)) {
            throw new BusinessException("Acesso negado a este gateway");
        }
    }

    private GatewayResponse toGateway(Gateway gateway) {
        Customer customer = gateway.getCustomer();
        Store store = gateway.getStore();
        GatewayType type = gateway.getGatewayType() == null ? GatewayType.GENERIC : gateway.getGatewayType();
        return new GatewayResponse(
                gateway.getId(),
                customer.getId(),
                customer.getName(),
                store == null ? null : store.getId(),
                store == null ? null : store.getName(),
                gateway.getDeviceKey(),
                gateway.getName(),
                type.name(),
                gateway.getStatus().name(),
                gateway.getLastSeenAt(),
                gateway.getNotes(),
                gateway.getSnapshotUrl(),
                gateway.getHlsUrl(),
                gateway.getApiBaseUrl(),
                gateway.getViewerBaseUrl(),
                gateway.getPublicHost()
        );
    }

    private static GatewayType parseGatewayType(String raw) {
        try {
            return GatewayType.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new BusinessException("Tipo de gateway inválido: " + raw);
        }
    }

    private static String normalizeApiBase(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String value = raw.trim();
        while (value.endsWith("/")) {
            value = value.substring(0, value.length() - 1);
        }
        if (!value.endsWith("/api")) {
            if (value.endsWith("/api/")) {
                value = value.substring(0, value.length() - 1);
            } else {
                value = value + "/api";
            }
        }
        return value;
    }

    private static String normalizeViewerBase(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String value = raw.trim();
        while (value.endsWith("/")) {
            value = value.substring(0, value.length() - 1);
        }
        return value;
    }

    private static String sanitizeSegment(String value) {
        return value.trim().toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9._/-]+", "-")
                .replaceAll("/+", "/")
                .replaceAll("(^/+|/+$)", "");
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static String shortMessage(Exception ex) {
        String msg = ex.getMessage();
        if (msg == null || msg.isBlank()) {
            return ex.getClass().getSimpleName();
        }
        return msg.length() > 180 ? msg.substring(0, 180) + "…" : msg;
    }

    private static String text(JsonNode node, String field) {
        JsonNode child = node.get(field);
        if (child == null || child.isNull()) {
            return null;
        }
        String value = child.asText();
        return value == null || value.isBlank() ? null : value;
    }

    private static Long longOrNull(JsonNode node) {
        if (node == null || node.isNull() || !node.isNumber()) {
            return null;
        }
        return node.asLong();
    }

    private static Instant instantOrNull(JsonNode node) {
        if (node == null || node.isNull()) {
            return null;
        }
        try {
            return Instant.parse(node.asText());
        } catch (Exception ex) {
            return null;
        }
    }
}
