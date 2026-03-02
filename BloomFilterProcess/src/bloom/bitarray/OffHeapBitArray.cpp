#include "bloom/bitarray/OffHeapBitArray.hpp"

#include <algorithm>
#include <cstdlib>
#include <cstring>
#include <stdexcept>

OffHeapBitArray::OffHeapBitArray(size_t numBits)
    : numBits_(numBits),
      numBytes_((numBits + 7) / 8)
{
    data_ = static_cast<uint8_t *>(std::calloc(numBytes_, 1));
    if (!data_)
        throw std::bad_alloc();
}

OffHeapBitArray::OffHeapBitArray(size_t numBits, const uint8_t *src,
                                 size_t srcBytes)
    : numBits_(numBits),
      numBytes_((numBits + 7) / 8)
{
    data_ = static_cast<uint8_t *>(std::malloc(numBytes_));
    if (!data_)
        throw std::bad_alloc();
    std::memcpy(data_, src, std::min(srcBytes, numBytes_));
    if (srcBytes < numBytes_)
        std::memset(data_ + srcBytes, 0, numBytes_ - srcBytes);
}

OffHeapBitArray::~OffHeapBitArray()
{
    std::free(data_);
    data_ = nullptr;
}

bool OffHeapBitArray::get(size_t i) const
{
    if (i >= numBits_)
        return false;
    size_t byteIdx = i / 8;
    size_t bitIdx = i % 8;
    return (data_[byteIdx] & (1u << bitIdx)) != 0;
}

void OffHeapBitArray::set(size_t i)
{
    if (i >= numBits_)
        throw std::out_of_range("OffHeapBitArray::set");
    size_t byteIdx = i / 8;
    size_t bitIdx = i % 8;
    data_[byteIdx] |= (1u << bitIdx);
}

void OffHeapBitArray::clear()
{
    std::memset(data_, 0, numBytes_);
}

size_t OffHeapBitArray::length() const
{
    return numBits_;
}

void OffHeapBitArray::orWith(const BitArray &other)
{
    if (other.length() != numBits_)
        throw std::invalid_argument("BitArray::orWith size mismatch");
    for (size_t i = 0; i < numBits_; ++i)
    {
        if (other.get(i))
            set(i);
    }
}

void OffHeapBitArray::andWith(const BitArray &other)
{
    if (other.length() != numBits_)
        throw std::invalid_argument("BitArray::andWith size mismatch");
    for (size_t i = 0; i < numBits_; ++i)
    {
        if (!other.get(i))
        {
            size_t byteIdx = i / 8;
            size_t bitIdx = i % 8;
            data_[byteIdx] &= ~(1u << bitIdx);
        }
    }
}

std::unique_ptr<BitArray> OffHeapBitArray::clone() const
{
    return std::unique_ptr<BitArray>(new OffHeapBitArray(numBits_, data_, numBytes_));
}
