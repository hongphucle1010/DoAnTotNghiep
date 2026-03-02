#include "bloom/filter/StandardBloomFilter.hpp"

#include <stdexcept>

StandardBloomFilter::StandardBloomFilter(size_t m, size_t k, uint64_t seed,
                                         std::unique_ptr<BitArray> bits,
                                         std::shared_ptr<const IndexStrategy> indexer)
    : m_(m), k_(k), seed_(seed),
      bits_(std::move(bits)),
      indexer_(std::move(indexer))
{
    if (!bits_ || bits_->length() < m)
        throw std::invalid_argument("StandardBloomFilter: invalid bits");
    if (!indexer_)
        throw std::invalid_argument("StandardBloomFilter: null indexer");
}

void StandardBloomFilter::add(const std::string &item)
{
    auto idxs = indexer_->indices(item, m_, k_, seed_);
    for (size_t i : idxs)
        bits_->set(i);
}

bool StandardBloomFilter::mightContain(const std::string &item) const
{
    auto idxs = indexer_->indices(item, m_, k_, seed_);
    for (size_t i : idxs)
    {
        if (!bits_->get(i))
            return false;
    }
    return true;
}

void StandardBloomFilter::clear()
{
    bits_->clear();
}

void StandardBloomFilter::unionWith(const BloomFilter &other)
{
    const auto *sbf = dynamic_cast<const StandardBloomFilter *>(&other);
    if (!sbf || sbf->m_ != m_ || sbf->k_ != k_)
        throw std::invalid_argument("StandardBloomFilter::unionWith type/size mismatch");
    bits_->orWith(*sbf->bits_);
}

bool StandardBloomFilter::getBit(size_t i) const
{
    return i < m_ && bits_->get(i);
}

void StandardBloomFilter::intersectWith(const BloomFilter &other)
{
    const auto *sbf = dynamic_cast<const StandardBloomFilter *>(&other);
    if (!sbf || sbf->m_ != m_ || sbf->k_ != k_)
        throw std::invalid_argument("StandardBloomFilter::intersectWith type/size mismatch");
    bits_->andWith(*sbf->bits_);
}
