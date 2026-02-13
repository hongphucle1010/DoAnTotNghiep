#pragma once

#include "bloom/index/IndexStrategy.hpp"
#include "bloom/hasher/Hasher.hpp"

#include <memory>

/**
 * Double hashing: h_i = h1 + i * h2 (mod m).
 * Uses a single 128-bit hash split into h1 (low) and h2 (high).
 */
class DoubleHashingStrategy : public IndexStrategy {
public:
    explicit DoubleHashingStrategy(std::shared_ptr<const Hasher> hasher);

    std::vector<size_t> indices(const std::string& item,
                                 size_t m, size_t k,
                                 uint64_t seed) const override;

    std::string name() const override { return "DoubleHashing"; }
    std::string hashName() const override;

private:
    std::shared_ptr<const Hasher> hasher_;
};
