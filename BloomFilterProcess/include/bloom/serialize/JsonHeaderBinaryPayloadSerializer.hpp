#pragma once

#include "bloom/serialize/Serializer.hpp"

#include <memory>

/**
 * Serializes bloom filter with JSON header (metadata) + binary payload (bits).
 */
class JsonHeaderBinaryPayloadSerializer : public Serializer {
public:
    std::vector<uint8_t> toBytes(const BloomFilter& bf) const override;
    std::unique_ptr<BloomFilter> fromBytes(const uint8_t* data,
                                           size_t size) const override;
};
