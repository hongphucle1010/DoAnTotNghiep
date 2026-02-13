#pragma once

#include "bloom/filter/BloomFilter.hpp"
#include "bloom/bitarray/BitArray.hpp"
#include "bloom/index/IndexStrategy.hpp"

#include <memory>
#include <cstddef>
#include <cstdint>

/**
 * Standard bloom filter using bit array and index strategy.
 */
class StandardBloomFilter : public BloomFilter {
public:
    StandardBloomFilter(size_t m, size_t k, uint64_t seed,
                        std::unique_ptr<BitArray> bits,
                        std::shared_ptr<const IndexStrategy> indexer);

    void add(const std::string& item) override;
    bool mightContain(const std::string& item) const override;
    void clear() override;
    size_t bitSize() const override { return m_; }
    size_t hashCount() const override { return k_; }
    void unionWith(const BloomFilter& other) override;
    void intersectWith(const BloomFilter& other) override;

    bool getBit(size_t i) const override;

private:
    size_t m_;
    size_t k_;
    uint64_t seed_;
    std::unique_ptr<BitArray> bits_;
    std::shared_ptr<const IndexStrategy> indexer_;
};
