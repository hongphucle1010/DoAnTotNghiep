#include "bloom/index/DoubleHashingStrategy.hpp"

#include <stdexcept>

DoubleHashingStrategy::DoubleHashingStrategy(
    std::shared_ptr<const Hasher> hasher)
    : hasher_(std::move(hasher))
{
    if (!hasher_)
        throw std::invalid_argument("DoubleHashingStrategy: null hasher");
}

std::vector<size_t> DoubleHashingStrategy::indices(const std::string &item,
                                                   size_t m, size_t k,
                                                   uint64_t seed) const
{
    if (m == 0)
        return {};
    uint64_t lo, hi;
    hasher_->hash128(item, seed, lo, hi);
    uint64_t h1 = lo % m;
    uint64_t h2 = hi % m;
    if (h2 == 0)
        h2 = 1;

    std::vector<size_t> result;
    result.reserve(k);
    for (size_t i = 0; i < k; ++i)
    {
        uint64_t idx = (h1 + i * h2) % m;
        result.push_back(static_cast<size_t>(idx));
    }
    return result;
}

std::string DoubleHashingStrategy::hashName() const
{
    return hasher_ ? hasher_->name() : "unknown";
}
