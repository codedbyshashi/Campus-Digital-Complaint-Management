package com.campuscomplaint.superadmin.dto;

import jakarta.validation.constraints.Size;

public record WarnComplaintRequest(@Size(max = 255) String message) {}
