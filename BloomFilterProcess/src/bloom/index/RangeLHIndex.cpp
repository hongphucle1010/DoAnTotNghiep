#include "bloom/index/RangeLHIndex.hpp"

#include <algorithm>

void RangeLHIndex::insert(const std::string &key, Pointer ptr)
{
    Entry e{key, ptr};
    auto it = std::lower_bound(entries_.begin(), entries_.end(), e);
    entries_.insert(it, e);
}

void RangeLHIndex::remove(const std::string &key, Pointer ptr)
{
    Entry e{key, ptr};
    auto it = std::lower_bound(entries_.begin(), entries_.end(), e);
    if (it != entries_.end() && it->key == key && it->ptr == ptr)
        entries_.erase(it);
}

std::vector<Pointer> RangeLHIndex::pointQuery(const std::string &key) const
{
    std::vector<Pointer> result;
    auto lo = std::lower_bound(entries_.begin(), entries_.end(),
                               Entry{key, 0},
                               [](const Entry &a, const Entry &b)
                               { return a.key < b.key; });
    auto hi = std::upper_bound(entries_.begin(), entries_.end(),
                               Entry{key, 0},
                               [](const Entry &a, const Entry &b)
                               { return a.key < b.key; });
    for (; lo != hi; ++lo)
        result.push_back(lo->ptr);
    return result;
}

std::vector<Pointer> RangeLHIndex::rangeQuery(const std::string &from,
                                              const std::string &to) const
{
    std::vector<Pointer> result;
    auto lo = std::lower_bound(entries_.begin(), entries_.end(),
                               Entry{from, 0},
                               [](const Entry &a, const Entry &b)
                               { return a.key < b.key; });
    auto hi = std::upper_bound(entries_.begin(), entries_.end(),
                               Entry{to, 0},
                               [](const Entry &a, const Entry &b)
                               { return a.key < b.key; });
    for (; lo != hi; ++lo)
        result.push_back(lo->ptr);
    return result;
}

double RangeLHIndex::aggregate(const std::string &from, const std::string &to,
                               AggregateFn fn) const
{
    double sum = 0;
    auto lo = std::lower_bound(entries_.begin(), entries_.end(),
                               Entry{from, 0},
                               [](const Entry &a, const Entry &b)
                               { return a.key < b.key; });
    auto hi = std::upper_bound(entries_.begin(), entries_.end(),
                               Entry{to, 0},
                               [](const Entry &a, const Entry &b)
                               { return a.key < b.key; });
    for (; lo != hi; ++lo)
        sum += fn(lo->key, lo->ptr);
    return sum;
}
