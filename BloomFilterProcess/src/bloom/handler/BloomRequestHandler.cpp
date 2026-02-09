#include "bloom/handler/BloomRequestHandler.hpp"

#include <iostream>

BloomRequestHandler::BloomRequestHandler(BloomIndexCoordinator* coordinator)
    : coordinator_(coordinator) {}

void BloomRequestHandler::add(const std::string& item) {
    std::cout << "[BloomRequestHandler] add: " << item << "\n";
}

void BloomRequestHandler::remove(const std::string& item) {
    std::cout << "[BloomRequestHandler] remove: " << item << "\n";
}

bool BloomRequestHandler::mightContain(const std::string& item) {
    std::cout << "[BloomRequestHandler] mightContain: " << item << "\n";
    return false;
}

std::vector<Pointer> BloomRequestHandler::pointQuery(const std::string& key) {
    std::cout << "[BloomRequestHandler] pointQuery: " << key << "\n";
    return {};
}

std::vector<Pointer> BloomRequestHandler::rangeQuery(const std::string& from,
                                                     const std::string& to) {
    std::cout << "[BloomRequestHandler] rangeQuery: " << from << " -> "
              << to << "\n";
    return {};
}
