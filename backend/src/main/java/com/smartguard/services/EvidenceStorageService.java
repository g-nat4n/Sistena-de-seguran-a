package com.smartguard.services;

import com.smartguard.exceptions.BusinessException;
import com.smartguard.runtime.AppPaths;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@Service
public class EvidenceStorageService {

    private static final Logger log = LoggerFactory.getLogger(EvidenceStorageService.class);

    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg",
            "image/png",
            "image/webp",
            "video/webm",
            "video/mp4",
            "video/quicktime",
            "video/x-msvideo",
            "video/avi"
    );

    private static final Map<String, String> EXTENSION_TO_TYPE = Map.of(
            ".jpg", "image/jpeg",
            ".jpeg", "image/jpeg",
            ".png", "image/png",
            ".webp", "image/webp",
            ".webm", "video/webm",
            ".mp4", "video/mp4",
            ".m4v", "video/mp4",
            ".mov", "video/quicktime",
            ".avi", "video/x-msvideo"
    );

    private final Path root;

    public EvidenceStorageService(AppPaths appPaths) {
        this.root = appPaths.evidenceDir();
        try {
            Files.createDirectories(this.root);
        } catch (IOException ex) {
            throw new IllegalStateException("Não foi possível criar diretório de evidências: " + this.root, ex);
        }
    }

    public record StoredEvidence(String filename, String mediaType, String url, long sizeBytes) {
    }

    public Path root() {
        return root;
    }

    public StoredEvidence store(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException("Arquivo de evidência vazio.");
        }

        String contentType = resolveContentType(file);
        if (!ALLOWED_CONTENT_TYPES.contains(contentType)) {
            throw new BusinessException(
                    "Tipo de arquivo não suportado (" + contentType + "). Use mp4, webm ou mov."
            );
        }

        try {
            return storeBytes(file.getBytes(), contentType, file.getOriginalFilename());
        } catch (IOException ex) {
            throw new BusinessException("Falha ao gravar evidência: " + ex.getMessage());
        }
    }

    public StoredEvidence storeBytes(byte[] bytes, String contentType, String originalFilename) {
        if (bytes == null || bytes.length == 0) {
            throw new BusinessException("Arquivo de evidência vazio.");
        }
        // Limite ~12MB por evidência no ingest do gateway
        if (bytes.length > 12 * 1024 * 1024) {
            throw new BusinessException("Evidência maior que 12MB.");
        }
        String normalized = normalizeContentType(contentType);
        if (!ALLOWED_CONTENT_TYPES.contains(normalized)) {
            String inferred = inferFromFilename(originalFilename);
            if (inferred == null || !ALLOWED_CONTENT_TYPES.contains(inferred)) {
                throw new BusinessException(
                        "Tipo de arquivo não suportado (" + normalized + "). Use jpg, png, mp4 ou webm."
                );
            }
            normalized = inferred;
        }

        String extension = extensionFor(normalized, originalFilename);
        String filename = "ev-" + UUID.randomUUID().toString().replace("-", "") + extension;
        Path target = root.resolve(filename).normalize();
        if (!target.startsWith(root)) {
            throw new BusinessException("Caminho de evidência inválido.");
        }

        try {
            Files.write(target, bytes);
        } catch (IOException ex) {
            throw new BusinessException("Falha ao gravar evidência: " + ex.getMessage());
        }

        String url;
        try {
            url = ServletUriComponentsBuilder.fromCurrentContextPath()
                    .path("/api/evidence/files/")
                    .path(filename)
                    .toUriString();
        } catch (IllegalStateException ex) {
            // Fora de request HTTP (job) — URL relativa funciona via nginx /api
            url = "/api/evidence/files/" + filename;
        }

        return new StoredEvidence(filename, normalized, url, bytes.length);
    }

    public StoredEvidence storeBase64(String base64, String contentType, String fallbackExt) {
        if (base64 == null || base64.isBlank()) {
            throw new BusinessException("Evidência Base64 vazia.");
        }
        String raw = base64.trim();
        String type = contentType;
        if (raw.startsWith("data:") && raw.contains(",")) {
            int comma = raw.indexOf(',');
            String header = raw.substring(5, comma);
            raw = raw.substring(comma + 1);
            int semi = header.indexOf(';');
            if (semi > 0) {
                type = header.substring(0, semi);
            }
        }
        byte[] bytes;
        try {
            bytes = java.util.Base64.getDecoder().decode(raw);
        } catch (IllegalArgumentException ex) {
            throw new BusinessException("Base64 de evidência inválido.");
        }
        String name = "upload" + (fallbackExt == null ? ".bin" : fallbackExt);
        return storeBytes(bytes, type, name);
    }

    public Path resolve(String filename) {
        if (filename == null || filename.isBlank() || filename.contains("..") || filename.contains("/") || filename.contains("\\")) {
            throw new BusinessException("Nome de evidência inválido.");
        }
        Path target = root.resolve(filename).normalize();
        if (!target.startsWith(root) || !Files.exists(target)) {
            throw new BusinessException("Evidência não encontrada.");
        }
        return target;
    }

    /** Apaga arquivo local se a URL apontar para este diretório de evidências. URLs externas são ignoradas. */
    public boolean deleteIfPresent(String mediaUrl) {
        String filename = filenameFromUrl(mediaUrl);
        if (filename == null) {
            return false;
        }
        Path target = root.resolve(filename).normalize();
        if (!target.startsWith(root.normalize())) {
            return false;
        }
        try {
            return Files.deleteIfExists(target);
        } catch (IOException ex) {
            log.warn("Falha ao apagar evidência {}: {}", filename, ex.getMessage());
            return false;
        }
    }

    /** Remove arquivos órfãos no disco com mtime anterior ao corte (ex.: retenção). */
    public int purgeFilesOlderThan(Instant cutoff) {
        if (cutoff == null || !Files.isDirectory(root)) {
            return 0;
        }
        int removed = 0;
        try (Stream<Path> stream = Files.list(root)) {
            for (Path path : stream.toList()) {
                if (!Files.isRegularFile(path)) {
                    continue;
                }
                try {
                    FileTime modified = Files.getLastModifiedTime(path);
                    if (modified.toInstant().isBefore(cutoff)) {
                        Files.deleteIfExists(path);
                        removed++;
                    }
                } catch (IOException ex) {
                    log.warn("Falha ao limpar evidência antiga {}: {}", path.getFileName(), ex.getMessage());
                }
            }
        } catch (IOException ex) {
            log.warn("Falha ao listar evidências para retenção: {}", ex.getMessage());
        }
        return removed;
    }

    public static String filenameFromUrl(String mediaUrl) {
        if (mediaUrl == null || mediaUrl.isBlank()) {
            return null;
        }
        String raw = mediaUrl.trim();
        int q = raw.indexOf('?');
        if (q >= 0) {
            raw = raw.substring(0, q);
        }
        // Só apaga arquivos servidos pelo próprio backend / AI local — evita tocar em demos externas
        String lower = raw.toLowerCase(Locale.ROOT);
        boolean looksLocal = lower.contains("/api/evidence/files/")
                || lower.contains("/evidence/")
                || (!lower.startsWith("http://") && !lower.startsWith("https://"));
        if (!looksLocal && (lower.contains("unsplash") || lower.contains("picsum") || lower.contains("placehold"))) {
            return null;
        }
        if (lower.startsWith("http://") || lower.startsWith("https://")) {
            if (!lower.contains("/evidence/") && !lower.contains("/api/evidence/files/")) {
                return null;
            }
        }
        int slash = Math.max(raw.lastIndexOf('/'), raw.lastIndexOf('\\'));
        String name = slash >= 0 ? raw.substring(slash + 1) : raw;
        if (name.isBlank() || name.contains("..") || name.contains("/") || name.contains("\\")) {
            return null;
        }
        return name;
    }

    private String resolveContentType(MultipartFile file) {
        String contentType = normalizeContentType(file.getContentType());
        if (ALLOWED_CONTENT_TYPES.contains(contentType)) {
            return contentType;
        }
        String fromName = inferFromFilename(file.getOriginalFilename());
        if (fromName != null) {
            return fromName;
        }
        return contentType;
    }

    private String inferFromFilename(String originalFilename) {
        if (originalFilename == null || originalFilename.isBlank()) {
            return null;
        }
        String lower = originalFilename.trim().toLowerCase(Locale.ROOT);
        int dot = lower.lastIndexOf('.');
        if (dot < 0) {
            return null;
        }
        return EXTENSION_TO_TYPE.get(lower.substring(dot));
    }

    private String normalizeContentType(String contentType) {
        if (contentType == null || contentType.isBlank()) {
            return "application/octet-stream";
        }
        return contentType.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
    }

    private String extensionFor(String contentType, String originalFilename) {
        String fromName = inferFromFilename(originalFilename);
        if (fromName != null && originalFilename != null) {
            String lower = originalFilename.trim().toLowerCase(Locale.ROOT);
            int dot = lower.lastIndexOf('.');
            if (dot >= 0) {
                return lower.substring(dot);
            }
        }
        return switch (contentType) {
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            case "video/webm" -> ".webm";
            case "video/mp4" -> ".mp4";
            case "video/quicktime" -> ".mov";
            case "video/x-msvideo", "video/avi" -> ".avi";
            default -> ".jpg";
        };
    }
}
