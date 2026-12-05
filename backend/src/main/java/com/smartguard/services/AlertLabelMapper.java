package com.smartguard.services;

import com.smartguard.entities.enums.AlertType;
import org.springframework.stereotype.Component;

@Component
public class AlertLabelMapper {

    public String toLabel(AlertType type) {
        return switch (type) {
            case PERSON_PASSING -> "Pessoa passando";
            case POSSIBLE_CONCEALMENT -> "Possível ocultação de mercadoria";
            case SUSPICIOUS_MOVEMENT -> "Movimentação suspeita";
            case RESTRICTED_AREA_ENTRY -> "Entrada em área restrita";
            case UNUSUAL_DWELL -> "Permanência incomum";
            case AFTER_HOURS_MOVEMENT -> "Movimentação fora do horário";
            case POSSIBLE_CARRYING -> "Possível carregamento de objeto";
            case LINE_CROSSING -> "Passagem de limite";
            case POSSIBLE_PICKUP -> "Possível retirada de item";
            case POSSIBLE_CROUCH -> "Agachar / ajoelhar";
            case RAPID_MOVEMENT -> "Movimento brusco / corrida";
            case GROUP_LOITERING -> "Grupo parado";
            case ABANDONED_OBJECT -> "Objeto abandonado";
            case CUSTOM_BEHAVIOR -> "Comportamento personalizado";
        };
    }

    public String toLabel(String typeName) {
        try {
            return toLabel(AlertType.valueOf(typeName));
        } catch (Exception ex) {
            return typeName;
        }
    }
}
