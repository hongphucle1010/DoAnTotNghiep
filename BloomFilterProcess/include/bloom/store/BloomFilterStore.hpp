#pragma once

#include "bloom/filter/BloomFilter.hpp"

#include <memory>
#include <string>

/**
 * Persistence interface for bloom filters.
 */
class BloomFilterStore {
public:
    virtual ~BloomFilterStore() = default;

    virtual void save(const std::string& name, const BloomFilter& bf) = 0;
    virtual std::unique_ptr<BloomFilter> load(const std::string& name) = 0;
    virtual bool exists(const std::string& name) const = 0;
    virtual void remove(const std::string& name) = 0;
};
