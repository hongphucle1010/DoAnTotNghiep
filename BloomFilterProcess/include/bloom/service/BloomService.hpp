#pragma once

#include "bloom/types.hpp"
#include <string>
#include <vector>

/**
 * Application service for bloom filter operations.
 * Currently a stub; will delegate to BloomIndexCoordinator when implemented.
 */
class BloomService {
public:
    BloomService() = default;

    void add(const std::string& item);
    void remove(const std::string& item);
    bool mightContain(const std::string& item);
    std::vector<Pointer> pointQuery(const std::string& key);
    std::vector<Pointer> rangeQuery(const std::string& from,
                                    const std::string& to);
};
