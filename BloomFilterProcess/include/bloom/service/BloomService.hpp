#pragma once

#include "bloom/types.hpp"

#include <memory>
#include <string>
#include <vector>

class BloomIndexCoordinator;

/**
 * Application service for bloom filter operations.
 * Delegates to BloomIndexCoordinator.
 */
class BloomService {
public:
    BloomService();
    explicit BloomService(std::unique_ptr<BloomIndexCoordinator> coordinator);
    ~BloomService();

    void add(const std::string& item);
    void remove(const std::string& item);
    bool mightContain(const std::string& item);
    std::vector<Pointer> pointQuery(const std::string& key);
    std::vector<Pointer> rangeQuery(const std::string& from,
                                    const std::string& to);

private:
    std::unique_ptr<BloomIndexCoordinator> coordinator_;
};
