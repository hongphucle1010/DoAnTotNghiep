#pragma once

#include "bloom/filter/BloomConfig.hpp"
#include "bloom/filter/BloomFilter.hpp"
#include "bloom/filter/StandardBloomFilter.hpp"
#include "bloom/filter/BlockedBloomFilter.hpp"
#include "bloom/filter/CountingBloomFilter.hpp"
#include "bloom/bitarray/BitArray.hpp"
#include "bloom/index/IndexStrategy.hpp"

#include <memory>

/**
 * Fluent builder for constructing bloom filters.
 */
class BloomBuilder {
public:
    BloomBuilder& withConfig(const BloomConfig& config);
    BloomBuilder& withBitArray(std::unique_ptr<BitArray> bits);
    BloomBuilder& withIndexer(std::shared_ptr<IndexStrategy> indexer);

    std::unique_ptr<StandardBloomFilter> buildStandard();
    std::unique_ptr<BlockedBloomFilter> buildBlocked(size_t blockBytes = 0);
    std::unique_ptr<CountingBloomFilter> buildCounting(size_t counterBits = 0);

private:
    BloomConfig config_;
    std::unique_ptr<BitArray> bitArray_;
    std::shared_ptr<IndexStrategy> indexer_;
};
