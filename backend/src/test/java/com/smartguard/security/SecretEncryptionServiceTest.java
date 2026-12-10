package com.smartguard.security;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;

class SecretEncryptionServiceTest {

    private static final String PHRASE = "uma-frase-longa-o-suficiente-para-o-teste-123";

    /** Cifra como o código antigo fazia (chave "completada", sem prefixo). */
    private static String legacyEncrypt(String secret, String plain) throws Exception {
        byte[] iv = new byte[12];
        new SecureRandom().nextBytes(iv);
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(SecretEncryptionService.legacyKey(secret), "AES"),
                new GCMParameterSpec(128, iv));
        byte[] ct = c.doFinal(plain.getBytes(StandardCharsets.UTF_8));
        return Base64.getEncoder().encodeToString(ByteBuffer.allocate(12 + ct.length).put(iv).put(ct).array());
    }

    @Test
    void cifraNovaUsaPrefixoV2EVoltaAoTextoOriginal() {
        SecretEncryptionService svc = new SecretEncryptionService(PHRASE);
        String enc = svc.encrypt("senha-da-camera");
        assertTrue(enc.startsWith("v2:"));
        assertFalse(svc.isLegacy(enc));
        assertEquals("senha-da-camera", svc.decrypt(enc));
    }

    @Test
    void abreDadoCifradoNoFormatoAntigo() throws Exception {
        String legacy = legacyEncrypt(PHRASE, "senha-antiga");
        SecretEncryptionService svc = new SecretEncryptionService(PHRASE);
        assertTrue(svc.isLegacy(legacy));
        assertEquals("senha-antiga", svc.decrypt(legacy));
        // regravação: o resultado é v2 e abre igual
        String migrated = svc.encrypt(svc.decrypt(legacy));
        assertEquals("senha-antiga", svc.decrypt(migrated));
    }

    @Test
    void base64De32BytesViraAChaveDireto() {
        byte[] raw = new byte[32];
        new SecureRandom().nextBytes(raw);
        String b64 = Base64.getEncoder().encodeToString(raw);
        assertArrayEquals(raw, SecretEncryptionService.deriveKey(b64));
    }

    @Test
    void fraseEhDerivadaComHkdfENaoCompletada() {
        byte[] key = SecretEncryptionService.deriveKey("curta");
        assertEquals(32, key.length);
        assertFalse(java.util.Arrays.equals(key, SecretEncryptionService.legacyKey("curta")));
    }

    @Test
    void hkdfConfereComVetorDaRfc5869() {
        // RFC 5869, caso de teste 1
        byte[] ikm = hex("0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b");
        byte[] salt = hex("000102030405060708090a0b0c");
        byte[] info = hex("f0f1f2f3f4f5f6f7f8f9");
        byte[] okm = SecretEncryptionService.hkdfSha256(ikm, salt, info, 42);
        assertArrayEquals(hex("3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf"
                + "34007208d5b887185865"), okm);
    }

    @Test
    void politicaRecusaSegredosFracos() {
        assertNotNull(SecretsPolicy.problemInStrictMode(null));
        assertNotNull(SecretsPolicy.problemInStrictMode("curto"));
        assertNotNull(SecretsPolicy.problemInStrictMode("SmartGuardAiDevSecretKey_ChangeMe_32charsMin!!"));
        assertNotNull(SecretsPolicy.problemInStrictMode("smartguard-vision-dev-token"));
        assertNull(SecretsPolicy.problemInStrictMode(Base64.getEncoder().encodeToString(new byte[32])));
    }

    private static byte[] hex(String s) {
        byte[] out = new byte[s.length() / 2];
        for (int i = 0; i < out.length; i++) {
            out[i] = (byte) Integer.parseInt(s.substring(2 * i, 2 * i + 2), 16);
        }
        return out;
    }
}
