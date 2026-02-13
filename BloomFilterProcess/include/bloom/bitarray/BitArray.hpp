#pragma once

#include <memory>
#include <vector>

/**
 * Bit storage interface for bloom filters.
 * Supports pure in-memory bit operations.
 */
class BitArray {
public:
    virtual ~BitArray() = default;

    virtual bool get(size_t i) const = 0;
    virtual void set(size_t i) = 0;
    virtual void clear() = 0;
    virtual size_t length() const = 0;
    virtual void orWith(const BitArray& other) = 0;
    virtual void andWith(const BitArray& other) = 0;

    virtual std::unique_ptr<BitArray> clone() const = 0;
};
