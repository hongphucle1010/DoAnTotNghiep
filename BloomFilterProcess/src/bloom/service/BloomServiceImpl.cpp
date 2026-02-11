#include "bloom/service/BloomServiceImpl.hpp"

#include <iostream>

void BloomServiceImpl::add(const std::string& item) {
    std::cout << "[BloomServiceImpl] add: " << item << "\n";
}

void BloomServiceImpl::remove(const std::string& item) {
    std::cout << "[BloomServiceImpl] remove: " << item << "\n";
}

bool BloomServiceImpl::mightContain(const std::string& item) {
    std::cout << "[BloomServiceImpl] mightContain: " << item << "\n";
    return false;
}

std::vector<Pointer> BloomServiceImpl::pointQuery(const std::string& key) {
    std::cout << "[BloomServiceImpl] pointQuery: " << key << "\n";
    return {};
}

std::vector<Pointer> BloomServiceImpl::rangeQuery(const std::string& from,
                                                  const std::string& to) {
    std::cout << "[BloomServiceImpl] rangeQuery: " << from << " -> "
              << to << "\n";
    return {};
}
