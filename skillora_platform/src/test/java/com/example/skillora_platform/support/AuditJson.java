package com.example.skillora_platform.support;

import java.util.List;

import com.example.skillora_platform.admin.entity.AuditLog;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

public final class AuditJson {

    private AuditJson() {
    }

    /** Parses the new values of the first entry for an action, and fails when they are not valid JSON. */
    public static JsonNode newValues(ObjectMapper objectMapper, List<AuditLog> logs, String action) throws Exception {
        String json = logs.stream().filter(log -> log.getAction().equals(action)).findFirst().orElseThrow()
                .getNewValues();
        JsonNode values = objectMapper.readTree(json);
        // H2 stores the text as one JSON string; MySQL stores the object itself.
        return values.isTextual() ? objectMapper.readTree(values.asText()) : values;
    }
}
