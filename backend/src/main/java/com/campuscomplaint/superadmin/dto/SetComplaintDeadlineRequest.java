package com.campuscomplaint.superadmin.dto;

import jakarta.validation.constraints.NotNull;
import java.time.Instant;

public record SetComplaintDeadlineRequest(@NotNull Instant deadline) {}
