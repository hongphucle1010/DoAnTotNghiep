#pragma once

#include <cstddef>
#include <string>
#include <cstdint>

/**
 * Core bloom filter interface.
 */
class BloomFilter {
public:
    virtual ~BloomFilter() = default;

    virtual void add(const std::string& item) = 0;
    virtual bool mightContain(const std::string& item) const = 0;
    virtual void clear() = 0;
    virtual size_t bitSize() const = 0;
    virtual size_t hashCount() const = 0;
    virtual void unionWith(const BloomFilter& other) = 0;
    virtual void intersectWith(const BloomFilter& other) = 0;

    /// For serialization: returns bit at index i. Default returns false.
    virtual bool getBit(size_t i) const { return false; }
};
