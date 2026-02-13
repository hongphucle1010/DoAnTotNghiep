#pragma once

#include <cstddef>
#include <cstdint>

/**
 * Configuration for bloom filter construction.
 */
struct BloomConfig {
    size_t m = 1024;      ///< Number of bits
    size_t k = 7;         ///< Number of hash functions
    uint64_t seed = 0;   ///< Hash seed
    size_t blockBytes = 64;   ///< Block size for BlockedBloomFilter
    size_t counterBits = 4;   ///< Bits per counter for CountingBloomFilter
};
