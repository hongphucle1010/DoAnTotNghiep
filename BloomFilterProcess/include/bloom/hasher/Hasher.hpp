#pragma once

#include <cstdint>
#include <string>

/**
 * 128-bit hash interface for bloom filter indexing.
 */
class Hasher {
public:
    virtual ~Hasher() = default;

    /// Returns low and high 64-bit halves of 128-bit hash.
    virtual void hash128(const std::string& item, uint64_t seed,
                         uint64_t& outLo, uint64_t& outHi) const = 0;

    virtual std::string name() const = 0;
};
