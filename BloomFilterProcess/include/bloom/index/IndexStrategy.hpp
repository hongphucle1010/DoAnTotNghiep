#pragma once

#include <cstddef>
#include <cstdint>
#include <string>
#include <vector>

/**
 * Strategy for computing k hash indices from an item.
 * Used by bloom filters to determine which bits to set/check.
 */
class IndexStrategy {
public:
    virtual ~IndexStrategy() = default;

    virtual std::vector<size_t> indices(const std::string& item,
                                         size_t m, size_t k,
                                         uint64_t seed) const = 0;

    virtual std::string name() const = 0;
    virtual std::string hashName() const = 0;
};
