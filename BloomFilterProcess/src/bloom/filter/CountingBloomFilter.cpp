#include "bloom/filter/CountingBloomFilter.hpp"

#include <stdexcept>

CountingBloomFilter::CountingBloomFilter(size_t m, size_t k, uint64_t seed,
                                         size_t counterBits,
                                         std::shared_ptr<const IndexStrategy> indexer)
    : m_(m), k_(k), seed_(seed), counterBits_(counterBits > 0 ? counterBits : 4),
      indexer_(std::move(indexer))
{
    if (!indexer_)
        throw std::invalid_argument("CountingBloomFilter: null indexer");
    maxCount_ = (1u << counterBits_) - 1;
    if (maxCount_ == 0)
        maxCount_ = 15;
    counters_.resize(m, 0);
}

void CountingBloomFilter::add(const std::string &item)
{
    auto idxs = indexer_->indices(item, m_, k_, seed_);
    for (size_t i : idxs)
    {
        if (counters_[i] < maxCount_)
            ++counters_[i];
    }
}

void CountingBloomFilter::remove(const std::string &item)
{
    auto idxs = indexer_->indices(item, m_, k_, seed_);
    for (size_t i : idxs)
    {
        if (counters_[i] > 0)
            --counters_[i];
    }
}

bool CountingBloomFilter::mightContain(const std::string &item) const
{
    auto idxs = indexer_->indices(item, m_, k_, seed_);
    for (size_t i : idxs)
    {
        if (counters_[i] == 0)
            return false;
    }
    return true;
}

void CountingBloomFilter::clear()
{
    std::fill(counters_.begin(), counters_.end(), 0);
}

void CountingBloomFilter::unionWith(const BloomFilter &other)
{
    const auto *cbf = dynamic_cast<const CountingBloomFilter *>(&other);
    if (!cbf || cbf->m_ != m_ || cbf->k_ != k_)
        throw std::invalid_argument("CountingBloomFilter::unionWith type/size mismatch");
    for (size_t i = 0; i < m_; ++i)
    {
        size_t sum = static_cast<size_t>(counters_[i]) + static_cast<size_t>(cbf->counters_[i]);
        counters_[i] = static_cast<uint8_t>(std::min(sum, static_cast<size_t>(maxCount_)));
    }
}

void CountingBloomFilter::intersectWith(const BloomFilter &other)
{
    const auto *cbf = dynamic_cast<const CountingBloomFilter *>(&other);
    if (!cbf || cbf->m_ != m_ || cbf->k_ != k_)
        throw std::invalid_argument("CountingBloomFilter::intersectWith type/size mismatch");
    for (size_t i = 0; i < m_; ++i)
    {
        counters_[i] = std::min(counters_[i], cbf->counters_[i]);
    }
}
