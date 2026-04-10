package com.campuscomplaint.storage;

public record StoredFile(
    String path,
    String mimeType,
    String originalFilename,
    long sizeBytes
) {}

