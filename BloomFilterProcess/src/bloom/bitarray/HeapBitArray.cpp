#include "bloom/bitarray/HeapBitArray.hpp"

#include <algorithm>
#include <stdexcept>

HeapBitArray::HeapBitArray(size_t numBits)
    : numBits_(numBits)
{
    size_t numBytes = (numBits + 7) / 8;
    data_.resize(numBytes, 0);
}

bool HeapBitArray::get(size_t i) const
{
    if (i >= numBits_)
        return false;
    size_t byteIdx = i / 8;
    size_t bitIdx = i % 8;
    return (data_[byteIdx] & (1u << bitIdx)) != 0;
}

void HeapBitArray::set(size_t i)
{
    if (i >= numBits_)
        throw std::out_of_range("HeapBitArray::set");
    size_t byteIdx = i / 8;
    size_t bitIdx = i % 8;
    data_[byteIdx] |= (1u << bitIdx);
}

void HeapBitArray::clear()
{
    std::fill(data_.begin(), data_.end(), 0);
}

size_t HeapBitArray::length() const
{
    return numBits_;
}

void HeapBitArray::orWith(const BitArray &other)
{
    if (other.length() != numBits_)
        throw std::invalid_argument("BitArray::orWith size mismatch");
    size_t numBytes = (numBits_ + 7) / 8;
    for (size_t i = 0; i < numBits_; ++i)
    {
        if (other.get(i))
            set(i);
    }
}

void HeapBitArray::andWith(const BitArray &other)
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

std::unique_ptr<BitArray> HeapBitArray::clone() const
{
    return std::make_unique<HeapBitArray>(*this);
}
