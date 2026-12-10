package com.smartguard.security;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.DependsOn;
import org.springframework.stereotype.Service;

/**
 * Cifra segredos (ex.: senha RTSP das câmeras) com AES-256-GCM.
 *
 * <p>Chave atual ("v2"):
 * <ul>
 *   <li>se {@code CRYPTO_SECRET} é Base64 de exatamente 32 bytes (gerado com
 *       {@code openssl rand -base64 32}), esses bytes são a chave;</li>
 *   <li>senão, a chave é derivada da frase com HKDF-SHA256 (RFC 5869).</li>
 * </ul>
 * Textos cifrados novos começam com {@code v2:}. Textos sem prefixo foram cifrados no formato
 * antigo (frase "completada" até 32 bytes) e continuam abrindo com a chave antiga; o
 * {@code SecretReencryptionRunner} os regrava no formato novo na subida.
 */
@Service
@DependsOn("startupSecretsValidator")
public class SecretEncryptionService {

    static final String V2_PREFIX = "v2:";
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int GCM_TAG_BITS = 128;
    private static final int IV_BYTES = 12;
    private static final byte[] HKDF_SALT = "smartguard-crypto-v2".getBytes(StandardCharsets.UTF_8);
    private static final byte[] HKDF_INFO = "aes-256-gcm".getBytes(StandardCharsets.UTF_8);

    private final SecretKey currentKey;
    private final SecretKey legacyKey;
    private final SecureRandom secureRandom = new SecureRandom();

    public SecretEncryptionService(@Value("${smartguard.crypto.secret}") String secret) {
        this.currentKey = new SecretKeySpec(deriveKey(secret), "AES");
        this.legacyKey = new SecretKeySpec(legacyKey(secret), "AES");
    }

    public String encrypt(String plainText) {
        return V2_PREFIX + encryptWith(currentKey, plainText);
    }

    public String decrypt(String encoded) {
        if (encoded != null && encoded.startsWith(V2_PREFIX)) {
            return decryptWith(currentKey, encoded.substring(V2_PREFIX.length()));
        }
        return decryptWith(legacyKey, encoded);
    }

    /** {@code true} se o texto cifrado está no formato antigo e deve ser regravado. */
    public boolean isLegacy(String encoded) {
        return encoded != null && !encoded.isBlank() && !encoded.startsWith(V2_PREFIX);
    }

    private String encryptWith(SecretKey key, String plainText) {
        try {
            byte[] iv = new byte[IV_BYTES];
            secureRandom.nextBytes(iv);

            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] cipherBytes = cipher.doFinal(plainText.getBytes(StandardCharsets.UTF_8));

            ByteBuffer buffer = ByteBuffer.allocate(iv.length + cipherBytes.length);
            buffer.put(iv);
            buffer.put(cipherBytes);
            return Base64.getEncoder().encodeToString(buffer.array());
        } catch (Exception ex) {
            throw new IllegalStateException("Falha ao criptografar segredo", ex);
        }
    }

    private String decryptWith(SecretKey key, String encoded) {
        try {
            byte[] payload = Base64.getDecoder().decode(encoded);
            ByteBuffer buffer = ByteBuffer.wrap(payload);
            byte[] iv = new byte[IV_BYTES];
            buffer.get(iv);
            byte[] cipherBytes = new byte[buffer.remaining()];
            buffer.get(cipherBytes);

            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] plain = cipher.doFinal(cipherBytes);
            return new String(plain, StandardCharsets.UTF_8);
        } catch (Exception ex) {
            throw new IllegalStateException("Falha ao descriptografar segredo", ex);
        }
    }

    /** Chave v2: Base64 de 32 bytes, ou HKDF-SHA256 da frase. */
    static byte[] deriveKey(String secret) {
        String trimmed = secret == null ? "" : secret.trim();
        try {
            byte[] decoded = Base64.getDecoder().decode(trimmed);
            if (decoded.length == 32) {
                return decoded;
            }
        } catch (IllegalArgumentException ignored) {
            // não é Base64: deriva da frase
        }
        return hkdfSha256(trimmed.getBytes(StandardCharsets.UTF_8), HKDF_SALT, HKDF_INFO, 32);
    }

    /** Formato antigo, mantido só para abrir dados já gravados. Não usar para cifrar. */
    static byte[] legacyKey(String secret) {
        byte[] raw = (secret == null ? "" : secret).getBytes(StandardCharsets.UTF_8);
        byte[] key = new byte[32];
        for (int i = 0; i < key.length; i++) {
            key[i] = i < raw.length ? raw[i] : (byte) (i * 31);
        }
        return key;
    }

    static byte[] hkdfSha256(byte[] ikm, byte[] salt, byte[] info, int length) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(salt, "HmacSHA256"));
            byte[] prk = mac.doFinal(ikm);

            mac.init(new SecretKeySpec(prk, "HmacSHA256"));
            byte[] out = new byte[length];
            byte[] t = new byte[0];
            int pos = 0;
            for (int i = 1; pos < length; i++) {
                mac.update(t);
                mac.update(info);
                mac.update((byte) i);
                t = mac.doFinal();
                int n = Math.min(t.length, length - pos);
                System.arraycopy(t, 0, out, pos, n);
                pos += n;
            }
            return out;
        } catch (Exception ex) {
            throw new IllegalStateException("Falha ao derivar chave", ex);
        }
    }
}
