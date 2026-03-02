#pragma once

#include "bloom/types.hpp"

#include <functional>
#include <string>
#include <vector>

/**
 * Range index over linear-hashing style keys.
 * Supports point queries, range queries, and aggregation.
 */
class RangeLHIndex
{
public:
    using AggregateFn = std::function<double(const std::string &key, Pointer ptr)>;

    void insert(const std::string &key, Pointer ptr);
    void remove(const std::string &key, Pointer ptr);

    std::vector<Pointer> pointQuery(const std::string &key) const;
    std::vector<Pointer> rangeQuery(const std::string &from,
                                    const std::string &to) const;
    double aggregate(const std::string &from, const std::string &to,
                     AggregateFn fn) const;

private:
    struct Entry
    {
        std::string key;
        Pointer ptr;
        bool operator<(const Entry &o) const
        {
            return key < o.key || (key == o.key && ptr < o.ptr);
        }
    };
    std::vector<Entry> entries_;
};
