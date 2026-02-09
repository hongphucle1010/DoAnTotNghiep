#pragma once

#include "bloom/command/ICommand.hpp"
#include "bloom/dispatch/BloomRequest.hpp"
#include <memory>

/**
 * Dispatches BloomRequest to the appropriate ICommand.
 */
class BloomRequestDispatcher {
public:
    /// Maps request to command. Returns nullptr if request is invalid.
    std::unique_ptr<ICommand> dispatch(const BloomRequest& request) const;
};
