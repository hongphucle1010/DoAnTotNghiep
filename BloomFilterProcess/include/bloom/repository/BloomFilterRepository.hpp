#pragma once

#include <string>

/**
 * Repository interface for bloom filter operations.
 * Abstracts persistence policy.
 */
class BloomFilterRepository
{
public:
    virtual ~BloomFilterRepository() = default;

    virtual void add(const std::string &item) = 0;
    virtual void remove(const std::string &item) = 0;
    virtual bool mightContain(const std::string &item) const = 0;
    virtual void clear() = 0;
};
