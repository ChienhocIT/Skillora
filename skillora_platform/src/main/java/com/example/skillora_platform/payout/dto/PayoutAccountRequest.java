package com.example.skillora_platform.payout.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PayoutAccountRequest {

    @NotBlank(message = "Bank or wallet name is required")
    @Size(max = 100, message = "Bank or wallet name must be at most 100 characters")
    private String bankName;

    @NotBlank(message = "Account number is required")
    @Pattern(regexp = "\\s*[0-9A-Za-z](?: ?[0-9A-Za-z]){5,33}\\s*",
            message = "Account number must have 6 to 34 letters or digits")
    private String accountNumber;

    @NotBlank(message = "Account holder is required")
    @Size(max = 150, message = "Account holder must be at most 150 characters")
    private String accountHolder;
}
