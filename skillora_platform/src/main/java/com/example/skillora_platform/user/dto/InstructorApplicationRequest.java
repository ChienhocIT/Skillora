package com.example.skillora_platform.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class InstructorApplicationRequest {

    @NotBlank(message = "Instructor title is required")
    @Size(max = 200, message = "Instructor title must be at most 200 characters")
    private String title;

    @NotBlank(message = "Instructor expertise is required")
    @Size(max = 500, message = "Instructor expertise must be at most 500 characters")
    private String expertise;
}
