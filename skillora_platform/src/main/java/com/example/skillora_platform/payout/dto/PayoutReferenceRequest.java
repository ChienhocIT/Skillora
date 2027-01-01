package com.example.skillora_platform.payout.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PayoutReferenceRequest {

    @NotBlank(message = "Transfer reference is required")
    @Size(max = 150, message = "Transfer reference must be at most 150 characters")
    private String reference;
}
