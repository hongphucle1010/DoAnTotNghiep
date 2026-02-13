#pragma once

#include "bloom/repository/BloomFilterRepository.hpp"
#include "bloom/filter/BloomFilter.hpp"
#include "bloom/store/BloomFilterStore.hpp"

#include <memory>
#include <string>

/**
 * Persistent bloom filter repository: delegates to BloomFilter and BloomFilterStore.
 */
class PersistentBloomFilterRepository : public BloomFilterRepository {
public:
    PersistentBloomFilterRepository(const std::string& name,
                                    std::unique_ptr<BloomFilter> bf,
                                    std::shared_ptr<BloomFilterStore> store);

    void add(const std::string& item) override;
    void remove(const std::string& item) override;
    bool mightContain(const std::string& item) const override;
    void clear() override;

    void save();
    void load();

private:
    std::string name_;
    std::unique_ptr<BloomFilter> bf_;
    std::shared_ptr<BloomFilterStore> store_;
};
