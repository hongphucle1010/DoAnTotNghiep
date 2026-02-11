#include "bloom/service/BloomService.hpp"

#include <iostream>

void BloomService::add(const std::string& item) {
    std::cout << "[BloomService] add: " << item << "\n";
}

void BloomService::remove(const std::string& item) {
    std::cout << "[BloomService] remove: " << item << "\n";
}

bool BloomService::mightContain(const std::string& item) {
    std::cout << "[BloomService] mightContain: " << item << "\n";
    return false;
}

std::vector<Pointer> BloomService::pointQuery(const std::string& key) {
    std::cout << "[BloomService] pointQuery: " << key << "\n";
    return {};
}

std::vector<Pointer> BloomService::rangeQuery(const std::string& from,
                                              const std::string& to) {
    std::cout << "[BloomService] rangeQuery: " << from << " -> "
              << to << "\n";
    return {};
}
