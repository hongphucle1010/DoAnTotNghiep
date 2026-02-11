#pragma once

#include "bloom/types.hpp"
#include <string>
#include <vector>

/**
 * Application service interface for bloom filter operations.
 * DIP: High-level modules depend on this abstraction, not concrete implementations.
 */
class IBloomService {
public:
    virtual ~IBloomService() = default;

    virtual void add(const std::string& item) = 0;
    virtual void remove(const std::string& item) = 0;
    virtual bool mightContain(const std::string& item) = 0;
    virtual std::vector<Pointer> pointQuery(const std::string& key) = 0;
    virtual std::vector<Pointer> rangeQuery(const std::string& from,
                                            const std::string& to) = 0;
};
