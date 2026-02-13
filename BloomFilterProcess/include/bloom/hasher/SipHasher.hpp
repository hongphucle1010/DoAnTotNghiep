#pragma once

#include "bloom/hasher/Hasher.hpp"

/**
 * SipHash-2-4 128-bit variant.
 * Cryptographically stronger than Murmur3, slightly slower.
 */
class SipHasher : public Hasher {
public:
    void hash128(const std::string& item, uint64_t seed,
                 uint64_t& outLo, uint64_t& outHi) const override;

    std::string name() const override { return "SipHash"; }
};
