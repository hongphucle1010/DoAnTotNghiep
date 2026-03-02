#pragma once

#include "bloom/hasher/Hasher.hpp"

/**
 * MurmurHash3 128-bit x64 implementation.
 * Good for bloom filters due to good distribution and speed.
 */
class Murmur3Hasher : public Hasher
{
public:
    void hash128(const std::string &item, uint64_t seed,
                 uint64_t &outLo, uint64_t &outHi) const override;

    std::string name() const override { return "Murmur3"; }
};
