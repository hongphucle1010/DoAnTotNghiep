#include "bloom/filter/BlockedBloomFilter.hpp"

#include <stdexcept>

BlockedBloomFilter::BlockedBloomFilter(size_t m, size_t k, uint64_t seed,
                                       size_t blockBytes,
                                       std::unique_ptr<BitArray> bits,
                                       std::shared_ptr<const IndexStrategy> indexer)
    : m_(m), k_(k), seed_(seed), blockBytes_(blockBytes),
      bits_(std::move(bits)),
      indexer_(std::move(indexer))
{
    if (!bits_ || bits_->length() < m)
        throw std::invalid_argument("BlockedBloomFilter: invalid bits");
    if (!indexer_)
        throw std::invalid_argument("BlockedBloomFilter: null indexer");
}

void BlockedBloomFilter::add(const std::string &item)
{
    auto idxs = indexer_->indices(item, m_, k_, seed_);
    for (size_t i : idxs)
        bits_->set(i);
}

bool BlockedBloomFilter::mightContain(const std::string &item) const
{
    auto idxs = indexer_->indices(item, m_, k_, seed_);
    for (size_t i : idxs)
    {
        if (!bits_->get(i))
            return false;
    }
    return true;
}

bool BlockedBloomFilter::getBit(size_t i) const
{
    return i < m_ && bits_->get(i);
}

void BlockedBloomFilter::clear()
{
    bits_->clear();
}

void BlockedBloomFilter::unionWith(const BloomFilter &other)
{
    const auto *bbf = dynamic_cast<const BlockedBloomFilter *>(&other);
    if (!bbf || bbf->m_ != m_ || bbf->k_ != k_)
        throw std::invalid_argument("BlockedBloomFilter::unionWith type/size mismatch");
    bits_->orWith(*bbf->bits_);
}

void BlockedBloomFilter::intersectWith(const BloomFilter &other)
{
    const auto *bbf = dynamic_cast<const BlockedBloomFilter *>(&other);
    if (!bbf || bbf->m_ != m_ || bbf->k_ != k_)
        throw std::invalid_argument("BlockedBloomFilter::intersectWith type/size mismatch");
    bits_->andWith(*bbf->bits_);
}
