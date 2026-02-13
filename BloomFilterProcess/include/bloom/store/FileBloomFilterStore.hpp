#pragma once

#include "bloom/store/BloomFilterStore.hpp"
#include "bloom/serialize/Serializer.hpp"

#include <memory>
#include <string>

/**
 * File-based bloom filter storage.
 */
class FileBloomFilterStore : public BloomFilterStore {
public:
    explicit FileBloomFilterStore(const std::string& basePath,
                                  std::shared_ptr<Serializer> serializer);

    void save(const std::string& name, const BloomFilter& bf) override;
    std::unique_ptr<BloomFilter> load(const std::string& name) override;
    bool exists(const std::string& name) const override;
    void remove(const std::string& name) override;

private:
    std::string pathFor(const std::string& name) const;

    std::string basePath_;
    std::shared_ptr<Serializer> serializer_;
};
