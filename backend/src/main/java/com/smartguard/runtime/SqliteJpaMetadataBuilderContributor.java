package com.smartguard.runtime;

import org.hibernate.boot.MetadataBuilder;
import org.hibernate.boot.spi.MetadataBuilderContributor;

/**
 * Registra converters Instant/LocalTime → String só no perfil SQLite.
 * No Postgres os tipos nativos (TIMESTAMPTZ / TIME) devem prevalecer.
 */
public class SqliteJpaMetadataBuilderContributor implements MetadataBuilderContributor {

    @Override
    public void contribute(MetadataBuilder metadataBuilder) {
        metadataBuilder.applyAttributeConverter(new InstantStringConverter(), true);
        metadataBuilder.applyAttributeConverter(new LocalTimeStringConverter(), true);
    }
}
