#include "bloom/coordinator/BloomIndexCoordinator.hpp"

#include <stdexcept>

BloomIndexCoordinator::BloomIndexCoordinator(
    std::unique_ptr<BloomFilterRepository> bfRepo,
    std::unique_ptr<RangeLHIndex> rangeIndex)
    : bfRepo_(std::move(bfRepo)),
      rangeIndex_(std::move(rangeIndex))
{
    if (!bfRepo_)
        throw std::invalid_argument("BloomIndexCoordinator: null bfRepo");
    if (!rangeIndex_)
        throw std::invalid_argument("BloomIndexCoordinator: null rangeIndex");
}

void BloomIndexCoordinator::add(const std::string &item)
{
    bfRepo_->add(item);
    rangeIndex_->insert(item, static_cast<Pointer>(0));
}

void BloomIndexCoordinator::remove(const std::string &item)
{
    bfRepo_->remove(item);
    rangeIndex_->remove(item, static_cast<Pointer>(0));
}

bool BloomIndexCoordinator::mightContain(const std::string &item) const
{
    return bfRepo_->mightContain(item);
}

std::vector<Pointer> BloomIndexCoordinator::pointQuery(const std::string &key) const
{
    return rangeIndex_->pointQuery(key);
}

std::vector<Pointer> BloomIndexCoordinator::rangeQuery(const std::string &from,
                                                       const std::string &to) const
{
    return rangeIndex_->rangeQuery(from, to);
}
