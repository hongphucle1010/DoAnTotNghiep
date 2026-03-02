#pragma once

#include "bloom/repository/BloomFilterRepository.hpp"
#include "bloom/index/RangeLHIndex.hpp"
#include "bloom/types.hpp"

#include <memory>
#include <string>
#include <vector>

/**
 * Application-level coordinator: delegates to BloomFilterRepository and RangeLHIndex.
 */
class BloomIndexCoordinator
{
public:
    BloomIndexCoordinator(std::unique_ptr<BloomFilterRepository> bfRepo,
                          std::unique_ptr<RangeLHIndex> rangeIndex);

    void add(const std::string &item);
    void remove(const std::string &item);
    bool mightContain(const std::string &item) const;
    std::vector<Pointer> pointQuery(const std::string &key) const;
    std::vector<Pointer> rangeQuery(const std::string &from,
                                    const std::string &to) const;

private:
    std::unique_ptr<BloomFilterRepository> bfRepo_;
    std::unique_ptr<RangeLHIndex> rangeIndex_;
};
