#include "bloom/repository/PersistentBloomFilterRepository.hpp"
#include "bloom/filter/CountingBloomFilter.hpp"

#include <stdexcept>

PersistentBloomFilterRepository::PersistentBloomFilterRepository(
    const std::string &name,
    std::unique_ptr<BloomFilter> bf,
    std::shared_ptr<BloomFilterStore> store)
    : name_(name),
      bf_(std::move(bf)),
      store_(std::move(store))
{
    if (!bf_)
        throw std::invalid_argument("PersistentBloomFilterRepository: null bf");
    if (!store_)
        throw std::invalid_argument("PersistentBloomFilterRepository: null store");
}

void PersistentBloomFilterRepository::add(const std::string &item)
{
    bf_->add(item);
}

void PersistentBloomFilterRepository::remove(const std::string &item)
{
    auto *cbf = dynamic_cast<CountingBloomFilter *>(bf_.get());
    if (cbf)
        cbf->remove(item);
}

bool PersistentBloomFilterRepository::mightContain(const std::string &item) const
{
    return bf_->mightContain(item);
}

void PersistentBloomFilterRepository::clear()
{
    bf_->clear();
}

void PersistentBloomFilterRepository::save()
{
    store_->save(name_, *bf_);
}

void PersistentBloomFilterRepository::load()
{
    auto loaded = store_->load(name_);
    if (loaded)
        bf_ = std::move(loaded);
}
