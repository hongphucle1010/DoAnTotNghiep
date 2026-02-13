#pragma once

#include "bloom/store/BloomFilterStore.hpp"
#include "bloom/serialize/Serializer.hpp"

#include <memory>
#include <string>

/**
 * Redis-based bloom filter storage.
 * Stub implementation - throws when used; integrate Redis client when needed.
 */
class RedisBloomFilterStore : public BloomFilterStore {
public:
    explicit RedisBloomFilterStore(const std::string& redisUrl,
                                   std::shared_ptr<Serializer> serializer);

    void save(const std::string& name, const BloomFilter& bf) override;
    std::unique_ptr<BloomFilter> load(const std::string& name) override;
    bool exists(const std::string& name) const override;
    void remove(const std::string& name) override;

private:
    std::string redisUrl_;
    std::shared_ptr<Serializer> serializer_;
};
