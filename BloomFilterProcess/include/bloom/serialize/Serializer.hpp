#pragma once

#include "bloom/filter/BloomFilter.hpp"

#include <memory>
#include <string>
#include <vector>

/**
 * Serialization interface for bloom filters.
 */
class Serializer {
public:
    virtual ~Serializer() = default;

    virtual std::vector<uint8_t> toBytes(const BloomFilter& bf) const = 0;
    virtual std::unique_ptr<BloomFilter> fromBytes(const uint8_t* data,
                                                   size_t size) const = 0;
};
