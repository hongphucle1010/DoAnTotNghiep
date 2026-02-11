#pragma once

#include "bloom/service/IBloomService.hpp"
#include "bloom/types.hpp"
#include <string>
#include <vector>

/**
 * Default implementation of IBloomService for bloom filter operations.
 * Currently a stub; will delegate to BloomIndexCoordinator when implemented.
 */
class BloomServiceImpl : public IBloomService {
public:
    BloomServiceImpl() = default;

    void add(const std::string& item) override;
    void remove(const std::string& item) override;
    bool mightContain(const std::string& item) override;
    std::vector<Pointer> pointQuery(const std::string& key) override;
    std::vector<Pointer> rangeQuery(const std::string& from,
                                    const std::string& to) override;
};
