#pragma once

#include "bloom/command/ICommand.hpp"
#include <string>
#include <vector>

// Forward declaration
class BloomIndexCoordinator;

/**
 * Receiver in the Command pattern.
 * Performs the actual bloom filter operations invoked by commands.
 */
class BloomRequestHandler {
public:
    explicit BloomRequestHandler(BloomIndexCoordinator* coordinator);

    // Receiver API - called by command objects
    void add(const std::string& item);
    void remove(const std::string& item);
    bool mightContain(const std::string& item);
    std::vector<Pointer> pointQuery(const std::string& key);
    std::vector<Pointer> rangeQuery(const std::string& from,
                                    const std::string& to);

private:
    BloomIndexCoordinator* coordinator_;  // Not yet used
};
