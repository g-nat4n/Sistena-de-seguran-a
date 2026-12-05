package com.smartguard.services;

import com.smartguard.exceptions.BusinessException;
import com.smartguard.runtime.AppPaths;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@Service
public class EvidenceStorageService {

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

        String extension = extensionFor(contentType, file.getOriginalFilename());
        String filename = "ev-" + UUID.randomUUID().toString().replace("-", "") + extension;
        Path target = root.resolve(filename).normalize();
        if (!target.startsWith(root)) {
            throw new BusinessException("Caminho de evidência inválido.");
        }

        try {
            file.transferTo(target);
        } catch (IOException ex) {
            throw new BusinessException("Falha ao gravar evidência: " + ex.getMessage());
        }

        String url = ServletUriComponentsBuilder.fromCurrentContextPath()
                .path("/api/evidence/files/")
                .path(filename)
                .toUriString();

        return new StoredEvidence(filename, contentType, url, file.getSize());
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
