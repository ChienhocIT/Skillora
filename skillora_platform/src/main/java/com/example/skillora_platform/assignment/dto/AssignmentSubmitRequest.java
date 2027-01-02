package com.example.skillora_platform.assignment.dto;

import jakarta.validation.constraints.Size;

import com.example.skillora_platform.common.HttpUrl;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class AssignmentSubmitRequest {

    private String content;

    @Size(max = 1000, message = "File URL must be at most 1000 characters")
    @HttpUrl(message = "File URL must start with http:// or https://")
    private String fileUrl;
}
