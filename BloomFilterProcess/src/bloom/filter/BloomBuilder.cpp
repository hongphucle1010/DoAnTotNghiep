#include "bloom/filter/BloomBuilder.hpp"
#include "bloom/bitarray/HeapBitArray.hpp"
#include "bloom/hasher/Murmur3Hasher.hpp"
#include "bloom/index/DoubleHashingStrategy.hpp"

#include <memory>

BloomBuilder &BloomBuilder::withConfig(const BloomConfig &config)
{
    config_ = config;
    return *this;
}

BloomBuilder &BloomBuilder::withBitArray(std::unique_ptr<BitArray> bits)
{
    bitArray_ = std::move(bits);
    return *this;
}

BloomBuilder &BloomBuilder::withIndexer(std::shared_ptr<IndexStrategy> indexer)
{
    indexer_ = std::move(indexer);
    return *this;
}

std::unique_ptr<StandardBloomFilter> BloomBuilder::buildStandard()
{
    if (!indexer_)
    {
        indexer_ = std::make_shared<DoubleHashingStrategy>(
            std::make_shared<Murmur3Hasher>());
    }
    if (!bitArray_)
    {
        bitArray_ = std::make_unique<HeapBitArray>(config_.m);
    }
    if (bitArray_->length() < config_.m)
    {
        bitArray_ = std::make_unique<HeapBitArray>(config_.m);
    }
    return std::make_unique<StandardBloomFilter>(
        config_.m, config_.k, config_.seed,
        std::move(bitArray_), indexer_);
}

std::unique_ptr<BlockedBloomFilter> BloomBuilder::buildBlocked(size_t blockBytes)
{
    if (!indexer_)
    {
        indexer_ = std::make_shared<DoubleHashingStrategy>(
            std::make_shared<Murmur3Hasher>());
    }
    if (!bitArray_)
    {
        bitArray_ = std::make_unique<HeapBitArray>(config_.m);
    }
    if (bitArray_->length() < config_.m)
    {
        bitArray_ = std::make_unique<HeapBitArray>(config_.m);
    }
    size_t blk = blockBytes > 0 ? blockBytes : config_.blockBytes;
    return std::make_unique<BlockedBloomFilter>(
        config_.m, config_.k, config_.seed, blk,
        std::move(bitArray_), indexer_);
}

std::unique_ptr<CountingBloomFilter> BloomBuilder::buildCounting(size_t counterBits)
{
    if (!indexer_)
    {
        indexer_ = std::make_shared<DoubleHashingStrategy>(
            std::make_shared<Murmur3Hasher>());
    }
    size_t cb = counterBits > 0 ? counterBits : config_.counterBits;
    return std::make_unique<CountingBloomFilter>(
        config_.m, config_.k, config_.seed, cb, indexer_);
}
