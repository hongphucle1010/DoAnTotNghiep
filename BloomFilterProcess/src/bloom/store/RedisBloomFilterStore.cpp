#include "bloom/store/RedisBloomFilterStore.hpp"

#include <stdexcept>

RedisBloomFilterStore::RedisBloomFilterStore(const std::string &redisUrl,
                                             std::shared_ptr<Serializer> serializer)
    : redisUrl_(redisUrl),
      serializer_(std::move(serializer))
{
    if (!serializer_)
        throw std::invalid_argument("RedisBloomFilterStore: null serializer");
}

void RedisBloomFilterStore::save(const std::string &name, const BloomFilter &bf)
{
    (void)name;
    (void)bf;
    throw std::runtime_error(
        "RedisBloomFilterStore: not implemented - integrate Redis client (e.g. hiredis)");
}

std::unique_ptr<BloomFilter> RedisBloomFilterStore::load(const std::string &name)
{
    (void)name;
    throw std::runtime_error(
        "RedisBloomFilterStore: not implemented - integrate Redis client (e.g. hiredis)");
}

bool RedisBloomFilterStore::exists(const std::string &name) const
{
    (void)name;
    throw std::runtime_error(
        "RedisBloomFilterStore: not implemented - integrate Redis client (e.g. hiredis)");
}

void RedisBloomFilterStore::remove(const std::string &name)
{
    (void)name;
    throw std::runtime_error(
        "RedisBloomFilterStore: not implemented - integrate Redis client (e.g. hiredis)");
}
