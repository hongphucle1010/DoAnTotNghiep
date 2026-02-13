#pragma once

#include "bloom/filter/BloomFilter.hpp"
#include "bloom/index/IndexStrategy.hpp"

#include <memory>
#include <vector>
#include <cstddef>
#include <cstdint>

/**
 * Counting bloom filter: supports deletion by using counters instead of bits.
 */
class CountingBloomFilter : public BloomFilter {
public:
    CountingBloomFilter(size_t m, size_t k, uint64_t seed, size_t counterBits,
                        std::shared_ptr<const IndexStrategy> indexer);

    void add(const std::string& item) override;
    void remove(const std::string& item);
    bool mightContain(const std::string& item) const override;
    void clear() override;
    size_t bitSize() const override { return m_; }
    size_t hashCount() const override { return k_; }
    void unionWith(const BloomFilter& other) override;
    void intersectWith(const BloomFilter& other) override;

private:
    size_t m_;
    size_t k_;
    uint64_t seed_;
    size_t counterBits_;
    size_t maxCount_;
    std::vector<uint8_t> counters_;
    std::shared_ptr<const IndexStrategy> indexer_;
};
